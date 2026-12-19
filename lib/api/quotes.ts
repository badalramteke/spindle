import {
  isEdgeFunctionMarkedUnavailable,
  isEdgeUnavailableError,
  markEdgeFunctionUnavailable,
} from '@/lib/api/inventoryEdge';
import type { ConfirmedQuoteRecord } from '@/lib/quotes/rankQuotes';
import { getSupabaseClient } from '@/lib/supabaseClient';
import { createQuoteSchema, type CreateQuoteInput } from '@/lib/validators';

export async function submitSupplierQuote(
  requestId: string,
  input: CreateQuoteInput
): Promise<ConfirmedQuoteRecord> {
  const parsed = createQuoteSchema.parse(input);
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  if (!isEdgeFunctionMarkedUnavailable('request-quotes')) {
    const { data, error } = await client.functions.invoke('request-quotes', {
      method: 'POST',
      body: { request_id: requestId, ...parsed },
    });
    if (!error && data?.quote) {
      return data.quote as ConfirmedQuoteRecord;
    }
    if (error && !isEdgeUnavailableError(error)) {
      throw new Error(error.message || 'Unable to submit stock confirmation quote.');
    }
    if (error) markEdgeFunctionUnavailable('request-quotes');
  }

  const { data: rpcQuote, error: rpcError } = await client.rpc('submit_supplier_quote', {
    p_request_id: requestId,
    p_quantity: parsed.quantity,
    p_price: parsed.price,
    p_condition: parsed.condition,
    p_estimated_delivery_time: parsed.estimated_delivery_time,
    p_inventory_id: parsed.inventory_id ?? null,
    p_delivery_fee: parsed.delivery_fee ?? 0,
    p_notes: parsed.notes ?? null,
    p_photo_url: parsed.photo_url ?? null,
  });

  if (rpcError || !rpcQuote) {
    throw new Error(
      rpcError?.message ||
        'Run supabase/migrations/20261216000007_phase5_quotes_and_orders.sql in Supabase SQL Editor first.'
    );
  }

  return rpcQuote as ConfirmedQuoteRecord;
}

export async function listRequestQuotes(requestId: string): Promise<ConfirmedQuoteRecord[]> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  const { data, error } = await client
    .from('quotes')
    .select(
      '*, dealers(id, business_name, supplier_type, zone, rating, rating_count, phone)'
    )
    .eq('request_id', requestId)
    .in('status', ['confirmed', 'selected'])
    .order('estimated_delivery_time', { ascending: true });

  if (error) throw new Error(error.message);

  return (data ?? []).map((row) => ({
    ...row,
    price: Number(row.price),
    delivery_fee: Number(row.delivery_fee ?? 0),
    distance_km: row.distance_km === null ? null : Number(row.distance_km),
    dealers: Array.isArray(row.dealers) ? row.dealers[0] ?? null : row.dealers,
  })) as ConfirmedQuoteRecord[];
}
