import {
  isEdgeFunctionMarkedUnavailable,
  isEdgeUnavailableError,
  markEdgeFunctionUnavailable,
} from '@/lib/api/inventoryEdge';
import { uploadPartPhoto, type PartRecord } from '@/lib/api/inventory';
import type { PartCategory, RequestStatus, RequestUrgency } from '@/lib/constants';
import { getSupabaseClient } from '@/lib/supabaseClient';
import { createRequestSchema, type CreateRequestInput } from '@/lib/validators';

export interface RequestRecord {
  id: string;
  factory_id: string;
  part_id: string | null;
  description: string;
  requested_quantity: number;
  urgency: RequestUrgency;
  required_by: string | null;
  status: RequestStatus;
  image_url: string | null;
  created_at: string;
  search_query: string | null;
  category: PartCategory | null;
  machine_name: string | null;
  parts: PartRecord | null;
}

const URGENCY_SORT_ORDER: Readonly<Record<RequestUrgency, number>> = {
  critical: 0,
  high: 1,
  normal: 2,
};

export function sortRequestsByUrgency<T extends Pick<RequestRecord, 'urgency' | 'created_at'>>(
  rows: T[]
): T[] {
  return [...rows].sort((a, b) => {
    const rankDiff = (URGENCY_SORT_ORDER[a.urgency] ?? 9) - (URGENCY_SORT_ORDER[b.urgency] ?? 9);
    if (rankDiff !== 0) return rankDiff;
    return Date.parse(b.created_at) - Date.parse(a.created_at);
  });
}

export function canCancelRequest(status: RequestStatus): boolean {
  return status === 'open' || status === 'quotes_received';
}

export async function uploadRequestPartPhoto(userId: string, file: File): Promise<string> {
  return uploadPartPhoto(userId, file);
}

export async function createFactoryRequest(
  factoryId: string,
  input: CreateRequestInput
): Promise<RequestRecord> {
  const parsed = createRequestSchema.parse(input);
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  if (!isEdgeFunctionMarkedUnavailable('requests')) {
    const { data: fnData, error: fnError } = await client.functions.invoke('requests', {
      method: 'POST',
      body: { ...parsed },
    });

    if (!fnError && fnData?.request) {
      return fnData.request as RequestRecord;
    }
    if (fnError && !isEdgeUnavailableError(fnError)) {
      throw new Error(fnError.message || 'Failed to create request.');
    }
    if (fnError) {
      markEdgeFunctionUnavailable('requests');
    }
  }

  // Fallback when Edge Functions are not yet deployed: strict RLS-protected insert
  const { data, error } = await client
    .from('requests')
    .insert({
      factory_id: factoryId,
      part_id: parsed.part_id ?? null,
      search_query: parsed.search_query || null,
      category: parsed.category ?? null,
      description: parsed.description,
      machine_name: parsed.machine_name || null,
      requested_quantity: parsed.quantity,
      urgency: parsed.urgency,
      required_by: parsed.required_by ?? null,
      image_url: parsed.image_url ?? null,
      status: 'open',
    })
    .select('*, parts(*)')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Unable to submit spare-part request.');
  }

  // Trigger alert dispatch RPC non-blockingly when migration 00006 is applied
  try {
    await client.rpc('dispatch_request_alerts', {
      p_request_id: data.id,
      p_radius_km: 15,
    });
  } catch {
    // Non-blocking if RPC isn't applied yet
  }

  return data as RequestRecord;
}

export async function listFactoryRequests(factoryId: string): Promise<RequestRecord[]> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  if (!isEdgeFunctionMarkedUnavailable('requests')) {
    const { data: fnData, error: fnError } = await client.functions.invoke('requests', {
      method: 'GET',
    });

    if (!fnError && Array.isArray(fnData?.requests)) {
      return sortRequestsByUrgency(fnData.requests as RequestRecord[]);
    }
    if (fnError && !isEdgeUnavailableError(fnError)) {
      throw new Error(fnError.message || 'Unable to load requests.');
    }
    if (fnError) {
      markEdgeFunctionUnavailable('requests');
    }
  }

  const { data, error } = await client
    .from('requests')
    .select('*, parts(*)')
    .eq('factory_id', factoryId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return sortRequestsByUrgency((data ?? []) as RequestRecord[]);
}

export async function cancelFactoryRequest(
  factoryId: string,
  request: RequestRecord
): Promise<RequestRecord> {
  if (!canCancelRequest(request.status)) {
    throw new Error('Only open or quotes-received requests can be cancelled.');
  }
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  const { data, error } = await client
    .from('requests')
    .update({ status: 'cancelled' })
    .eq('id', request.id)
    .eq('factory_id', factoryId)
    .in('status', ['open', 'quotes_received'])
    .select('*, parts(*)')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Unable to cancel request.');
  }

  return data as RequestRecord;
}
