import { FRESHNESS_THRESHOLDS_HOURS, type PartCondition, type StockStatus } from '@/lib/constants';

export type FreshnessLevel = 'fresh' | 'check_needed' | 'stale';

export interface FreshnessMeta {
  level: FreshnessLevel;
  label: string;
  relativeText: string;
  badgeClass: string;
  dotClass: string;
}

export function computeStockStatus(quantity: number, minimumQuantity: number): StockStatus {
  if (quantity <= 0) {
    return 'out_of_stock';
  }
  if (quantity <= minimumQuantity) {
    return 'low_stock';
  }
  return 'in_stock';
}

export function formatRelativeVerifiedTime(isoTimestamp: string, nowMs = Date.now()): string {
  const parsedMs = Date.parse(isoTimestamp);
  if (!Number.isFinite(parsedMs)) {
    return 'Unverified';
  }
  const diffMinutes = Math.max(0, Math.floor((nowMs - parsedMs) / 60000));
  if (diffMinutes < 1) return 'Just now';
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

export function getFreshnessMeta(isoTimestamp: string, nowMs = Date.now()): FreshnessMeta {
  const parsedMs = Date.parse(isoTimestamp);
  const ageHours = Number.isFinite(parsedMs) ? Math.max(0, (nowMs - parsedMs) / 3600000) : Infinity;
  const relativeText = formatRelativeVerifiedTime(isoTimestamp, nowMs);

  if (ageHours <= FRESHNESS_THRESHOLDS_HOURS.freshMaxHours) {
    return {
      level: 'fresh',
      label: 'Fresh',
      relativeText,
      badgeClass: 'bg-mint-surface text-green-ink border-live-green/30',
      dotClass: 'bg-live-green',
    };
  }

  if (ageHours <= FRESHNESS_THRESHOLDS_HOURS.checkNeededMaxHours) {
    return {
      level: 'check_needed',
      label: 'Check Needed',
      relativeText,
      badgeClass: 'bg-amber-surface text-on-surface border-amber-border',
      dotClass: 'bg-amber-500',
    };
  }

  return {
    level: 'stale',
    label: 'Stale',
    relativeText,
    badgeClass: 'bg-blush-surface text-crimson-urgent border-blush-border',
    dotClass: 'bg-crimson-urgent',
  };
}

export const CONDITION_LABELS: Readonly<Record<PartCondition, string>> = {
  new_oem: 'New (OEM)',
  new_aftermarket: 'New (Aftermarket)',
  surplus_unused: 'Surplus Unused',
  refurbished: 'Refurbished',
};

export const STOCK_STATUS_META: Readonly<
  Record<StockStatus, { label: string; badgeClass: string }>
> = {
  in_stock: {
    label: 'In Stock',
    badgeClass: 'bg-mint-surface text-green-ink border-live-green/30',
  },
  low_stock: {
    label: 'Low Stock',
    badgeClass: 'bg-amber-surface text-on-surface border-amber-border',
  },
  out_of_stock: {
    label: 'Unavailable',
    badgeClass: 'bg-blush-surface text-crimson-urgent border-blush-border',
  },
};
