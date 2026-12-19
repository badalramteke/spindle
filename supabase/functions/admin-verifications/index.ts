import { z } from 'npm:zod@3.24.4';
import { handleCorsPreflight } from '../_shared/cors.ts';
import { errorResponse, jsonResponse } from '../_shared/errors.ts';
import { requireAuthenticatedUser } from '../_shared/supabase.ts';

const reviewSchema = z.object({
  verification_status: z.enum(['verified', 'rejected']),
  rejection_reason: z.string().trim().optional(),
});

function getSubPath(pathname: string): string[] {
  const marker = '/admin-verifications';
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

  if (ctx.role !== 'admin') {
    return errorResponse(403, 'FORBIDDEN', 'Admin role required.');
  }

  const url = new URL(req.url);
  const segments = getSubPath(url.pathname);

  // GET /api/admin/verifications?status=pending
  if (req.method === 'GET' && segments.length === 0) {
    const statusParam = url.searchParams.get('status') ?? 'pending';
    let facQuery = ctx.client
      .from('factories')
      .select('*, users(email, full_name)')
      .order('created_at', { ascending: false });
    let dealerQuery = ctx.client
      .from('dealers')
      .select('*, users(email, full_name)')
      .order('created_at', { ascending: false });

    if (statusParam === 'pending' || statusParam === 'verified' || statusParam === 'rejected') {
      facQuery = facQuery.eq('verification_status', statusParam);
      dealerQuery = dealerQuery.eq('verification_status', statusParam);
    }

    const [facRes, dealerRes] = await Promise.all([facQuery, dealerQuery]);
    if (facRes.error) return errorResponse(400, 'VALIDATION_ERROR', facRes.error.message);
    if (dealerRes.error) return errorResponse(400, 'VALIDATION_ERROR', dealerRes.error.message);

    return jsonResponse({
      factories: facRes.data ?? [],
      dealers: dealerRes.data ?? [],
    });
  }

  // PATCH /api/admin/verifications/{type}/{id}
  if (req.method === 'PATCH' && segments.length === 2) {
    const [entityType, entityId] = segments;
    if (entityType !== 'factory' && entityType !== 'dealer') {
      return errorResponse(400, 'VALIDATION_ERROR', 'Entity type must be factory or dealer.');
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return errorResponse(400, 'VALIDATION_ERROR', 'Request body must be valid JSON.');
    }

    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(400, 'VALIDATION_ERROR', 'Invalid verification review payload.', {
        issues: parsed.error.flatten(),
      });
    }

    const { data, error } = await ctx.client.rpc('admin_review_verification', {
      p_entity_type: entityType,
      p_entity_id: entityId,
      p_verification_status: parsed.data.verification_status,
      p_rejection_reason: parsed.data.rejection_reason ?? null,
    });

    if (error) {
      const status =
        error.code === '42501' ? 403 : error.code === 'P0002' ? 404 : 400;
      const code =
        status === 403 ? 'FORBIDDEN' : status === 404 ? 'NOT_FOUND' : 'VALIDATION_ERROR';
      return errorResponse(status, code, error.message);
    }

    return jsonResponse({ result: data });
  }

  return errorResponse(404, 'NOT_FOUND', 'Admin verification endpoint not found.');
});
