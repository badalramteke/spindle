import { z } from 'npm:zod@3.24.4';
import { handleCorsPreflight } from '../_shared/cors.ts';
import { errorResponse, jsonResponse } from '../_shared/errors.ts';
import { requireAuthenticatedUser } from '../_shared/supabase.ts';

const factoryPayloadSchema = z.object({
  name: z.string().trim().min(2),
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
  contact_person: z.string().trim().min(2),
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
  if (ctx.role !== 'factory_maintenance' && ctx.role !== 'factory_procurement') {
    return errorResponse(403, 'FORBIDDEN', 'Only factory accounts can register a factory profile.');
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, 'VALIDATION_ERROR', 'Request body must be valid JSON.');
  }

  const parsed = factoryPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, 'VALIDATION_ERROR', 'Invalid factory onboarding payload.', {
      issues: parsed.error.flatten(),
    });
  }

  const { data: existing } = await ctx.client
    .from('factories')
    .select('id')
    .eq('owner_user_id', ctx.userId)
    .maybeSingle();

  if (existing) {
    return errorResponse(409, 'CONFLICT', 'Factory profile already exists for this account.');
  }

  const { data, error } = await ctx.client
    .from('factories')
    .insert({
      owner_user_id: ctx.userId,
      name: parsed.data.name,
      address: parsed.data.address,
      zone: parsed.data.zone,
      latitude: parsed.data.latitude,
      longitude: parsed.data.longitude,
      contact_person: parsed.data.contact_person,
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

  return jsonResponse({ factory: data }, 201);
});
