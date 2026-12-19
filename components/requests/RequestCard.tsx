'use client';

import { ArrowRight, Ban, CalendarClock, Factory } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getPartPhotoSignedUrl } from '@/lib/api/inventory';
import { canCancelRequest, type RequestRecord } from '@/lib/api/requests';
import { formatRelativeVerifiedTime } from '@/lib/inventory/freshness';
import { getCategoryPartImage } from '@/lib/parts/partImages';
import { REQUEST_STATUS_META, URGENCY_META } from './requestMeta';

interface RequestCardProps {
  request: RequestRecord;
  busy: boolean;
  onCancel: (request: RequestRecord) => void;
}

export function RequestCard({ request, busy, onCancel }: RequestCardProps) {
  const [signedImg, setSignedImg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!request.image_url) {
      setSignedImg(null);
      return;
    }
    void getPartPhotoSignedUrl(request.image_url).then((url) => {
      if (active) setSignedImg(url);
    });
    return () => {
      active = false;
    };
  }, [request.image_url]);

  const urgencyMeta = URGENCY_META[request.urgency];
  const statusMeta = REQUEST_STATUS_META[request.status];
  const category = request.category ?? request.parts?.category ?? null;
  const imgSrc = signedImg ?? getCategoryPartImage(category);
  const title = request.parts?.name || request.search_query || request.category || 'Spare-Part Request';

  return (
    <article className="group card-smooth rounded-bento bg-surface-white border border-outline-subtle hover:border-primary/40 overflow-hidden shadow-sm flex flex-col">
      <div className="relative h-40 w-full bg-surface-warm border-b border-outline-subtle overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imgSrc}
          alt={title}
          loading="lazy"
          className="w-full h-full object-cover spindle-img-zoom"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-primary/30 to-transparent"
        />
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
          <span
            className={`px-2.5 py-0.5 rounded-full border font-label text-[11px] inline-flex items-center gap-1 bg-surface-white/95 backdrop-blur-sm ${urgencyMeta.badgeClass}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${urgencyMeta.dotClass}`} aria-hidden="true" />
            <span>{urgencyMeta.label}</span>
          </span>
          <span
            className={`px-2.5 py-0.5 rounded-full border font-label text-[11px] bg-surface-white/95 backdrop-blur-sm ${statusMeta.badgeClass}`}
          >
            {statusMeta.label}
          </span>
        </div>
      </div>

      <div className="p-4 flex flex-col gap-2.5 flex-1 justify-between">
        <div>
          <h3 className="font-title text-title-card text-on-surface line-clamp-1">{title}</h3>
          <p className="font-body text-body-sm text-slate-ink mt-0.5 line-clamp-2">
            {request.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-slate-ink pt-2 border-t border-outline-subtle">
          <span className="font-title text-on-surface tabular-nums">
            Qty: {request.requested_quantity}
          </span>
          {request.machine_name && (
            <span className="inline-flex items-center gap-1">
              <Factory className="w-3.5 h-3.5 text-muted-ink" aria-hidden="true" />
              <span>{request.machine_name}</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1 ml-auto text-muted-ink tabular-nums">
            <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{formatRelativeVerifiedTime(request.created_at)}</span>
          </span>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <Link
            href={`/factory/requests/detail?id=${encodeURIComponent(request.id)}`}
            className="btn-press flex-1 h-9 px-3.5 rounded-full bg-primary text-on-primary hover:bg-primary-hover font-label text-[12px] inline-flex items-center justify-center gap-1.5"
          >
            <span>
              {request.status === 'quotes_received'
                ? 'Compare Quotes'
                : request.status === 'reserved' || request.status === 'in_delivery'
                  ? 'Track Order'
                  : 'Matches & Quotes'}
            </span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>

          {canCancelRequest(request.status) && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onCancel(request)}
              className="h-9 px-3 rounded-full bg-surface-warm border border-outline-subtle hover:bg-blush-surface hover:border-blush-border hover:text-crimson-urgent disabled:opacity-50 font-label text-[12px] inline-flex items-center justify-center gap-1 transition-colors shrink-0"
            >
              <Ban className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{busy ? '...' : 'Cancel'}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
