import { MapPin } from 'lucide-react';
import { HINGNA_ZONES } from '@/lib/constants';

export function ZonesGrid() {
  return (
    <section id="zones" aria-labelledby="zones-heading" className="flex flex-col gap-3">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 id="zones-heading" className="font-headline text-headline-home text-on-surface">
            Hingna MIDC Cluster Zones (Nagpur)
          </h2>
          <p className="font-body text-body-sm text-slate-ink">
            Free-tier-safe zone presets with pre-mapped coordinates from{' '}
            <code className="font-mono">lib/constants</code> (no paid Google Maps API).
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-mint-surface border border-live-green/25 font-label text-label-micro text-green-ink self-start">
          <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
          <span>5 Seeded MIDC Zones</span>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {HINGNA_ZONES.map((zone) => (
          <article
            key={zone.id}
            className="rounded-bento bg-surface-white border border-outline-subtle p-4 flex flex-col justify-between gap-3 shadow-sm"
          >
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-micro text-green-ink bg-mint-surface px-2.5 py-0.5 rounded-full">
                  {zone.shortLabel}
                </span>
                <span className="w-2 h-2 rounded-full bg-live-green" aria-hidden="true" />
              </div>
              <h3 className="font-title text-title-card-sm text-on-surface mt-1">{zone.label}</h3>
              <p className="font-body text-body-sm text-slate-ink">{zone.clusterFocus}</p>
            </div>
            <p className="font-mono text-[11px] text-muted-ink tabular-nums pt-2 border-t border-outline-subtle">
              {zone.lat.toFixed(4)}° N, {zone.lng.toFixed(4)}° E
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
