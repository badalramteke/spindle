import { Cog, Cpu } from 'lucide-react';
import type { SeedPartPreview } from '@/data/phase0PreviewData';

interface PartPreviewCardProps {
  part: SeedPartPreview;
}

export function PartPreviewCard({ part }: PartPreviewCardProps) {
  return (
    <article className="rounded-bento bg-surface-white border border-outline-subtle p-4 flex flex-col justify-between gap-3 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-9 h-9 rounded-lg bg-sand-surface border border-outline-subtle flex items-center justify-center shrink-0">
            {part.category === 'Sensors' ? (
              <Cpu className="w-4 h-4 text-on-surface" aria-hidden="true" />
            ) : (
              <Cog className="w-4 h-4 text-on-surface" aria-hidden="true" />
            )}
          </span>
          <div>
            <span className="font-label text-label-micro text-slate-ink">
              {part.brand} • {part.category}
            </span>
            <h3 className="font-title text-title-card text-on-surface">{part.partNumber}</h3>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-mint-surface text-green-ink font-label text-label-micro shrink-0">
          {part.freshness}
        </span>
      </div>

      <div className="flex flex-col gap-1">
        <p className="font-title text-title-card-sm text-on-surface">{part.name}</p>
        <p className="font-body text-body-sm text-slate-ink">Equiv: {part.compatibleCodes}</p>
      </div>

      <div className="pt-2 border-t border-outline-subtle flex items-center justify-between gap-2 font-body text-body-sm">
        <span className="text-slate-ink">
          {part.supplierType} • {part.zoneLabel}
        </span>
        <span className="font-title text-title-card-sm text-on-surface tabular-nums">
          ₹{part.priceInr.toLocaleString('en-IN')} • {part.weightKg} kg
        </span>
      </div>
    </article>
  );
}
