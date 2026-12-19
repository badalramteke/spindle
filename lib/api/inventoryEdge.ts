import { getSupabaseClient } from '@/lib/supabaseClient';

const unavailableEdgeFunctions = new Set<string>();

export function isEdgeUnavailableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const rec = err as { name?: string; message?: string; context?: { status?: number } };
  if (rec.name === 'FunctionsFetchError' || rec.name === 'FunctionsRelayError') return true;
  if (rec.context?.status === 404) return true;
  const msg = (rec.message ?? '').toLowerCase();
  return msg.includes('failed to send a request to the edge function') || msg.includes('not found');
}

export function isEdgeFunctionMarkedUnavailable(baseName: string): boolean {
  return unavailableEdgeFunctions.has(baseName);
}

export function markEdgeFunctionUnavailable(baseName: string): void {
  unavailableEdgeFunctions.add(baseName);
}

export async function callInventoryEdge<T>(
  subPath: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  body?: Record<string, unknown>
): Promise<{ ok: true; data: T } | { ok: false; fallback: boolean; message: string }> {
  if (isEdgeFunctionMarkedUnavailable('inventory')) {
    return { ok: false, fallback: true, message: 'Edge function unavailable (cached).' };
  }

  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, fallback: false, message: 'Supabase is not configured in .env.local.' };
  }

  const fnName = subPath ? `inventory/${subPath}` : 'inventory';
  const { data, error } = await client.functions.invoke(fnName, {
    method,
    ...(body !== undefined ? { body } : {}),
  });

  if (!error) {
    return { ok: true, data: data as T };
  }

  if (isEdgeUnavailableError(error)) {
    markEdgeFunctionUnavailable('inventory');
    return { ok: false, fallback: true, message: error.message || 'Edge function unavailable' };
  }

  return { ok: false, fallback: false, message: error.message || 'Inventory API request failed.' };
}
