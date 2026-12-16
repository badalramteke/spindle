'use client';

import { Database, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { checkSupabaseHealth, type SupabaseHealthResult } from '@/lib/supabaseClient';
import { getHealthVisualConfig } from './healthStatusConfig';

export function HealthCheckCard() {
  const [health, setHealth] = useState<SupabaseHealthResult | null>(null);
  const [isChecking, setIsChecking] = useState<boolean>(true);

  const runHealthCheck = useCallback(async () => {
    setIsChecking(true);
    const result = await checkSupabaseHealth();
    setHealth(result);
    setIsChecking(false);
  }, []);

  useEffect(() => {
    void runHealthCheck();
  }, [runHealthCheck]);

  const statusConfig = getHealthVisualConfig(health, isChecking);
  const StatusIcon = statusConfig.Icon;

  return (
    <section
      id="health-check"
      aria-labelledby="health-check-heading"
      className={`rounded-bento border p-5 sm:p-6 shadow-sm flex flex-col gap-4 ${statusConfig.cardStyle}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="w-11 h-11 rounded-lg bg-surface-white border border-outline-subtle flex items-center justify-center shrink-0">
            <Database className={`w-5 h-5 ${statusConfig.iconTone}`} aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="health-check-heading" className="font-headline text-headline-home text-on-surface">
                Supabase Connection & Schema Health
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border font-label text-label-micro ${statusConfig.badgeStyle}`}
              >
                <StatusIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{statusConfig.badgeLabel}</span>
              </span>
            </div>
            <p className="font-body text-body-sm text-slate-ink">
              Phase 0 Exit Check: verifies static client connectivity to{' '}
              <code className="font-mono">public.parts</code> and RLS-filtered{' '}
              <code className="font-mono">public.dealers</code>.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void runHealthCheck()}
          disabled={isChecking}
          className="h-10 px-4 rounded-full bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60 active:scale-[0.97] transition-transform duration-press font-label text-label-pill inline-flex items-center justify-center gap-2 shrink-0 self-start sm:self-center"
        >
          <RefreshCw className={`w-4 h-4 ${isChecking ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{isChecking ? 'Checking...' : 'Re-check Connection'}</span>
        </button>
      </div>

      <div className="rounded-lg bg-surface-white/90 border border-outline-subtle p-4 flex flex-col gap-3">
        <p className="font-body text-body-sm text-on-surface-slate">
          {health ? health.message : 'Running initial Supabase client health probe...'}
        </p>

        {health?.status === 'unconfigured' && (
          <div className="rounded-md bg-surface-warm border border-outline-subtle p-3 flex flex-col gap-1.5">
            <p className="font-title text-title-card-sm text-on-surface">
              Missing Frontend Environment Variables (<code className="font-mono">.env.local</code>)
            </p>
            <ul className="font-mono text-xs text-slate-ink list-disc list-inside space-y-0.5">
              <li>NEXT_PUBLIC_SUPABASE_URL</li>
              <li>NEXT_PUBLIC_SUPABASE_ANON_KEY</li>
            </ul>
            <p className="font-body text-body-sm text-slate-ink">
              Apply migrations in <code className="font-mono">supabase/migrations/</code> and seed{' '}
              <code className="font-mono">supabase/seed.sql</code>, then populate{' '}
              <code className="font-mono">.env.local</code>.
            </p>
          </div>
        )}

        {health?.status === 'healthy' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-md bg-mint-surface border border-live-green/25 p-3">
              <p className="font-label text-label-micro text-green-ink">Verified Suppliers</p>
              <p className="font-headline text-display-detail font-bold text-on-surface tabular-nums">
                {health.verifiedDealerCount ?? 0}
              </p>
            </div>
            <div className="rounded-md bg-sand-surface border border-outline-subtle p-3">
              <p className="font-label text-label-micro text-slate-ink">Catalog Parts</p>
              <p className="font-headline text-display-detail font-bold text-on-surface tabular-nums">
                {health.catalogPartCount ?? 0}
              </p>
            </div>
            <div className="rounded-md bg-surface-warm border border-outline-subtle p-3">
              <p className="font-label text-label-micro text-slate-ink">Query Latency</p>
              <p className="font-headline text-display-detail font-bold text-on-surface tabular-nums">
                {health.latencyMs ?? 0} ms
              </p>
            </div>
          </div>
        )}

        {health?.status === 'error' && (
          <div className="rounded-md bg-surface-warm border border-blush-border p-3 text-body-sm text-slate-ink">
            Verify that{' '}
            <code className="font-mono">supabase/migrations/20261216000001_initial_schema.sql</code>{' '}
            has been applied and RLS allows public <code className="font-mono">SELECT</code> on{' '}
            <code className="font-mono">parts</code> and verified{' '}
            <code className="font-mono">dealers</code>.
          </div>
        )}
      </div>
    </section>
  );
}
