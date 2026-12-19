import { z } from 'npm:zod@3.24.4';
import { handleCorsPreflight } from '../_shared/cors.ts';
import { errorResponse, jsonResponse } from '../_shared/errors.ts';
import { requireAuthenticatedUser } from '../_shared/supabase.ts';

const PART_CATEGORIES = [
  'Bearings',
  'Belts',
  'Sensors',
  'Valves',
  'Hydraulics',
  'Motors',
  'Fasteners',
  'Electricals',
  'Other',
] as const;

const createRequestSchema = z.object({
  part_id: z.string().uuid().nullable().optional(),
  search_query: z.string().trim().optional(),
  category: z.enum(PART_CATEGORIES).optional(),
  description: z.string().trim().min(3),
  machine_name: z.string().trim().optional(),
  quantity: z.number().int().positive(),
  urgency: z.enum(['critical', 'high', 'normal']),
  required_by: z.string().datetime({ offset: true }).optional(),
  image_url: z.string().trim().min(1).optional(),
});

const URGENCY_RANK: Record<string, number> = {
  critical: 0,
  high: 1,
  normal: 2,
};

function getSubPath(pathname: string): string[] {
  const marker = '/requests';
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

  const isFactory = ctx.role === 'factory_maintenance' || ctx.role === 'factory_procurement';
  if (!isFactory && ctx.role !== 'admin') {
    return errorResponse(403, 'FORBIDDEN', 'Only factory accounts can access factory requests.');
  }

  let factoryId: string | null = null;
  if (isFactory) {
    const { data: factory } = await ctx.client
      .from('factories')
      .select('id')
      .eq('owner_user_id', ctx.userId)
      .maybeSingle();

    if (!factory) {
      return errorResponse(403, 'FORBIDDEN', 'Complete factory onboarding before creating requests.');
    }
    factoryId = factory.id;
  }

  // POST /api/requests
  if (req.method === 'POST' && segments.length === 0) {
    if (!factoryId) {
      return errorResponse(403, 'FORBIDDEN', 'Factory profile is required to create requests.');
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return errorResponse(400, 'VALIDATION_ERROR', 'Request body must be valid JSON.');
    }

    const parsed = createRequestSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(400, 'VALIDATION_ERROR', 'Invalid spare-part request payload.', {
        issues: parsed.error.flatten(),
      });
    }

    const { data, error } = await ctx.client
      .from('requests')
      .insert({
        factory_id: factoryId,
        part_id: parsed.data.part_id ?? null,
        search_query: parsed.data.search_query || null,
        category: parsed.data.category ?? null,
        description: parsed.data.description,
        machine_name: parsed.data.machine_name || null,
        requested_quantity: parsed.data.quantity,
        urgency: parsed.data.urgency,
        required_by: parsed.data.required_by ?? null,
        image_url: parsed.data.image_url ?? null,
        status: 'open',
      })
      .select('*, parts(*)')
      .single();

    if (error) return errorResponse(400, 'VALIDATION_ERROR', error.message);

    // Phase 4: dispatch in-app urgent_request alerts to nearby verified suppliers
    await ctx.client.rpc('dispatch_request_alerts', {
      p_request_id: data.id,
      p_radius_km: 15,
    });

    // Optional MVP email alert via Resend free tier (fails gracefully if key is unset)
    const resendApiKey = Deno.env.get('RESEND_API_KEY') ?? '';
    if (resendApiKey && (data.urgency === 'critical' || data.urgency === 'high')) {
      try {
        await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: 'Spindle Hingna MIDC <alerts@spindle-midc.in>',
            to: [ctx.email],
            subject: `[${String(data.urgency).toUpperCase()}] Spare-Part Request Logged`,
            text: `Request ${data.id} for ${data.requested_quantity}x ${data.description} has been broadcast to nearby verified Hingna MIDC suppliers.`,
          }),
        });
      } catch {
        // Non-blocking in pilot/dev
      }
    }

    return jsonResponse({ request: data }, 201);
  }

  // GET /api/requests
  if (req.method === 'GET' && segments.length === 0) {
    const statusFilter = url.searchParams.get('status');
    let query = ctx.client
      .from('requests')
      .select('*, parts(*)')
      .order('created_at', { ascending: false });

    if (factoryId) {
      query = query.eq('factory_id', factoryId);
    }
    if (statusFilter) {
      query = query.eq('status', statusFilter);
    }

    const { data, error } = await query;
    if (error) return errorResponse(400, 'VALIDATION_ERROR', error.message);

    const sorted = (data ?? []).sort((a, b) => {
      const rankDiff = (URGENCY_RANK[a.urgency] ?? 9) - (URGENCY_RANK[b.urgency] ?? 9);
      if (rankDiff !== 0) return rankDiff;
      return Date.parse(b.created_at) - Date.parse(a.created_at);
    });

    return jsonResponse({ requests: sorted });
  }

  // GET /api/requests/{id}
  if (req.method === 'GET' && segments.length === 1) {
    const requestId = segments[0];
    let query = ctx.client
      .from('requests')
      .select('*, parts(*)')
      .eq('id', requestId);

    if (factoryId) {
      query = query.eq('factory_id', factoryId);
    }

    const { data, error } = await query.maybeSingle();
    if (error) return errorResponse(400, 'VALIDATION_ERROR', error.message);
    if (!data) return errorResponse(404, 'NOT_FOUND', 'Request not found.');
    return jsonResponse({ request: data });
  }

  return errorResponse(404, 'NOT_FOUND', 'Requests endpoint route not found.');
});
