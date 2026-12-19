import type {
  HingnaZoneId,
  PartCategory,
  PartCondition,
  QuoteStatus,
  RequestUrgency,
  SupplierType,
} from '@/lib/constants';
import { getFreshnessMeta } from '@/lib/inventory/freshness';

export interface NearbyMatchRecord {
  inventory_id: string;
  dealer_id: string;
  business_name: string;
  supplier_type: SupplierType;
  zone: HingnaZoneId | null;
  phone: string;
  rating: number;
  rating_count: number;
  latitude: number | null;
  longitude: number | null;
  distance_km: number;
  estimated_eta_mins: number;
  part_id: string;
  part_name: string;
  part_number: string | null;
  brand: string | null;
  category: PartCategory;
  compatible_codes: string | null;
  available_quantity: number;
  price: number;
  condition: PartCondition;
  last_verified_at: string;
  is_stale: boolean;
  full_quantity_available: boolean;
  quote_status: QuoteStatus | null;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const km = 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(Math.max(0, a))));
  return Number(km.toFixed(2));
}

export function estimateHingnaEtaMins(distanceKm: number): number {
  return 15 + Math.max(0, Math.round(distanceKm * 4));
}

/**
 * Business Rule 6 ranking:
 * - Critical: fresh stock first -> full quantity available -> shortest ETA -> lowest price.
 * - Normal / High: fresh stock first -> shortest distance -> lowest price.
 */
export function rankNearbyMatches(
  matches: NearbyMatchRecord[],
  urgency: RequestUrgency
): NearbyMatchRecord[] {
  return [...matches].sort((a, b) => {
    if (a.is_stale !== b.is_stale) {
      return a.is_stale ? 1 : -1;
    }

    if (urgency === 'critical') {
      if (a.full_quantity_available !== b.full_quantity_available) {
        return a.full_quantity_available ? -1 : 1;
      }
      if (a.estimated_eta_mins !== b.estimated_eta_mins) {
        return a.estimated_eta_mins - b.estimated_eta_mins;
      }
      return Number(a.price) - Number(b.price);
    }

    if (a.distance_km !== b.distance_km) {
      return a.distance_km - b.distance_km;
    }
    return Number(a.price) - Number(b.price);
  });
}

export function isMatchStale(lastVerifiedAt: string, nowMs = Date.now()): boolean {
  return getFreshnessMeta(lastVerifiedAt, nowMs).level === 'stale';
}

export function isCriticalEscalationDue(
  urgency: RequestUrgency,
  createdAtIso: string,
  confirmedCount: number,
  nowMs = Date.now()
): boolean {
  if (urgency !== 'critical' || confirmedCount > 0) return false;
  const createdMs = Date.parse(createdAtIso);
  if (!Number.isFinite(createdMs)) return false;
  return nowMs - createdMs >= 15 * 60 * 1000;
}

export function formatElapsedMinutes(createdAtIso: string, nowMs = Date.now()): string {
  const createdMs = Date.parse(createdAtIso);
  if (!Number.isFinite(createdMs)) return '0m';
  const mins = Math.max(0, Math.floor((nowMs - createdMs) / 60000));
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}
