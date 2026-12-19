'use client';

import { History } from 'lucide-react';
import type { AdminAuditOrderItem } from '@/lib/api/admin';
import { ORDER_STATUS_META } from '@/lib/api/orders';

interface AuditTimelineTabProps {
  items: AdminAuditOrderItem[];
}

const SOURCE_BADGE: Readonly<Record<string, string>> = {
  request: 'bg-surface-warm text-on-surface border-outline-subtle',
  quote: 'bg-amber-soft text-on-surface border-amber-border',
  order: 'bg-mint-surface text-green-ink border-live-green/35',
  delivery: 'bg-sand-surface text-on-surface border-amber-border',
  alert: 'bg-chip-bg text-slate-ink border-outline-subtle',
};

export function AuditTimelineTab({ items }: AuditTimelineTabProps) {
  if (items.length === 0) {
    return (
      <div className="rounded-bento bg-surface-white border border-outline-subtle p-6 text-body-sm text-slate-ink">
        Order audit timelines appear once factories reserve quotes. Events are assembled strictly from immutable database timestamps and alert history.
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-4">
      {items.map((item) => {
        const statusMeta = ORDER_STATUS_META[item.status];
        return (
          <article
            key={item.orderId}
            className="rounded-bento bg-surface-white border border-outline-subtle p-5 shadow-sm flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-outline-subtle">
              <div className="flex items-center gap-2 min-w-0">
                <History className="w-4 h-4 text-slate-ink shrink-0" aria-hidden="true" />
                <h3 className="font-title text-title-card text-on-surface truncate">
                  {item.orderRef} — {item.partLabel}
                </h3>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full border font-label text-[11px] ${statusMeta.badgeClass}`}>
                {statusMeta.label}
              </span>
            </div>

            <p className="font-body text-[12px] text-muted-ink">
              {item.factoryName} ← {item.dealerName}
            </p>

            <ol className="flex flex-col gap-2">
              {item.timeline.map((ev) => (
                <li
                  key={ev.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-body-sm py-1.5 border-l-2 border-outline-subtle pl-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full border font-label text-[10px] uppercase ${
                        SOURCE_BADGE[ev.source] ?? SOURCE_BADGE.alert
                      }`}
                    >
                      {ev.source}
                    </span>
                    <span className="font-title text-[13px] text-on-surface">{ev.title}</span>
                    <span className="font-body text-[12px] text-slate-ink">{ev.detail}</span>
                  </div>
                  <time className="font-mono text-[11px] text-muted-ink tabular-nums shrink-0">
                    {new Date(ev.timestamp).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </time>
                </li>
              ))}
            </ol>
          </article>
        );
      })}
    </section>
  );
}
