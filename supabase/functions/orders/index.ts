import { z } from 'npm:zod@3.24.4';
import { handleCorsPreflight } from '../_shared/cors.ts';
import { errorResponse, jsonResponse } from '../_shared/errors.ts';
import { requireAuthenticatedUser } from '../_shared/supabase.ts';

const createOrderSchema = z.object({
  request_id: z.string().uuid(),
  quote_id: z.string().uuid(),
  payment_mode: z.enum(['upi_on_delivery', 'cash_on_delivery', 'b2b_credit']),
});

const confirmReceiptSchema = z.object({
  handover_otp: z.string().regex(/^\d{4}$/),
});

const createRatingSchema = z.object({
  stars: z.number().int().min(1).max(5),
  tags: z.array(z.string().trim().min(1)).optional(),
  comment: z.string().trim().optional(),
});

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

function getSubPath(pathname: string): string[] {
  const marker = '/orders';
  const idx = pathname.indexOf(marker);
  const rest = idx >= 0 ? pathname.slice(idx + marker.length) : '';
  return rest.split('/').filter(Boolean);
}

Deno.serve(async (req: Request) => {
  const preflight = handleCorsPreflight(req);
  if (preflight) return preflight;

  const auth = await requireAuthenticatedUser(req);
  if ('response' in auth) return auth.response;
  const { ctx } = auth;

  const url = new URL(req.url);
  const segments = getSubPath(url.pathname);

  // POST /api/orders
  if (req.method === 'POST' && segments.length === 0) {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return errorResponse(400, 'VALIDATION_ERROR', 'Request body must be valid JSON.');
    }

    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(400, 'VALIDATION_ERROR', 'Invalid order reservation payload.', {
        issues: parsed.error.flatten(),
      });
    }

    const { data, error } = await ctx.client.rpc('reserve_order_atomic', {
      p_request_id: parsed.data.request_id,
      p_quote_id: parsed.data.quote_id,
      p_payment_mode: parsed.data.payment_mode,
    });

    if (error) return mapRpcError(error);

    return jsonResponse({ order: data }, 201);
  }

  // PATCH /api/orders/{id}/confirm-receipt
  if (req.method === 'PATCH' && segments.length === 2 && segments[1] === 'confirm-receipt') {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return errorResponse(400, 'VALIDATION_ERROR', 'Request body must be valid JSON.');
    }

    const parsed = confirmReceiptSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(400, 'VALIDATION_ERROR', 'Handover OTP must be a 4-digit code.', {
        issues: parsed.error.flatten(),
      });
    }

    const { data, error } = await ctx.client.rpc('confirm_order_receipt', {
      p_order_id: segments[0],
      p_handover_otp: parsed.data.handover_otp,
    });

    if (error) return mapRpcError(error);
    return jsonResponse({ order: data });
  }

  // POST /api/orders/{id}/rating
  if (req.method === 'POST' && segments.length === 2 && segments[1] === 'rating') {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return errorResponse(400, 'VALIDATION_ERROR', 'Request body must be valid JSON.');
    }

    const parsed = createRatingSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(400, 'VALIDATION_ERROR', 'Invalid rating payload.', {
        issues: parsed.error.flatten(),
      });
    }

    const { data, error } = await ctx.client.rpc('submit_order_rating', {
      p_order_id: segments[0],
      p_stars: parsed.data.stars,
      p_tags: parsed.data.tags ?? null,
      p_comment: parsed.data.comment ?? null,
    });

    if (error) return mapRpcError(error);
    return jsonResponse({ rating: data }, 201);
  }

  // GET /api/orders
  if (req.method === 'GET' && segments.length === 0) {
    const { data, error } = await ctx.client
      .from('orders')
      .select(
        '*, requests(description, search_query, category, urgency, machine_name, parts(*)), factories(name, address, zone, phone), dealers(business_name, address, zone, phone, supplier_type), quotes(price, delivery_fee, estimated_delivery_time, condition)'
      )
      .order('created_at', { ascending: false });

    if (error) return errorResponse(400, 'VALIDATION_ERROR', error.message);
    return jsonResponse({ orders: data ?? [] });
  }

  // GET /api/orders/{id}
  if (req.method === 'GET' && segments.length === 1) {
    const { data, error } = await ctx.client
      .from('orders')
      .select(
        '*, requests(description, search_query, category, urgency, machine_name, parts(*)), factories(name, address, zone, phone, contact_person), dealers(business_name, address, zone, phone, supplier_type), quotes(price, delivery_fee, estimated_delivery_time, condition, notes)'
      )
      .eq('id', segments[0])
      .maybeSingle();

    if (error) return errorResponse(400, 'VALIDATION_ERROR', error.message);
    if (!data) return errorResponse(404, 'NOT_FOUND', 'Order not found.');
    return jsonResponse({ order: data });
  }

  return errorResponse(404, 'NOT_FOUND', 'Orders endpoint route not found.');
});
