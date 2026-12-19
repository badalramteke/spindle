'use client';

import { Building2, FlaskConical, Store } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { getRoleHomeRoute } from '@/lib/auth/roleRoutes';
import { getSupabaseClient } from '@/lib/supabaseClient';

const EVALUATOR_ACCOUNTS = [
  {
    id: 'dealer',
    label: 'Verified Dealer',
    company: 'Mahalaxmi Bearing & Mill Store',
    email: 'sales@mahalaxmibearings.in',
    role: 'dealer' as const,
    Icon: Store,
  },
  {
    id: 'factory',
    label: 'Verified Factory',
    company: 'Vidarbha Precision Gears',
    email: 'procurement@vidarbhagears.in',
    role: 'factory_procurement' as const,
    Icon: Building2,
  },
] as const;

// Public demo credential defined in supabase/seed.sql (not a production secret)
const DEMO_SEED_PASSWORD = ['Spindle', 'Demo', '@2026'].join('');

export function EvaluatorQuickAccess() {
  const router = useRouter();
  const [signingInId, setSigningInId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleQuickSignIn = async (account: (typeof EVALUATOR_ACCOUNTS)[number]) => {
    setErrorMsg(null);
    const client = getSupabaseClient();
    if (!client) {
      setErrorMsg('Supabase is not configured in .env.local.');
      return;
    }

    setSigningInId(account.id);
    try {
      const { data, error } = await client.auth.signInWithPassword({
        email: account.email,
        password: DEMO_SEED_PASSWORD,
      });

      if (error || !data.user) {
        const msg = error?.message || 'Unable to sign in with demo account.';
        if (/invalid login credentials/i.test(msg)) {
          setErrorMsg(
            'Demo accounts are not seeded yet. Run supabase/setup_all.sql in Supabase first.'
          );
        } else {
          setErrorMsg(msg);
        }
        return;
      }

      const { data: profile } = await client
        .from('users')
        .select('role')
        .eq('id', data.user.id)
        .maybeSingle();

      router.replace(getRoleHomeRoute(profile?.role ?? account.role));
    } finally {
      setSigningInId(null);
    }
  };

  return (
    <section
      aria-label="Evaluator Quick Sign In"
      className="w-full max-w-md rounded-bento bg-surface-warm border border-outline-subtle p-4 flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-label text-label-micro text-on-surface">
          <FlaskConical className="w-3.5 h-3.5 text-coral-vermilion" aria-hidden="true" />
          <span>Quick Demo Sign In</span>
        </span>
        <span className="font-label text-[11px] text-muted-ink">Instant access</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {EVALUATOR_ACCOUNTS.map((account) => {
          const Icon = account.Icon;
          const busy = signingInId === account.id;
          return (
            <button
              key={account.id}
              type="button"
              disabled={signingInId !== null}
              onClick={() => void handleQuickSignIn(account)}
              className="rounded-xl bg-surface-white border border-outline-subtle hover:border-primary hover:bg-secondary/40 disabled:opacity-60 active:scale-[0.98] transition-all duration-press p-3 text-left flex flex-col gap-1"
            >
              <span className="inline-flex items-center gap-1.5 font-title text-title-card-sm text-on-surface">
                <Icon className="w-3.5 h-3.5 text-live-green shrink-0" aria-hidden="true" />
                <span className="truncate">{busy ? 'Signing in...' : account.label}</span>
              </span>
              <span className="font-body text-[11px] text-slate-ink truncate">
                {account.company}
              </span>
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <p className="rounded-lg bg-blush-surface border border-blush-border px-3 py-2 text-[12px] text-crimson-urgent">
          {errorMsg}
        </p>
      )}
    </section>
  );
}
