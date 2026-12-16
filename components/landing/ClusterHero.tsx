import { CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import { FRESHNESS_THRESHOLDS_HOURS } from '@/lib/constants';

export function ClusterHero() {
  return (
    <section
      id="overview"
      aria-labelledby="hero-spindle-heading"
      className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
    >
      <div className="lg:col-span-7 rounded-hero bg-primary text-on-primary p-6 sm:p-8 flex flex-col justify-between gap-6 relative overflow-hidden shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center px-3 py-1.5 rounded-full bg-coral-vermilion text-primary -rotate-2 shadow-sm font-label text-label-sticker uppercase">
            MIDC • HINGNA LIVE
          </span>
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 font-label text-label-micro text-cream-display">
            <span className="w-2 h-2 rounded-full bg-live-green" aria-hidden="true" />
            <span>Phase 0 Architecture Showcase</span>
          </span>
        </div>

        <div className="flex flex-col gap-3 max-w-xl">
          <h1
            id="hero-spindle-heading"
            className="font-display text-display-brand text-cream-display tracking-tight"
          >
            Spindle
          </h1>
          <p className="font-body text-body-lg text-secondary text-pretty">
            Stop machine downtime in <strong className="text-on-primary">Hingna MIDC, Nagpur</strong>.
            Find, verify, reserve, and dispatch critical bearings, sensors, belts, valves, and
            motors from verified nearby dealers, repair workshops, and factory surplus stores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          <span className="h-9 px-3.5 rounded-full bg-white/10 border border-white/15 inline-flex items-center gap-1.5 font-label text-label-micro text-cream-display tabular-nums">
            <ShieldCheck className="w-3.5 h-3.5 text-live-green" aria-hidden="true" />
            <span>Verified Suppliers Only (Rule 1)</span>
          </span>
          <span className="h-9 px-3.5 rounded-full bg-white/10 border border-white/15 inline-flex items-center gap-1.5 font-label text-label-micro text-cream-display tabular-nums">
            <Clock className="w-3.5 h-3.5 text-coral-vermilion" aria-hidden="true" />
            <span>Availability → ETA → Price Ranking</span>
          </span>
        </div>
      </div>

      <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
        <div className="rounded-bento bg-blush-surface border border-blush-border p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-white border border-blush-border font-label text-label-micro text-on-surface uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-crimson-urgent" aria-hidden="true" />
              <span>LINE DOWN?</span>
            </span>
            <span className="font-label text-label-micro text-crimson-urgent tabular-nums">
              Critical SLA • 0–15 km
            </span>
          </div>
          <div>
            <h2 className="font-title text-title-card text-on-surface">
              Urgent Confirmation Loop
            </h2>
            <p className="font-body text-body-sm text-slate-ink mt-1">
              Suppliers actively confirm shelf quantity, unit INR price, and readiness before any
              urgent order is locked (<code className="font-mono">reserved_quantity</code>).
            </p>
          </div>
        </div>

        <div className="rounded-bento bg-sand-surface border border-outline-subtle p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-white border border-outline-subtle font-label text-label-micro text-on-surface">
              <CheckCircle2 className="w-3.5 h-3.5 text-live-green" aria-hidden="true" />
              <span>Freshness Thresholds</span>
            </span>
            <span className="font-label text-label-micro text-slate-ink tabular-nums">
              ≤ {FRESHNESS_THRESHOLDS_HOURS.freshMaxHours}h Fresh
            </span>
          </div>
          <p className="font-body text-body-sm text-slate-ink">
            Every inventory row displays <code className="font-mono">last_verified_at</code>: Fresh
            (≤48h), Check Needed (3–14d), and Stale (15d+).
          </p>
        </div>
      </div>
    </section>
  );
}
