import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { z } from 'npm:zod@3.24.4';
import { handleCorsPreflight } from '../_shared/cors.ts';
import { errorResponse, jsonResponse } from '../_shared/errors.ts';

const webhookPayloadSchema = z.object({
  provider_order_id: z.string().trim().min(1),
  status: z.string().trim().min(1),
  tracking_url: z.string().trim().url().optional(),
  driver_name: z.string().trim().optional(),
  driver_phone: z.string().trim().optional(),
  vehicle_number: z.string().trim().optional(),
});

const STATUS_MAP: Readonly<
  Record<string, 'requested' | 'driver_assigned' | 'picked_up' | 'in_transit' | 'delivered' | 'cancelled'>
> = {
  open: 'requested',
  requested: 'requested',
  accepted: 'driver_assigned',
  driver_assigned: 'driver_assigned',
  live: 'picked_up',
  picked_up: 'picked_up',
  in_transit: 'in_transit',
  ended: 'delivered',
  completed: 'delivered',
  delivered: 'delivered',
  cancelled: 'cancelled',
};

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function verifyPorterSignature(rawBody: string, headerValue: string, secret: string): Promise<boolean> {
  const cleanedHeader = headerValue.trim().replace(/^sha256=/i, '').toLowerCase();
  if (!cleanedHeader) return false;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody));
  const expectedHex = Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return timingSafeEqualHex(cleanedHeader, expectedHex);
}

Deno.serve(async (req: Request) => {
  const preflight = handleCorsPreflight(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return errorResponse(405, 'VALIDATION_ERROR', 'Method not allowed. Use POST.');
  }

  const webhookSecret = (Deno.env.get('PORTER_WEBHOOK_SECRET') ?? '').trim();
  const signatureHeader = req.headers.get('X-Porter-Signature') ?? '';
  if (!webhookSecret) {
    return errorResponse(503, 'UNAUTHORIZED', 'PORTER_WEBHOOK_SECRET is not configured.');
  }

  const rawBody = await req.text();
  const isValid = await verifyPorterSignature(rawBody, signatureHeader, webhookSecret);
  if (!isValid) {
    return errorResponse(401, 'UNAUTHORIZED', 'Invalid X-Porter-Signature header.');
  }

  let jsonBody: unknown;
  try {
    jsonBody = JSON.parse(rawBody);
  } catch {
    return errorResponse(400, 'VALIDATION_ERROR', 'Webhook body must be valid JSON.');
  }

  const parsed = webhookPayloadSchema.safeParse(jsonBody);
  if (!parsed.success) {
    return errorResponse(400, 'VALIDATION_ERROR', 'Invalid Porter webhook payload.', {
      issues: parsed.error.flatten(),
    });
  }

  const mappedStatus = STATUS_MAP[parsed.data.status.toLowerCase()];
  if (!mappedStatus) {
    return errorResponse(400, 'VALIDATION_ERROR', `Unsupported Porter status: ${parsed.data.status}`);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !serviceRoleKey) {
    return errorResponse(500, 'UNAUTHORIZED', 'Supabase service role environment missing.');
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: existing, error: fetchError } = await adminClient
    .from('deliveries')
    .select('id, order_id, pickup_time, delivery_time')
    .eq('provider_order_id', parsed.data.provider_order_id)
    .maybeSingle();

  if (fetchError) {
    return errorResponse(500, 'VALIDATION_ERROR', fetchError.message);
  }
  if (!existing) {
    return errorResponse(404, 'NOT_FOUND', 'Delivery matching provider_order_id not found.');
  }

  const nowIso = new Date().toISOString();
  const patch: Record<string, unknown> = {
    status: mappedStatus,
    updated_at: nowIso,
  };
  if (parsed.data.tracking_url) patch.tracking_url = parsed.data.tracking_url;
  if (parsed.data.driver_name) patch.driver_name = parsed.data.driver_name;
  if (parsed.data.driver_phone) patch.driver_phone = parsed.data.driver_phone;
  if (parsed.data.vehicle_number) patch.vehicle_number = parsed.data.vehicle_number;
  if (
    (mappedStatus === 'picked_up' || mappedStatus === 'in_transit' || mappedStatus === 'delivered') &&
    !existing.pickup_time
  ) {
    patch.pickup_time = nowIso;
  }
  if (mappedStatus === 'delivered' && !existing.delivery_time) {
    patch.delivery_time = nowIso;
  }

  const { data: updated, error: updateError } = await adminClient
    .from('deliveries')
    .update(patch)
    .eq('id', existing.id)
    .select('*')
    .single();

  if (updateError) {
    return errorResponse(500, 'VALIDATION_ERROR', updateError.message);
  }

  const { data: orderRow } = await adminClient
    .from('orders')
    .select('id, request_id, factories(owner_user_id)')
    .eq('id', existing.order_id)
    .maybeSingle();

  if (orderRow) {
    if (mappedStatus === 'delivered') {
      await adminClient.from('orders').update({ status: 'delivered' }).eq('id', orderRow.id);
    }

    const factoryInfo = Array.isArray(orderRow.factories)
      ? orderRow.factories[0]
      : orderRow.factories;
    const ownerUserId = (factoryInfo as { owner_user_id?: string } | null)?.owner_user_id;

    if (ownerUserId) {
      await adminClient.from('alerts').insert({
        user_id: ownerUserId,
        request_id: orderRow.request_id,
        order_id: orderRow.id,
        type: 'delivery_update',
        title: `Porter Update: ${mappedStatus.replace('_', ' ')}`,
        message: `Booking ${parsed.data.provider_order_id} is now ${mappedStatus.replace('_', ' ')}.`,
        channel: 'in_app',
        is_read: false,
      });
    }
  }

  return jsonResponse({ delivery: updated });
});
