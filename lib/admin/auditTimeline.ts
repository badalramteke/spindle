export interface AuditTimelineEvent {
  id: string;
  timestamp: string;
  source: 'request' | 'quote' | 'order' | 'delivery' | 'alert';
  title: string;
  detail: string;
}

export interface AuditOrderBundle {
  orderId: string;
  requestCreatedAt?: string | null;
  requestDescription?: string | null;
  quoteConfirmedAt?: string | null;
  orderCreatedAt?: string | null;
  orderStatus?: string | null;
  pickupTime?: string | null;
  deliveryTime?: string | null;
  receiptConfirmedAt?: string | null;
  alerts?: Array<{
    id: string;
    type: string;
    title: string;
    message: string;
    created_at: string;
  }>;
}

/**
 * Builds an immutable audit timeline strictly from existing schema timestamps
 * and alerts history (zero separate audit_logs table).
 */
export function buildOrderAuditTimeline(bundle: AuditOrderBundle): AuditTimelineEvent[] {
  const events: AuditTimelineEvent[] = [];

  if (bundle.requestCreatedAt) {
    events.push({
      id: `${bundle.orderId}-req`,
      timestamp: bundle.requestCreatedAt,
      source: 'request',
      title: 'Request Created',
      detail: bundle.requestDescription ?? 'Spare-part request submitted by factory.',
    });
  }

  if (bundle.quoteConfirmedAt) {
    events.push({
      id: `${bundle.orderId}-quote`,
      timestamp: bundle.quoteConfirmedAt,
      source: 'quote',
      title: 'Supplier Confirmed Stock',
      detail: 'Stock availability, unit price, and ETA confirmed.',
    });
  }

  if (bundle.orderCreatedAt) {
    events.push({
      id: `${bundle.orderId}-order`,
      timestamp: bundle.orderCreatedAt,
      source: 'order',
      title: 'Order Reserved',
      detail: `Current status: ${bundle.orderStatus ?? 'reserved'}.`,
    });
  }

  if (bundle.pickupTime) {
    events.push({
      id: `${bundle.orderId}-pickup`,
      timestamp: bundle.pickupTime,
      source: 'delivery',
      title: 'Picked Up from Supplier',
      detail: 'Hyperlocal delivery pickup timestamp recorded.',
    });
  }

  if (bundle.deliveryTime) {
    events.push({
      id: `${bundle.orderId}-delivered`,
      timestamp: bundle.deliveryTime,
      source: 'delivery',
      title: 'Delivered at Factory Gate',
      detail: 'Delivery completion timestamp recorded.',
    });
  }

  if (bundle.receiptConfirmedAt) {
    events.push({
      id: `${bundle.orderId}-receipt`,
      timestamp: bundle.receiptConfirmedAt,
      source: 'order',
      title: 'Receipt Confirmed (OTP Verified)',
      detail: 'Factory confirmed physical arrival; reserved stock deducted.',
    });
  }

  for (const alert of bundle.alerts ?? []) {
    events.push({
      id: `alert-${alert.id}`,
      timestamp: alert.created_at,
      source: 'alert',
      title: alert.title,
      detail: alert.message,
    });
  }

  return events.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}
