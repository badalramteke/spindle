import type { DeliveryStatus, OrderStatus, RequestStatus } from '@/lib/constants';

export type LifecycleStageId = 'raise' | 'quote' | 'reserve' | 'porter' | 'otp' | 'rated';

export type LifecycleStageState = 'done' | 'active' | 'upcoming';

export interface LifecycleStageItem {
  id: LifecycleStageId;
  label: string;
  shortLabel: string;
  state: LifecycleStageState;
}

export interface LifecycleTrackerSnapshot {
  currentIndex: number; // 0..5, or 6 when fully complete (rated)
  percent: number; // 0..100 for semantic <progress>
  stages: LifecycleStageItem[];
  nextTitle: string;
  nextSubtitle: string;
}

const STAGE_DEFS: ReadonlyArray<{ id: LifecycleStageId; label: string; shortLabel: string }> = [
  { id: 'raise', label: 'Raise Part', shortLabel: 'Raise' },
  { id: 'quote', label: 'Confirm Stock', shortLabel: 'Quote' },
  { id: 'reserve', label: 'Reserve Order', shortLabel: 'Reserve' },
  { id: 'porter', label: 'Porter Dispatch', shortLabel: 'Porter' },
  { id: 'otp', label: 'OTP Handover', shortLabel: 'OTP' },
  { id: 'rated', label: 'Rate Supplier', shortLabel: 'Rated' },
];

export function computeLifecycleStage(params: {
  requestStatus?: RequestStatus | null;
  confirmedQuoteCount?: number;
  orderStatus?: OrderStatus | null;
  deliveryStatus?: DeliveryStatus | null;
  hasRating?: boolean;
}): LifecycleTrackerSnapshot {
  const {
    requestStatus = null,
    confirmedQuoteCount = 0,
    orderStatus = null,
    deliveryStatus = null,
    hasRating = false,
  } = params;

  let currentIndex = 0;
  let completedAll = false;
  let nextTitle = 'Raise a spare-part request';
  let nextSubtitle = 'Pick a category or enter specs to notify nearby verified suppliers.';

  if (orderStatus === 'receipt_confirmed') {
    if (hasRating) {
      currentIndex = 5;
      completedAll = true;
      nextTitle = 'Workflow complete';
      nextSubtitle = 'Stock is deducted and your supplier rating is saved.';
    } else {
      currentIndex = 5;
      nextTitle = 'Rate the supplier';
      nextSubtitle = 'Pick 1–5 stars and quick tags to finish this order.';
    }
  } else if (orderStatus === 'disputed') {
    currentIndex = 4;
    nextTitle = 'Order flagged for review';
    nextSubtitle = 'Cluster Admin can confirm receipt or cancel and release reserved stock.';
  } else if (orderStatus === 'cancelled' || requestStatus === 'cancelled') {
    currentIndex = 0;
    nextTitle = 'Cancelled';
    nextSubtitle = 'No stock is locked. Raise a new request whenever needed.';
  } else if (orderStatus === 'delivered' || deliveryStatus === 'delivered') {
    currentIndex = 4;
    nextTitle = 'Confirm part with 4-digit OTP';
    nextSubtitle = 'Factory enters the Gate-Pass OTP to verify delivery and deduct stock.';
  } else if (orderStatus === 'in_delivery' || (deliveryStatus && deliveryStatus !== 'cancelled')) {
    currentIndex = 3;
    nextTitle = 'Advance Porter delivery';
    nextSubtitle = 'Supplier moves delivery from Driver Assigned → Delivered at Gate.';
  } else if (orderStatus === 'reserved' || requestStatus === 'reserved') {
    currentIndex = 3;
    nextTitle = 'Book Porter or self-pickup';
    nextSubtitle = 'Vehicle tier auto-matches shipment weight. One click creates dispatch.';
  } else if (
    requestStatus === 'quotes_received' ||
    confirmedQuoteCount > 0
  ) {
    currentIndex = 2;
    nextTitle = 'Compare quotes & reserve stock';
    nextSubtitle = 'Pick payment mode and click Select & Reserve to generate the Gate Pass.';
  } else if (requestStatus === 'open') {
    currentIndex = 1;
    nextTitle = 'Waiting for supplier stock confirmation';
    nextSubtitle = 'A verified dealer or workshop confirms qty, price, and ETA.';
  } else if (requestStatus === 'in_delivery') {
    currentIndex = 3;
    nextTitle = 'Track delivery to factory gate';
    nextSubtitle = 'Open the Gate-Pass Slip to follow Porter updates.';
  } else if (requestStatus === 'completed') {
    currentIndex = 5;
    completedAll = hasRating;
    nextTitle = hasRating ? 'Workflow complete' : 'Rate the supplier';
    nextSubtitle = hasRating
      ? 'Stock is deducted and your supplier rating is saved.'
      : 'Pick 1–5 stars and quick tags to finish this order.';
  }

  const stages: LifecycleStageItem[] = STAGE_DEFS.map((def, idx) => ({
    ...def,
    state: completedAll || idx < currentIndex ? 'done' : idx === currentIndex ? 'active' : 'upcoming',
  }));

  const percent = completedAll
    ? 100
    : currentIndex === STAGE_DEFS.length - 1
      ? 92
      : Math.round((currentIndex / STAGE_DEFS.length) * 100);

  return {
    currentIndex,
    percent,
    stages,
    nextTitle,
    nextSubtitle,
  };
}

export function getOrderMiniProgressMeta(status: OrderStatus): {
  stepText: string;
  actionLabel: string;
  percent: number;
} {
  switch (status) {
    case 'reserved':
      return { stepText: '3/6', actionLabel: 'Book Porter', percent: 45 };
    case 'in_delivery':
      return { stepText: '4/6', actionLabel: 'Track Delivery', percent: 65 };
    case 'delivered':
      return { stepText: '5/6', actionLabel: 'Enter OTP', percent: 85 };
    case 'receipt_confirmed':
      return { stepText: '6/6', actionLabel: 'View / Rate', percent: 100 };
    case 'disputed':
      return { stepText: '!', actionLabel: 'In Dispute', percent: 80 };
    case 'cancelled':
      return { stepText: '—', actionLabel: 'Cancelled', percent: 0 };
  }
}
