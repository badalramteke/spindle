import { handleCorsPreflight } from '../_shared/cors.ts';
import { errorResponse, jsonResponse } from '../_shared/errors.ts';
import { requireAuthenticatedUser } from '../_shared/supabase.ts';

const URGENCY_RANK: Record<string, number> = {
  critical: 0,
  high: 1,
  normal: 2,
};

Deno.serve(async (req: Request) => {
  const preflight = handleCorsPreflight(req);
  if (preflight) return preflight;

  if (req.method !== 'GET') {
    return errorResponse(405, 'VALIDATION_ERROR', 'Method not allowed. Use GET.');
  }

  const auth = await requireAuthenticatedUser(req);
  if ('response' in auth) return auth.response;
  const { ctx } = auth;

  const { data: dealer } = await ctx.client
    .from('dealers')
    .select('id, verification_status')
    .eq('owner_user_id', ctx.userId)
    .maybeSingle();

  if (!dealer || dealer.verification_status !== 'verified') {
    return errorResponse(403, 'FORBIDDEN', 'Only verified suppliers can view incoming requests.');
  }

  const { data: requests, error } = await ctx.client
    .from('requests')
    .select('*, parts(*), factories(name, zone), quotes(id, dealer_id, status, confirmed_at)')
    .in('status', ['open', 'quotes_received'])
    .order('created_at', { ascending: false });

  if (error) {
    return errorResponse(400, 'VALIDATION_ERROR', error.message);
  }

  const sorted = (requests ?? [])
    .map((r) => {
      const ownQuote = Array.isArray(r.quotes)
        ? r.quotes.find((q: { dealer_id: string }) => q.dealer_id === dealer.id) ?? null
        : null;
      return {
        ...r,
        supplier_confirmation_status: ownQuote?.status ?? 'pending_supplier',
      };
    })
    .sort((a, b) => {
      const rankDiff = (URGENCY_RANK[a.urgency] ?? 9) - (URGENCY_RANK[b.urgency] ?? 9);
      if (rankDiff !== 0) return rankDiff;
      return Date.parse(b.created_at) - Date.parse(a.created_at);
    });

  return jsonResponse({ requests: sorted });
});
