'use client';

import { AlertTriangle, Clock } from 'lucide-react';
import { REQUEST_STATUS_META, URGENCY_META } from '@/components/requests/requestMeta';
import type { AdminRequestMonitorRecord } from '@/lib/api/admin';
import { formatElapsedMinutes, isCriticalEscalationDue } from '@/lib/matching/rankMatches';

interface RequestMonitorTabProps {
  requests: AdminRequestMonitorRecord[];
}

export function RequestMonitorTab({ requests }: RequestMonitorTabProps) {
  if (requests.length === 0) {
    return (
      <div className="rounded-bento bg-surface-white border border-outline-subtle p-6 text-body-sm text-slate-ink">
        No spare-part requests logged yet.
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-3">
      {requests.map((req) => {
        const urgencyMeta = URGENCY_META[req.urgency];
        const statusMeta = REQUEST_STATUS_META[req.status];
        const stuck =
          (req.status === 'open' || req.status === 'quotes_received') &&
          isCriticalEscalationDue(req.urgency, req.created_at, req.confirmed_quote_count);

        return (
          <article
            key={req.id}
            className={`rounded-bento border p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              stuck
                ? 'bg-blush-surface border-crimson-urgent/50'
                : req.urgency === 'critical'
                  ? 'bg-blush-surface/40 border-blush-border'
                  : 'bg-surface-white border-outline-subtle'
            }`}
          >
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`px-2 py-0.5 rounded-full border font-label text-[11px] ${urgencyMeta.badgeClass}`}>
                  {urgencyMeta.label}
                </span>
                <span className={`px-2 py-0.5 rounded-full border font-label text-[11px] ${statusMeta.badgeClass}`}>
                  {statusMeta.label}
                </span>
                {stuck && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-crimson-urgent text-on-primary font-label text-[11px]">
                    <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                    <span>Unconfirmed &gt; 15m</span>
                  </span>
                )}
              </div>

              <h3 className="font-title text-title-card text-on-surface truncate">
                {req.parts?.name || req.search_query || req.category || 'Spare-Part Request'}
              </h3>
              <p className="font-body text-body-sm text-slate-ink line-clamp-1">
                {req.factories?.name ?? 'Factory'} • Qty: {req.requested_quantity} • {req.confirmed_quote_count} confirmed quote(s)
              </p>
            </div>

            <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
              <span className="inline-flex items-center gap-1 font-label text-label-micro text-muted-ink tabular-nums">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{formatElapsedMinutes(req.created_at)}</span>
              </span>
              <span className="font-mono text-[11px] text-slate-ink">
                {req.factories?.phone ?? ''}
              </span>
            </div>
          </article>
        );
      })}
    </section>
  );
}
