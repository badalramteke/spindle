import { handleCorsPreflight } from '../_shared/cors.ts';
import { errorResponse, jsonResponse } from '../_shared/errors.ts';
import { requireAuthenticatedUser } from '../_shared/supabase.ts';

function getSubPath(pathname: string): string[] {
  const marker = '/alerts';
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

  // GET /api/alerts?unread_only=true
  if (req.method === 'GET' && segments.length === 0) {
    const unreadOnly = url.searchParams.get('unread_only') === 'true';
    let query = ctx.client
      .from('alerts')
      .select('*')
      .eq('user_id', ctx.userId)
      .order('created_at', { ascending: false })
      .limit(40);

    if (unreadOnly) {
      query = query.eq('is_read', false);
    }

    const { data, error } = await query;
    if (error) return errorResponse(400, 'VALIDATION_ERROR', error.message);
    return jsonResponse({ alerts: data ?? [] });
  }

  // PATCH /api/alerts/{id}/read
  if (req.method === 'PATCH' && segments.length === 2 && segments[1] === 'read') {
    const alertId = segments[0];
    const { data, error } = await ctx.client
      .from('alerts')
      .update({ is_read: true })
      .eq('id', alertId)
      .eq('user_id', ctx.userId)
      .select('*')
      .single();

    if (error || !data) return errorResponse(404, 'NOT_FOUND', 'Alert not found.');
    return jsonResponse({ alert: data });
  }

  return errorResponse(404, 'NOT_FOUND', 'Alerts endpoint route not found.');
});
