import { CheckCircle2 } from 'lucide-react';
import { PHASE_0_READINESS } from '@/data/phase0PreviewData';
import { STORAGE_BUCKETS } from '@/lib/constants';

export function PhaseReadinessCard() {
  return (
    <div className="lg:col-span-5 rounded-bento bg-surface-warm border border-outline-subtle p-5 sm:p-6 flex flex-col justify-between gap-4">
      <div>
        <h2 className="font-headline text-headline-home text-on-surface">
          Phase 0 Foundation Status
        </h2>
        <p className="font-body text-body-sm text-slate-ink mt-1">
          Phases 1–7 workflows remain cleanly deferred per{' '}
          <code className="font-mono">BUILD_PHASES.md</code>.
        </p>
      </div>

      <ul className="flex flex-col gap-2.5">
        {PHASE_0_READINESS.map((item) => (
          <li
            key={item.title}
            className="rounded-lg bg-surface-white border border-outline-subtle p-3 flex items-start gap-2.5"
          >
            <CheckCircle2 className="w-4 h-4 text-live-green shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex flex-col gap-0.5">
              <span className="font-title text-title-card-sm text-on-surface">{item.title}</span>
              <span className="font-body text-body-sm text-slate-ink">{item.detail}</span>
            </div>
          </li>
        ))}
      </ul>

      <div className="rounded-lg bg-surface-white border border-outline-subtle p-3 flex flex-wrap items-center gap-2">
        <span className="font-label text-label-micro text-slate-ink">Storage Buckets:</span>
        {Object.values(STORAGE_BUCKETS).map((bucket) => (
          <code
            key={bucket}
            className="px-2 py-0.5 rounded-full bg-chip-bg font-mono text-[11px] text-on-surface"
          >
            {bucket}
          </code>
        ))}
      </div>
    </div>
  );
}
