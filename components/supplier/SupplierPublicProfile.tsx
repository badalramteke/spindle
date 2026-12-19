'use client';

import { ArrowLeft, CheckCircle2, MapPin, Phone, Star } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  getVerifiedSupplierWithStock,
  type InventoryItemRecord,
  type PublicSupplierRecord,
} from '@/lib/api/inventory';
import { HINGNA_ZONE_MAP } from '@/lib/constants';
import { CONDITION_LABELS, getFreshnessMeta } from '@/lib/inventory/freshness';
import { getCategoryPartImage } from '@/lib/parts/partImages';

interface SupplierPublicProfileProps {
  dealerId: string | null;
}

export function SupplierPublicProfile({ dealerId }: SupplierPublicProfileProps) {
  const [loading, setLoading] = useState(true);
  const [supplier, setSupplier] = useState<PublicSupplierRecord | null>(null);
  const [items, setItems] = useState<InventoryItemRecord[]>([]);

  useEffect(() => {
    let active = true;
    if (!dealerId) {
      setLoading(false);
      return;
    }
    void getVerifiedSupplierWithStock(dealerId).then((res) => {
      if (!active) return;
      setSupplier(res.supplier);
      setItems(res.inventory);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [dealerId]);

  if (loading) {
    return (
      <div className="rounded-bento bg-surface-white border border-outline-subtle p-8 text-center text-body-sm text-slate-ink">
        Loading verified supplier storefront...
      </div>
    );
  }

  if (!supplier) {
    return (
      <div className="rounded-bento bg-surface-white border border-outline-subtle p-6 flex flex-col items-start gap-3">
        <h1 className="font-headline text-headline-home text-on-surface">
          Verified supplier not found
        </h1>
        <p className="font-body text-body-sm text-slate-ink">
          This supplier is not publicly listed yet.
        </p>
        <Link
          href="/suppliers"
          className="h-9 px-4 rounded-full bg-primary text-on-primary font-label text-label-micro inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Verified Suppliers</span>
        </Link>
      </div>
    );
  }

  const zoneLabel = supplier.zone ? HINGNA_ZONE_MAP[supplier.zone]?.label : 'Hingna MIDC';

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-hero bg-primary text-on-primary p-6 sm:p-8 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-mint-surface text-green-ink font-label text-label-micro">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Verified {supplier.supplier_type.replace('_', ' ')}</span>
          </span>
          <span className="inline-flex items-center gap-1 font-label text-label-micro text-cream-display tabular-nums">
            <Star className="w-4 h-4 fill-amber-400 text-amber-400" aria-hidden="true" />
            <span>{Number(supplier.rating).toFixed(2)}</span>
            <span className="text-secondary">({supplier.rating_count} ratings)</span>
          </span>
        </div>

        <h1 className="font-display text-[42px] leading-tight text-cream-display">
          {supplier.business_name}
        </h1>
        <div className="flex flex-wrap items-center gap-4 text-body-sm text-secondary">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-live-green" aria-hidden="true" />
            <span>
              {zoneLabel} — {supplier.address}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Phone className="w-4 h-4 text-coral-vermilion" aria-hidden="true" />
            <span>{supplier.phone}</span>
          </span>
        </div>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="font-headline text-headline-home text-on-surface">
          Public Verified Stock ({items.length})
        </h2>

        {items.length === 0 ? (
          <div className="rounded-bento bg-surface-white border border-outline-subtle p-6 text-body-sm text-slate-ink">
            No publicly available stock rows right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {items.map((item) => {
              const freshness = getFreshnessMeta(item.last_verified_at);
              const available = Math.max(0, item.quantity - item.reserved_quantity);
              return (
                <article
                  key={item.id}
                  className="rounded-bento bg-surface-white border border-outline-subtle overflow-hidden flex flex-col justify-between shadow-sm"
                >
                  <div className="relative h-40 w-full bg-surface-warm border-b border-outline-subtle overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getCategoryPartImage(item.parts.category)}
                      alt={item.parts.name}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                    <span
                      className={`absolute top-3 right-3 px-2.5 py-0.5 rounded-full border font-label text-[11px] bg-surface-white/95 backdrop-blur-sm ${freshness.badgeClass}`}
                    >
                      Verified {freshness.relativeText}
                    </span>
                  </div>

                  <div className="p-4 flex flex-col justify-between gap-3 flex-1">
                    <div>
                      <span className="font-label text-[11px] text-slate-ink">
                        {item.parts.brand || item.parts.category}
                      </span>
                      <h3 className="font-title text-title-card text-on-surface mt-0.5">
                        {item.parts.name}
                      </h3>
                      {item.parts.part_number && (
                        <p className="font-mono text-xs text-slate-ink">{item.parts.part_number}</p>
                      )}
                    </div>

                    <div className="pt-2 border-t border-outline-subtle flex items-center justify-between text-body-sm">
                      <span className="text-slate-ink">
                        {CONDITION_LABELS[item.condition]} • {available} avail
                      </span>
                      <span className="font-title text-title-card-sm text-on-surface tabular-nums">
                        ₹{Number(item.price).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
