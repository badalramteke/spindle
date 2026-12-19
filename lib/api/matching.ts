import {
  isEdgeFunctionMarkedUnavailable,
  isEdgeUnavailableError,
  markEdgeFunctionUnavailable,
} from '@/lib/api/inventoryEdge';
import { sortRequestsByUrgency, type RequestRecord } from '@/lib/api/requests';
import type { HingnaZoneId, PartCategory, PartCondition, QuoteStatus, SupplierType } from '@/lib/constants';
import {
  estimateHingnaEtaMins,
  haversineDistanceKm,
  isMatchStale,
  rankNearbyMatches,
  type NearbyMatchRecord,
} from '@/lib/matching/rankMatches';
import { getSupabaseClient } from '@/lib/supabaseClient';

export interface DealerIncomingRequestRecord extends RequestRecord {
  factories: {
    name: string;
    zone: HingnaZoneId | null;
  } | null;
  supplier_confirmation_status: QuoteStatus | 'pending_supplier';
}

export async function getFactoryRequestDetail(
  requestId: string
): Promise<{
  request: RequestRecord | null;
  confirmedQuoteCount: number;
  factoryCoords: { lat: number; lng: number; name: string } | null;
}> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  const { data: reqData, error: reqError } = await client
    .from('requests')
    .select('*, parts(*), factories(name, latitude, longitude), quotes(id, status)')
    .eq('id', requestId)
    .maybeSingle();

  if (reqError) throw new Error(reqError.message);
  if (!reqData) {
    return { request: null, confirmedQuoteCount: 0, factoryCoords: null };
  }

  const row = reqData as RequestRecord & {
    factories: { name: string; latitude: number | null; longitude: number | null } | null;
    quotes: Array<{ id: string; status: QuoteStatus }> | null;
  };

  const confirmedQuoteCount = (row.quotes ?? []).filter(
    (q) => q.status === 'confirmed' || q.status === 'selected'
  ).length;

  const factoryCoords =
    row.factories?.latitude !== null &&
    row.factories?.longitude !== null &&
    row.factories?.latitude !== undefined &&
    row.factories?.longitude !== undefined
      ? { lat: row.factories.latitude, lng: row.factories.longitude, name: row.factories.name }
      : null;

  return { request: row, confirmedQuoteCount, factoryCoords };
}

export async function findNearbyInventoryMatches(
  request: RequestRecord,
  radiusKm: number,
  factoryCoords: { lat: number; lng: number } | null
): Promise<NearbyMatchRecord[]> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  if (!isEdgeFunctionMarkedUnavailable('inventory-nearby')) {
    const { data, error } = await client.functions.invoke(
      `inventory-nearby?request_id=${encodeURIComponent(request.id)}&radius_km=${radiusKm}`,
      { method: 'GET' }
    );
    if (!error && Array.isArray(data?.matches)) {
      return rankNearbyMatches(data.matches as NearbyMatchRecord[], request.urgency);
    }
    if (error && !isEdgeUnavailableError(error)) {
      throw new Error(error.message || 'Unable to load nearby matches.');
    }
    if (error) markEdgeFunctionUnavailable('inventory-nearby');
  }

  // Try Postgres RPC next (server-side Haversine + Business Rule 1 & Rule 6)
  const { data: rpcData, error: rpcError } = await client.rpc('find_nearby_inventory', {
    p_request_id: request.id,
    p_radius_km: radiusKm,
  });

  if (!rpcError && Array.isArray(rpcData)) {
    return rankNearbyMatches(
      rpcData.map((row) => ({
        ...row,
        rating: Number(row.rating),
        distance_km: Number(row.distance_km),
        price: Number(row.price),
      })) as NearbyMatchRecord[],
      request.urgency
    );
  }

  // Client RLS fallback if RPC migration 00006 hasn't been executed in SQL Editor yet
  const { data: invRows, error: invError } = await client
    .from('inventory')
    .select(
      'id, dealer_id, part_id, quantity, reserved_quantity, price, condition, stock_status, last_verified_at, dealers!inner(id, business_name, supplier_type, zone, phone, rating, rating_count, latitude, longitude, verification_status), parts!inner(id, name, part_number, brand, category, description, compatible_codes)'
    )
    .neq('stock_status', 'out_of_stock');

  if (invError) throw new Error(invError.message);

  const q = (request.search_query || request.description || '').trim().toLowerCase();
  const tokens = q.split(/[\s,]+/).filter((t) => t.length >= 2);
  const matches: NearbyMatchRecord[] = [];

  for (const raw of invRows ?? []) {
    const dealer = Array.isArray(raw.dealers) ? raw.dealers[0] : raw.dealers;
    const part = Array.isArray(raw.parts) ? raw.parts[0] : raw.parts;
    if (!dealer || !part || dealer.verification_status !== 'verified') continue;

    const available = raw.quantity - raw.reserved_quantity;
    if (available <= 0) continue;

    const haystack = [part.name, part.part_number, part.compatible_codes, part.description, part.category]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const matched =
      (request.part_id && part.id === request.part_id) ||
      (request.category && part.category === request.category) ||
      tokens.some((tok) => haystack.includes(tok));

    if (!matched) continue;

    const dist =
      factoryCoords && dealer.latitude !== null && dealer.longitude !== null
        ? haversineDistanceKm(factoryCoords.lat, factoryCoords.lng, dealer.latitude, dealer.longitude)
        : 0;

    if (dist > radiusKm) continue;

    matches.push({
      inventory_id: raw.id,
      dealer_id: dealer.id,
      business_name: dealer.business_name,
      supplier_type: dealer.supplier_type as SupplierType,
      zone: (dealer.zone as HingnaZoneId | null) ?? null,
      phone: dealer.phone,
      rating: Number(dealer.rating),
      rating_count: dealer.rating_count,
      latitude: dealer.latitude,
      longitude: dealer.longitude,
      distance_km: dist,
      estimated_eta_mins: estimateHingnaEtaMins(dist),
      part_id: part.id,
      part_name: part.name,
      part_number: part.part_number,
      brand: part.brand,
      category: part.category as PartCategory,
      compatible_codes: part.compatible_codes,
      available_quantity: available,
      price: Number(raw.price),
      condition: raw.condition as PartCondition,
      last_verified_at: raw.last_verified_at,
      is_stale: isMatchStale(raw.last_verified_at),
      full_quantity_available: available >= request.requested_quantity,
      quote_status: null,
    });
  }

  return rankNearbyMatches(matches, request.urgency);
}

export async function listDealerIncomingRequests(
  dealerId: string
): Promise<DealerIncomingRequestRecord[]> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  if (!isEdgeFunctionMarkedUnavailable('dealer-requests')) {
    const { data, error } = await client.functions.invoke('dealer-requests', { method: 'GET' });
    if (!error && Array.isArray(data?.requests)) {
      return sortRequestsByUrgency(data.requests as DealerIncomingRequestRecord[]);
    }
    if (error && !isEdgeUnavailableError(error)) {
      throw new Error(error.message || 'Unable to load incoming requests.');
    }
    if (error) markEdgeFunctionUnavailable('dealer-requests');
  }

  const { data, error } = await client
    .from('requests')
    .select('*, parts(*), factories(name, zone), quotes(id, dealer_id, status)')
    .in('status', ['open', 'quotes_received'])
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);

  const normalized = (data ?? []).map((row) => {
    const quotes = Array.isArray(row.quotes)
      ? (row.quotes as Array<{ dealer_id: string; status: QuoteStatus }>)
      : [];
    const ownQuote = quotes.find((q) => q.dealer_id === dealerId);
    const factoryInfo = Array.isArray(row.factories) ? row.factories[0] : row.factories;
    return {
      ...row,
      factories: factoryInfo ?? null,
      supplier_confirmation_status: ownQuote?.status ?? 'pending_supplier',
    } as DealerIncomingRequestRecord;
  });

  return sortRequestsByUrgency(normalized);
}
