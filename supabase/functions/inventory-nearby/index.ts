import { handleCorsPreflight } from '../_shared/cors.ts';
import { errorResponse, jsonResponse } from '../_shared/errors.ts';
import { requireAuthenticatedUser } from '../_shared/supabase.ts';

Deno.serve(async (req: Request) => {
  const preflight = handleCorsPreflight(req);
  if (preflight) return preflight;

  if (req.method !== 'GET') {
    return errorResponse(405, 'VALIDATION_ERROR', 'Method not allowed. Use GET.');
  }

  const auth = await requireAuthenticatedUser(req);
  if ('response' in auth) return auth.response;
  const { ctx } = auth;

  if (
    ctx.role !== 'factory_maintenance' &&
    ctx.role !== 'factory_procurement' &&
    ctx.role !== 'admin'
  ) {
    return errorResponse(403, 'FORBIDDEN', 'Only factory or admin accounts can query nearby matches.');
  }

  const url = new URL(req.url);
  const requestId = url.searchParams.get('request_id');
  const radiusParam = Number(url.searchParams.get('radius_km') ?? '5');
  const radiusKm = Number.isFinite(radiusParam) ? Math.max(1, Math.min(radiusParam, 50)) : 5;

  if (!requestId) {
    return errorResponse(400, 'VALIDATION_ERROR', 'request_id query parameter is required.');
  }

  const { data, error } = await ctx.client.rpc('find_nearby_inventory', {
    p_request_id: requestId,
    p_radius_km: radiusKm,
  });

  if (error) {
    const status = error.code === '42501' ? 403 : error.code === 'P0002' ? 404 : 400;
    const code = status === 403 ? 'FORBIDDEN' : status === 404 ? 'NOT_FOUND' : 'VALIDATION_ERROR';
    return errorResponse(status, code, error.message);
  }

  return jsonResponse({ matches: data ?? [], radius_km: radiusKm });
});
