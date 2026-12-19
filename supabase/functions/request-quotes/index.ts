import { z } from 'npm:zod@3.24.4';
import { handleCorsPreflight } from '../_shared/cors.ts';
import { errorResponse, jsonResponse } from '../_shared/errors.ts';
import { requireAuthenticatedUser } from '../_shared/supabase.ts';

const quoteSchema = z.object({
  request_id: z.string().uuid(),
  inventory_id: z.string().uuid().nullable().optional(),
  quantity: z.number().int().positive(),
  price: z.number().finite().nonnegative(),
  condition: z.enum(['new_oem', 'new_aftermarket', 'surplus_unused', 'refurbished']),
  estimated_delivery_time: z.number().int().positive(),
  delivery_fee: z.number().finite().nonnegative().default(0),
  notes: z.string().trim().optional(),
  photo_url: z.string().trim().min(1).optional(),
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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, 'VALIDATION_ERROR', 'Request body must be valid JSON.');
  }

  const parsed = quoteSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, 'VALIDATION_ERROR', 'Invalid quote payload.', {
      issues: parsed.error.flatten(),
    });
  }

  const { data, error } = await ctx.client.rpc('submit_supplier_quote', {
    p_request_id: parsed.data.request_id,
    p_quantity: parsed.data.quantity,
    p_price: parsed.data.price,
    p_condition: parsed.data.condition,
    p_estimated_delivery_time: parsed.data.estimated_delivery_time,
    p_inventory_id: parsed.data.inventory_id ?? null,
    p_delivery_fee: parsed.data.delivery_fee,
    p_notes: parsed.data.notes ?? null,
    p_photo_url: parsed.data.photo_url ?? null,
  });

  if (error) {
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

  return jsonResponse({ quote: data }, 201);
});
