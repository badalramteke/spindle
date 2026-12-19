import type { RequestStatus, RequestUrgency } from '@/lib/constants';

export const URGENCY_META: Readonly<
  Record<
    RequestUrgency,
    { label: string; subtitle: string; badgeClass: string; cardActiveClass: string; dotClass: string }
  >
> = {
  critical: {
    label: 'Critical',
    subtitle: 'Line Stopped • Need ASAP',
    badgeClass: 'bg-blush-surface text-crimson-urgent border-blush-border',
    cardActiveClass: 'bg-blush-surface border-crimson-urgent text-on-surface shadow-sm',
    dotClass: 'bg-crimson-urgent',
  },
  high: {
    label: 'High',
    subtitle: 'Same-Day Maintenance',
    badgeClass: 'bg-amber-surface text-on-surface border-amber-border',
    cardActiveClass: 'bg-amber-soft border-amber-500 text-on-surface shadow-sm',
    dotClass: 'bg-amber-500',
  },
  normal: {
    label: 'Normal',
    subtitle: 'Planned • 1–3 Days',
    badgeClass: 'bg-secondary text-on-secondary border-outline-subtle',
    cardActiveClass: 'bg-surface-white border-primary text-on-surface shadow-sm',
    dotClass: 'bg-slate-ink',
  },
};

export const REQUEST_STATUS_META: Readonly<
  Record<RequestStatus, { label: string; badgeClass: string }>
> = {
  open: {
    label: 'Open',
    badgeClass: 'bg-mint-surface text-green-ink border-live-green/30',
  },
  quotes_received: {
    label: 'Quotes Received',
    badgeClass: 'bg-amber-surface text-on-surface border-amber-border',
  },
  reserved: {
    label: 'Reserved',
    badgeClass: 'bg-secondary text-on-surface border-outline-subtle',
  },
  in_delivery: {
    label: 'In Delivery',
    badgeClass: 'bg-sand-surface text-on-surface border-amber-border',
  },
  completed: {
    label: 'Completed',
    badgeClass: 'bg-mint-surface text-green-ink border-live-green/30',
  },
  cancelled: {
    label: 'Cancelled',
    badgeClass: 'bg-chip-bg text-muted-ink border-outline-subtle',
  },
};

export type RequestTabId = 'open' | 'active' | 'completed' | 'cancelled';

export const REQUEST_TABS: ReadonlyArray<{
  id: RequestTabId;
  label: string;
  statuses: readonly RequestStatus[];
}> = [
  { id: 'open', label: 'Open', statuses: ['open', 'quotes_received'] },
  { id: 'active', label: 'Reserved / In Delivery', statuses: ['reserved', 'in_delivery'] },
  { id: 'completed', label: 'Completed', statuses: ['completed'] },
  { id: 'cancelled', label: 'Cancelled', statuses: ['cancelled'] },
];
