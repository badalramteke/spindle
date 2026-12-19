'use client';

import {
  Check,
  KeyRound,
  PackageCheck,
  Scale,
  Star,
  Truck,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { LifecycleStageId, LifecycleTrackerSnapshot } from '@/lib/workflow/stageTracker';

const STAGE_ICONS: Readonly<Record<LifecycleStageId, LucideIcon>> = {
  raise: Zap,
  quote: PackageCheck,
  reserve: Scale,
  porter: Truck,
  otp: KeyRound,
  rated: Star,
};

interface LiveStageTrackerProps {
  snapshot: LifecycleTrackerSnapshot;
  actionSlot?: ReactNode;
  compact?: boolean;
}

/**
 * Live 6-stage visual progress bar (Raise -> Quote -> Reserve -> Porter -> OTP -> Rated)
 * backed by a semantic native <progress> element + crisp Next Step action slot.
 */
export function LiveStageTracker({
  snapshot,
  actionSlot,
  compact = false,
}: LiveStageTrackerProps) {
  return (
    <section
      aria-label="Order workflow progress"
      className={`rounded-bento bg-surface-white border border-outline-subtle shadow-sm flex flex-col print:hidden ${
        compact ? 'p-4 gap-3' : 'p-4 sm:p-5 gap-4'
      }`}
    >
      {/* Semantic progress bar */}
      <div className="flex flex-col gap-2">
        <progress
          className="spindle-progress"
          value={snapshot.percent}
          max={100}
          aria-label={`Workflow ${snapshot.percent}% complete`}
        />

        <ol className="grid grid-cols-3 sm:grid-cols-6 gap-2" aria-label="Workflow stages">
          {snapshot.stages.map((stage, idx) => {
            const Icon = stage.state === 'done' ? Check : STAGE_ICONS[stage.id];
            const isActive = stage.state === 'active';
            const isDone = stage.state === 'done';

            return (
              <li
                key={stage.id}
                aria-current={isActive ? 'step' : undefined}
                className={`rounded-xl border px-2 py-2 flex items-center gap-2 transition-colors ${
                  isDone
                    ? 'bg-mint-surface/70 border-live-green/35 text-green-ink'
                    : isActive
                      ? 'bg-primary text-on-primary border-primary shadow-sm'
                      : 'bg-surface-warm/70 border-outline-subtle text-muted-ink'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 ${
                    isDone
                      ? 'bg-live-green text-white'
                      : isActive
                        ? 'bg-coral-vermilion text-primary'
                        : 'bg-surface-white border border-outline-subtle text-muted-ink'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <span className="min-w-0 leading-tight">
                  <span className="block font-label text-[10px] opacity-80 tabular-nums">
                    {idx + 1}/6
                  </span>
                  <span className="block font-label text-[11px] font-semibold truncate">
                    {stage.shortLabel}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Clear Next Step Banner */}
      <div className="rounded-2xl bg-surface-warm border border-outline-subtle px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="font-label text-[10px] uppercase tracking-wider text-coral-vermilion block">
            {snapshot.percent === 100 ? 'Complete' : 'Next Step'}
          </span>
          <p className="font-title text-title-card-sm text-on-surface mt-0.5">
            {snapshot.nextTitle}
          </p>
          <p className="font-body text-[12px] text-slate-ink">{snapshot.nextSubtitle}</p>
        </div>

        {actionSlot && <div className="flex flex-wrap items-center gap-2 shrink-0">{actionSlot}</div>}
      </div>
    </section>
  );
}
