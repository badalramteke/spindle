import { z } from 'npm:zod@3.24.4';
import { handleCorsPreflight } from '../_shared/cors.ts';
import { errorResponse, jsonResponse } from '../_shared/errors.ts';
import { requireAuthenticatedUser } from '../_shared/supabase.ts';

const createDeliverySchema = z.object({
  order_id: z.string().uuid(),
  provider: z.enum(['porter', 'self_pickup']),
});

const updateStatusSchema = z.object({
  status: z.enum(['driver_assigned', 'picked_up', 'in_transit', 'delivered']),
  driver_name: z.string().trim().optional(),
  driver_phone: z.string().trim().optional(),
  vehicle_number: z.string().trim().optional(),
  proof_image_url: z.string().trim().min(1).optional(),
});

function getSubPath(pathname: string): string[] {
  const marker = '/deliveries';
  const idx = pathname.indexOf(marker);
  const rest = idx >= 0 ? pathname.slice(idx + marker.length) : '';
  return rest.split('/').filter(Boolean);
}

function mapRpcError(error: { code?: string; message: string }): Response {
  const status =
    error.code === '42501'
      ? 403
      : error.code === 'P0002'
        ? 404
        : error.code === '23514'
          ? 409
          : 400;
  const code =
    status === 403
      ? 'FORBIDDEN'
      : status === 404
        ? 'NOT_FOUND'
        : status === 409
          ? 'CONFLICT'
          : 'VALIDATION_ERROR';
  return errorResponse(status, code, error.message);
}

async function bookViaPorterPartnerApi(orderId: string): Promise<{
  providerOrderId: string | null;
  trackingUrl: string | null;
} | null> {
  const baseUrl = (Deno.env.get('PORTER_API_BASE_URL') ?? '').trim().replace(/\/$/, '');
  const apiKey = (Deno.env.get('PORTER_API_KEY') ?? '').trim();
  if (!baseUrl || !apiKey) {
    // Manual pilot fallback mode (default during MVP)
    return null;
  }

  const res = await fetch(`${baseUrl}/orders/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-KEY': apiKey,
    },
    body: JSON.stringify({ request_id: orderId }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Porter Partner API error (${res.status}): ${text.slice(0, 200)}`);
  }

  const payload = (await res.json()) as {
    order_id?: string;
    tracking_url?: string;
  };
  return {
    providerOrderId: payload.order_id ?? null,
    trackingUrl: payload.tracking_url ?? null,
  };
}

Deno.serve(async (req: Request) => {
  const preflight = handleCorsPreflight(req);
  if (preflight) return preflight;

  const auth = await requireAuthenticatedUser(req);
  if ('response' in auth) return auth.response;
  const { ctx } = auth;

  const url = new URL(req.url);
  const segments = getSubPath(url.pathname);

  // POST /api/deliveries
  if (req.method === 'POST' && segments.length === 0) {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return errorResponse(400, 'VALIDATION_ERROR', 'Request body must be valid JSON.');
    }

    const parsed = createDeliverySchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(400, 'VALIDATION_ERROR', 'Invalid delivery booking payload.', {
        issues: parsed.error.flatten(),
      });
    }

    let partnerBooking: { providerOrderId: string | null; trackingUrl: string | null } | null = null;
    if (parsed.data.provider === 'porter') {
      try {
        partnerBooking = await bookViaPorterPartnerApi(parsed.data.order_id);
      } catch (err) {
        return errorResponse(
          502,
          'VALIDATION_ERROR',
          err instanceof Error ? err.message : 'Unable to reach Porter API.'
        );
      }
    }

    const { data, error } = await ctx.client.rpc('create_order_delivery', {
      p_order_id: parsed.data.order_id,
      p_provider: parsed.data.provider,
      p_provider_order_id: partnerBooking?.providerOrderId ?? null,
      p_tracking_url: partnerBooking?.trackingUrl ?? null,
    });

    if (error) return mapRpcError(error);
    return jsonResponse({ delivery: data }, 201);
  }

  // PATCH /api/deliveries/{id}/status
  if (req.method === 'PATCH' && segments.length === 2 && segments[1] === 'status') {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return errorResponse(400, 'VALIDATION_ERROR', 'Request body must be valid JSON.');
    }

    const parsed = updateStatusSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(400, 'VALIDATION_ERROR', 'Invalid delivery status payload.', {
        issues: parsed.error.flatten(),
      });
    }

    const { data, error } = await ctx.client.rpc('update_delivery_status_pilot', {
      p_delivery_id: segments[0],
      p_status: parsed.data.status,
      p_driver_name: parsed.data.driver_name ?? null,
      p_driver_phone: parsed.data.driver_phone ?? null,
      p_vehicle_number: parsed.data.vehicle_number ?? null,
      p_proof_image_url: parsed.data.proof_image_url ?? null,
    });

    if (error) return mapRpcError(error);
    return jsonResponse({ delivery: data });
  }

  return errorResponse(404, 'NOT_FOUND', 'Deliveries endpoint route not found.');
});
