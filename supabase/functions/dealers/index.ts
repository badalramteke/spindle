import { z } from 'npm:zod@3.24.4';
import { handleCorsPreflight } from '../_shared/cors.ts';
import { errorResponse, jsonResponse } from '../_shared/errors.ts';
import { requireAuthenticatedUser } from '../_shared/supabase.ts';

const dealerPayloadSchema = z.object({
  business_name: z.string().trim().min(2),
  supplier_type: z.enum(['dealer', 'workshop', 'factory_surplus']),
  address: z.string().trim().min(4),
  zone: z.enum([
    'hingna_phase_1',
    'hingna_phase_2',
    'hingna_road',
    'electronics_zone',
    'lokmanya_nagar',
  ]),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  phone: z.string().trim().min(8),
  gst_number: z.string().trim().min(5).optional(),
  verification_doc_url: z.string().trim().min(1).optional(),
});

Deno.serve(async (req: Request) => {
  const preflight = handleCorsPreflight(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return errorResponse(405, 'VALIDATION_ERROR', 'Method not allowed. Use POST.');
  }

  const auth = await requireAuthenticatedUser(req);
  if ('response' in auth) return auth.response;

  const { ctx } = auth;
  const allowedRoles = ['dealer', 'workshop', 'factory_procurement'];
  if (!allowedRoles.includes(ctx.role)) {
    return errorResponse(403, 'FORBIDDEN', 'Account role is not permitted to register a supplier profile.');
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, 'VALIDATION_ERROR', 'Request body must be valid JSON.');
  }

  const parsed = dealerPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, 'VALIDATION_ERROR', 'Invalid supplier onboarding payload.', {
      issues: parsed.error.flatten(),
    });
  }

  if (ctx.role === 'factory_procurement' && parsed.data.supplier_type !== 'factory_surplus') {
    return errorResponse(403, 'FORBIDDEN', 'Factory accounts can only register as factory_surplus.');
  }
  if (ctx.role === 'dealer' && parsed.data.supplier_type !== 'dealer') {
    return errorResponse(403, 'FORBIDDEN', 'Dealer accounts must use supplier_type=dealer.');
  }
  if (ctx.role === 'workshop' && parsed.data.supplier_type !== 'workshop') {
    return errorResponse(403, 'FORBIDDEN', 'Workshop accounts must use supplier_type=workshop.');
  }

  const { data: existing } = await ctx.client
    .from('dealers')
    .select('id')
    .eq('owner_user_id', ctx.userId)
    .maybeSingle();

  if (existing) {
    return errorResponse(409, 'CONFLICT', 'Supplier profile already exists for this account.');
  }

  const { data, error } = await ctx.client
    .from('dealers')
    .insert({
      owner_user_id: ctx.userId,
      business_name: parsed.data.business_name,
      supplier_type: parsed.data.supplier_type,
      address: parsed.data.address,
      zone: parsed.data.zone,
      latitude: parsed.data.latitude,
      longitude: parsed.data.longitude,
      phone: parsed.data.phone,
      gst_number: parsed.data.gst_number ?? null,
      verification_doc_url: parsed.data.verification_doc_url ?? null,
      verification_status: 'pending',
    })
    .select('*')
    .single();

  if (error) {
    return errorResponse(400, 'VALIDATION_ERROR', error.message);
  }

  return jsonResponse({ dealer: data }, 201);
});
