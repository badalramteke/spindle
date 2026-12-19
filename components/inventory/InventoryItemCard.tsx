'use client';

import {
  CheckCircle2,
  Minus,
  Pencil,
  Plus,
  Power,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getPartPhotoSignedUrl, type InventoryItemRecord } from '@/lib/api/inventory';
import {
  CONDITION_LABELS,
  getFreshnessMeta,
  STOCK_STATUS_META,
} from '@/lib/inventory/freshness';
import { getCategoryPartImage } from '@/lib/parts/partImages';

interface InventoryItemCardProps {
  item: InventoryItemRecord;
  busy: boolean;
  onQuickQtyChange: (item: InventoryItemRecord, delta: number) => void;
  onVerifyToday: (item: InventoryItemRecord) => void;
  onToggleUnavailable: (item: InventoryItemRecord) => void;
  onEdit: (item: InventoryItemRecord) => void;
  onDelete: (item: InventoryItemRecord) => void;
}

export function InventoryItemCard({
  item,
  busy,
  onQuickQtyChange,
  onVerifyToday,
  onToggleUnavailable,
  onEdit,
  onDelete,
}: InventoryItemCardProps) {
  const [signedThumbUrl, setSignedThumbUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!item.image_url) {
      setSignedThumbUrl(null);
      return;
    }
    void getPartPhotoSignedUrl(item.image_url).then((url) => {
      if (active) setSignedThumbUrl(url);
    });
    return () => {
      active = false;
    };
  }, [item.image_url]);

  const freshness = getFreshnessMeta(item.last_verified_at);
  const stockMeta = STOCK_STATUS_META[item.stock_status];
  const isUnavailable = item.stock_status === 'out_of_stock';

  const displayPhotoUrl = signedThumbUrl ?? getCategoryPartImage(item.parts.category);

  return (
    <article className="card-smooth rounded-bento bg-surface-white border border-outline-subtle p-4 flex flex-col gap-3 shadow-sm hover:border-primary/40">
      <div className="flex items-start gap-3">
        <div className="w-20 h-20 rounded-2xl bg-surface-warm border border-outline-subtle overflow-hidden shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={displayPhotoUrl}
            alt={item.parts.name}
            loading="lazy"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`px-2.5 py-0.5 rounded-full border font-label text-[11px] ${stockMeta.badgeClass}`}
            >
              {stockMeta.label}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full border font-label text-[11px] inline-flex items-center gap-1 ${freshness.badgeClass}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${freshness.dotClass}`} aria-hidden="true" />
              <span>
                {freshness.label} • {freshness.relativeText}
              </span>
            </span>
          </div>

          <h3 className="font-title text-title-card text-on-surface mt-1 truncate">
            {item.parts.name}
          </h3>
          <p className="font-body text-body-sm text-slate-ink truncate">
            {[item.parts.brand, item.parts.part_number, item.parts.category]
              .filter(Boolean)
              .join(' • ')}
          </p>
          {item.parts.compatible_codes && (
            <p className="font-body text-[11px] text-muted-ink truncate">
              Equiv: {item.parts.compatible_codes}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-outline-subtle text-body-sm">
        <div>
          <span className="font-label text-[11px] text-muted-ink block">Price</span>
          <span className="font-title text-title-card-sm text-on-surface tabular-nums">
            ₹{Number(item.price).toLocaleString('en-IN')}
          </span>
        </div>
        <div>
          <span className="font-label text-[11px] text-muted-ink block">Condition</span>
          <span className="font-body text-body-sm text-on-surface">
            {CONDITION_LABELS[item.condition]}
          </span>
        </div>
        <div className="flex flex-col items-end">
          <span className="font-label text-[11px] text-muted-ink">Qty (Res: {item.reserved_quantity})</span>
          <div className="inline-flex items-center gap-1 mt-0.5">
            <button
              type="button"
              disabled={busy || item.quantity <= item.reserved_quantity}
              aria-label={`Decrease quantity for ${item.parts.name}`}
              onClick={() => onQuickQtyChange(item, -1)}
              className="w-7 h-7 rounded-full border border-outline-subtle bg-surface hover:bg-secondary disabled:opacity-40 inline-flex items-center justify-center"
            >
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <span className="min-w-[1.75rem] text-center font-title text-title-card-sm tabular-nums">
              {item.quantity}
            </span>
            <button
              type="button"
              disabled={busy}
              aria-label={`Increase quantity for ${item.parts.name}`}
              onClick={() => onQuickQtyChange(item, 1)}
              className="w-7 h-7 rounded-full border border-outline-subtle bg-surface hover:bg-secondary disabled:opacity-40 inline-flex items-center justify-center"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-subtle">
        <button
          type="button"
          disabled={busy}
          onClick={() => onVerifyToday(item)}
          className="h-8 px-3 rounded-full bg-mint-surface text-green-ink border border-live-green/30 hover:opacity-90 disabled:opacity-50 font-label text-[11px] inline-flex items-center gap-1.5"
        >
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Mark Verified Today</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => onToggleUnavailable(item)}
            title={isUnavailable ? 'Mark back in stock' : 'Mark as unavailable'}
            className="h-8 px-2.5 rounded-full bg-surface border border-outline-subtle hover:bg-secondary disabled:opacity-50 font-label text-[11px] inline-flex items-center gap-1"
          >
            <Power className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isUnavailable ? 'Enable' : 'Unavailable'}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onEdit(item)}
            aria-label={`Edit ${item.parts.name}`}
            className="w-8 h-8 rounded-full bg-surface border border-outline-subtle hover:bg-secondary inline-flex items-center justify-center"
          >
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={busy || item.reserved_quantity > 0}
            onClick={() => onDelete(item)}
            aria-label={`Delete ${item.parts.name}`}
            className="w-8 h-8 rounded-full bg-blush-surface border border-blush-border text-crimson-urgent hover:opacity-85 disabled:opacity-40 inline-flex items-center justify-center"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
