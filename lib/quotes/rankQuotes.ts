import type {
  HingnaZoneId,
  PartCondition,
  QuoteStatus,
  RequestUrgency,
  SupplierType,
} from '@/lib/constants';

export interface ConfirmedQuoteRecord {
  id: string;
  request_id: string;
  dealer_id: string;
  inventory_id: string | null;
  quantity: number;
  price: number;
  condition: PartCondition;
  estimated_delivery_time: number;
  delivery_fee: number;
  distance_km: number | null;
  notes: string | null;
  photo_url: string | null;
  status: QuoteStatus;
  confirmed_at: string | null;
  created_at: string;
  dealers: {
    id: string;
    business_name: string;
    supplier_type: SupplierType;
    zone: HingnaZoneId | null;
    rating: number;
    rating_count: number;
    phone: string;
  } | null;
}

export type QuoteSortOption = 'rule6' | 'price' | 'rating';

export function computeQuoteTotal(quote: Pick<ConfirmedQuoteRecord, 'price' | 'quantity' | 'delivery_fee'>): number {
  return Number(((Number(quote.price) * quote.quantity) + Number(quote.delivery_fee || 0)).toFixed(2));
}

/**
 * Business Rule 6 ranking:
 * - Critical quotes ALWAYS sort by: full quantity >= requested -> shortest ETA -> lowest total price.
 * - Normal / High quotes support optional toggle by lowest price or highest supplier rating.
 */
export function rankConfirmedQuotes(
  quotes: ConfirmedQuoteRecord[],
  requestedQty: number,
  urgency: RequestUrgency,
  sortMode: QuoteSortOption = 'rule6'
): ConfirmedQuoteRecord[] {
  const effectiveMode: QuoteSortOption = urgency === 'critical' ? 'rule6' : sortMode;

  return [...quotes].sort((a, b) => {
    if (effectiveMode === 'price') {
      return computeQuoteTotal(a) - computeQuoteTotal(b);
    }
    if (effectiveMode === 'rating') {
      const ratingDiff = Number(b.dealers?.rating ?? 0) - Number(a.dealers?.rating ?? 0);
      if (ratingDiff !== 0) return ratingDiff;
      return computeQuoteTotal(a) - computeQuoteTotal(b);
    }

    const aFull = a.quantity >= requestedQty;
    const bFull = b.quantity >= requestedQty;
    if (aFull !== bFull) return aFull ? -1 : 1;

    if (a.estimated_delivery_time !== b.estimated_delivery_time) {
      return a.estimated_delivery_time - b.estimated_delivery_time;
    }
    return computeQuoteTotal(a) - computeQuoteTotal(b);
  });
}
