import { CheckCircle2, Clock, MapPin, Phone, Star, Store } from 'lucide-react';
import Link from 'next/link';
import { HINGNA_ZONE_MAP } from '@/lib/constants';
import { CONDITION_LABELS, getFreshnessMeta } from '@/lib/inventory/freshness';
import type { NearbyMatchRecord } from '@/lib/matching/rankMatches';
import { getCategoryPartImage } from '@/lib/parts/partImages';

interface NearbyMatchCardProps {
  match: NearbyMatchRecord;
  rank: number;
  showFallbackPhone: boolean;
}

export function NearbyMatchCard({ match, rank, showFallbackPhone }: NearbyMatchCardProps) {
  const freshness = getFreshnessMeta(match.last_verified_at);
  const zoneLabel = match.zone ? HINGNA_ZONE_MAP[match.zone]?.shortLabel : 'Hingna MIDC';
  const confirmed = match.quote_status === 'confirmed' || match.quote_status === 'selected';

  return (
    <article className="group card-smooth rounded-bento bg-surface-white border border-outline-subtle hover:border-primary/40 p-4 shadow-sm flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <div className="relative w-20 h-20 rounded-2xl overflow-hidden bg-surface-warm border border-outline-subtle shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={getCategoryPartImage(match.category)}
            alt={match.part_name}
            loading="lazy"
            className="w-full h-full object-cover spindle-img-zoom"
          />
          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-primary text-on-primary font-label text-[10px] tabular-nums">
            #{rank}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`px-2 py-0.5 rounded-full border font-label text-[11px] inline-flex items-center gap-1 ${
                confirmed
                  ? 'bg-mint-surface text-green-ink border-live-green/35'
                  : 'bg-amber-soft text-on-surface border-amber-border'
              }`}
            >
              {confirmed ? (
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
              ) : (
                <Clock className="w-3 h-3" aria-hidden="true" />
              )}
              <span>{confirmed ? 'Stock Confirmed' : 'Awaiting Confirmation'}</span>
            </span>

            <span
              className={`px-2 py-0.5 rounded-full border font-label text-[11px] ${freshness.badgeClass}`}
            >
              {freshness.label} • {freshness.relativeText}
            </span>
          </div>

          <h3 className="font-title text-title-card text-on-surface mt-1 truncate">
            {match.business_name}
          </h3>
          <p className="font-body text-body-sm text-slate-ink truncate">
            {match.part_name}
            {match.part_number ? ` (${match.part_number})` : ''}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2 pt-2 border-t border-outline-subtle text-body-sm">
        <div>
          <span className="font-label text-[11px] text-muted-ink block">Stock</span>
          <span
            className={`font-title text-title-card-sm tabular-nums ${
              match.full_quantity_available ? 'text-green-ink' : 'text-crimson-urgent'
            }`}
          >
            {match.available_quantity} {match.full_quantity_available ? 'Full' : 'Part.'}
          </span>
        </div>
        <div>
          <span className="font-label text-[11px] text-muted-ink block">ETA</span>
          <span className="font-title text-title-card-sm text-on-surface tabular-nums">
            ~{match.estimated_eta_mins}m
          </span>
        </div>
        <div>
          <span className="font-label text-[11px] text-muted-ink block">Distance</span>
          <span className="font-title text-title-card-sm text-on-surface tabular-nums">
            {match.distance_km} km
          </span>
        </div>
        <div className="text-right">
          <span className="font-label text-[11px] text-muted-ink block">Unit</span>
          <span className="font-title text-title-card-sm text-on-surface tabular-nums">
            ₹{Number(match.price).toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-subtle text-[12px]">
        <div className="flex items-center gap-3 text-slate-ink">
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-live-green" aria-hidden="true" />
            <span>{zoneLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
            <span>{match.rating.toFixed(1)}</span>
          </span>
          <span>{CONDITION_LABELS[match.condition]}</span>
        </div>

        <div className="flex items-center gap-2">
          {showFallbackPhone && (
            <a
              href={`tel:${match.phone}`}
              className="h-8 px-3 rounded-full bg-blush-surface border border-blush-border text-crimson-urgent font-label text-[11px] inline-flex items-center gap-1"
            >
              <Phone className="w-3 h-3" aria-hidden="true" />
              <span>{match.phone}</span>
            </a>
          )}
          <Link
            href={`/suppliers/profile?id=${encodeURIComponent(match.dealer_id)}`}
            className="h-8 px-3 rounded-full bg-surface border border-outline-subtle hover:bg-secondary font-label text-[11px] inline-flex items-center gap-1"
          >
            <Store className="w-3 h-3" aria-hidden="true" />
            <span>Storefront</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
