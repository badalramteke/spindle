'use client';

import { ArrowRight, CheckCircle2, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { EmptyOrdersIllustration } from '@/components/ui/IndustrialIllustrations';
import {
  resolveOrderDispute,
  type AdminOrderMonitorRecord,
} from '@/lib/api/admin';
import { ORDER_STATUS_META } from '@/lib/api/orders';

interface DisputesAndOrdersTabProps {
  orders: AdminOrderMonitorRecord[];
  onResolved: () => Promise<void>;
}

export function DisputesAndOrdersTab({ orders, onResolved }: DisputesAndOrdersTabProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleResolve = async (
    orderId: string,
    resolution: 'receipt_confirmed' | 'cancelled'
  ) => {
    setBusyId(orderId);
    setError(null);
    try {
      await resolveOrderDispute(
        orderId,
        resolution,
        resolution === 'cancelled'
          ? 'Order cancelled by Admin; reserved inventory released.'
          : 'Dispute resolved in favor of completed receipt.'
      );
      await onResolved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resolve dispute.');
    } finally {
      setBusyId(null);
    }
  };

  if (orders.length === 0) {
    return (
      <div className="rounded-bento bg-surface-white border border-outline-subtle p-8 text-center flex flex-col items-center gap-2">
        <EmptyOrdersIllustration className="w-24 h-24" />
        <p className="font-title text-title-card-sm text-on-surface">No orders yet</p>
        <p className="font-body text-body-sm text-slate-ink">
          Reserved orders and disputes will appear here.
        </p>
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-3">
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-blush-surface border border-blush-border px-4 py-2.5 text-body-sm text-crimson-urgent"
        >
          {error}
        </p>
      )}

      {orders.map((order) => {
        const statusMeta = ORDER_STATUS_META[order.status];
        const partLabel =
          order.requests?.parts?.name || order.requests?.description || 'Spare Part Order';

        return (
          <article
            key={order.id}
            className={`rounded-bento border p-4 shadow-sm flex flex-col gap-3 ${
              order.status === 'disputed'
                ? 'bg-blush-surface border-crimson-urgent/50'
                : 'bg-surface-white border-outline-subtle'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full border font-label text-[11px] ${statusMeta.badgeClass}`}>
                    {statusMeta.label}
                  </span>
                  <span className="font-mono text-[11px] text-muted-ink">
                    Ref: {order.id.slice(0, 8).toUpperCase()}
                  </span>
                </div>
                <h3 className="font-title text-title-card text-on-surface mt-1 truncate">
                  {partLabel}
                </h3>
                <p className="font-body text-body-sm text-slate-ink">
                  {order.factories?.name ?? 'Factory'} ← {order.dealers?.business_name ?? 'Supplier'} • {order.quantity} unit(s)
                </p>
              </div>

              <div className="text-right shrink-0">
                <span className="font-title text-title-card tabular-nums block">
                  ₹{Number(order.total_amount).toLocaleString('en-IN')}
                </span>
                <Link
                  href={`/orders/detail?id=${encodeURIComponent(order.id)}`}
                  className="inline-flex items-center gap-1 font-label text-[11px] text-on-surface hover:underline mt-0.5"
                >
                  <span>Inspect Gate Pass</span>
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {order.status === 'disputed' && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-blush-border">
                <button
                  type="button"
                  disabled={busyId === order.id}
                  onClick={() => void handleResolve(order.id, 'receipt_confirmed')}
                  className="h-9 px-3.5 rounded-full bg-primary text-on-primary font-label text-[11px] inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Mark Receipt Confirmed</span>
                </button>
                <button
                  type="button"
                  disabled={busyId === order.id}
                  onClick={() => void handleResolve(order.id, 'cancelled')}
                  className="h-9 px-3.5 rounded-full bg-surface-white border border-crimson-urgent text-crimson-urgent font-label text-[11px] inline-flex items-center gap-1.5"
                >
                  <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cancel &amp; Release Stock</span>
                </button>
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}
