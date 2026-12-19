'use client';

import { ArrowRight, Receipt } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  listOrders,
  ORDER_STATUS_META,
  PAYMENT_MODE_LABELS,
  type OrderRecord,
} from '@/lib/api/orders';
import { formatRelativeVerifiedTime } from '@/lib/inventory/freshness';
import { getCategoryPartImage } from '@/lib/parts/partImages';
import { getOrderMiniProgressMeta } from '@/lib/workflow/stageTracker';

interface OrdersListCardProps {
  roleView: 'factory' | 'supplier';
}

export function OrdersListCard({ roleView }: OrdersListCardProps) {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void listOrders()
      .then((rows) => {
        if (active) setOrders(rows);
      })
      .catch(() => {
        if (active) setOrders([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading || orders.length === 0) return null;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Receipt className="w-5 h-5 text-live-green" aria-hidden="true" />
        <h2 className="font-headline text-headline-home text-on-surface">
          Reserved Orders ({orders.length})
        </h2>
      </div>

      <div className="stagger-grid grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {orders.map((order) => {
          const statusMeta = ORDER_STATUS_META[order.status];
          const counterparty =
            roleView === 'factory'
              ? order.dealers?.business_name ?? 'Verified Supplier'
              : order.factories?.name ?? 'Factory';
          const partTitle =
            order.requests?.parts?.name ||
            order.requests?.search_query ||
            order.requests?.description ||
            'Spare Part Order';
          const category = order.requests?.parts?.category ?? order.requests?.category ?? null;
          const mini = getOrderMiniProgressMeta(order.status);

          return (
            <Link
              key={order.id}
              href={`/orders/detail?id=${encodeURIComponent(order.id)}`}
              className="group card-smooth rounded-bento bg-surface-white border border-outline-subtle hover:border-primary p-4 shadow-sm flex items-center gap-3.5"
            >
              <div className="w-20 h-20 rounded-2xl overflow-hidden bg-surface-warm border border-outline-subtle shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getCategoryPartImage(category)}
                  alt={partTitle}
                  loading="lazy"
                  className="w-full h-full object-cover spindle-img-zoom"
                />
              </div>

              <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full border font-label text-[11px] ${statusMeta.badgeClass}`}
                  >
                    {statusMeta.label}
                  </span>
                  <span className="font-label text-[11px] text-muted-ink tabular-nums">
                    {formatRelativeVerifiedTime(order.created_at)}
                  </span>
                </div>

                <div>
                  <h3 className="font-title text-title-card text-on-surface line-clamp-1">
                    {partTitle}
                  </h3>
                  <p className="font-body text-[12px] text-slate-ink truncate">
                    {counterparty} • {order.quantity} unit(s) • {PAYMENT_MODE_LABELS[order.payment_mode]}
                  </p>
                </div>

                <progress
                  className="spindle-progress h-1.5"
                  value={mini.percent}
                  max={100}
                  aria-label={`Order progress ${mini.stepText}`}
                />

                <div className="pt-1 flex items-center justify-between text-body-sm">
                  <span className="font-title text-title-card-sm text-on-surface tabular-nums">
                    ₹{Number(order.total_amount).toLocaleString('en-IN')}
                  </span>
                  <span className="inline-flex items-center gap-1 font-label text-label-micro text-on-surface">
                    <span>{mini.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
