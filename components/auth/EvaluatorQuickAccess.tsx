'use client';

import {
  Building2,
  Clock,
  FlaskConical,
  ShieldCheck,
  Store,
  Wrench,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  DEMO_ACCOUNTS,
  signInAsDemoEmail,
  type DemoAccountDef,
} from '@/lib/auth/demoAccounts';
import { getRoleHomeRoute } from '@/lib/auth/roleRoutes';
import { useAuthSession } from '@/lib/auth/useAuthSession';

function getRoleIcon(account: DemoAccountDef) {
  if (account.id === 'factory') return Building2;
  if (account.id === 'workshop') return Wrench;
  if (account.id === 'admin') return ShieldCheck;
  if (account.id === 'pending_dealer') return Clock;
  return Store;
}

export function EvaluatorQuickAccess() {
  const router = useRouter();
  const auth = useAuthSession();
  const [signingInId, setSigningInId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleQuickSignIn = async (account: DemoAccountDef) => {
    setErrorMsg(null);
    setSigningInId(account.id);
    try {
      const { role } = await signInAsDemoEmail(account.email);
      await auth.refresh();
      router.replace(getRoleHomeRoute(role));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in with demo account.');
    } finally {
      setSigningInId(null);
    }
  };

  return (
    <section
      id="demo"
      aria-label="Quick Demo Sign In"
      className="w-full max-w-md rounded-bento bg-surface-warm border border-outline-subtle p-4 flex flex-col gap-3 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-label text-label-micro text-on-surface">
          <FlaskConical className="w-3.5 h-3.5 text-coral-vermilion" aria-hidden="true" />
          <span>1-Click Demo Launch</span>
        </span>
        <span className="font-label text-[11px] text-muted-ink">Pick any role</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {DEMO_ACCOUNTS.map((account, idx) => {
          const Icon = getRoleIcon(account);
          const busy = signingInId === account.id;
          const isLastOdd = DEMO_ACCOUNTS.length % 2 === 1 && idx === DEMO_ACCOUNTS.length - 1;
          return (
            <button
              key={account.id}
              type="button"
              disabled={signingInId !== null}
              onClick={() => void handleQuickSignIn(account)}
              className={`btn-press rounded-xl bg-surface-white border border-outline-subtle hover:border-primary hover:bg-secondary/40 disabled:opacity-60 p-3 text-left flex items-start gap-2.5 ${
                isLastOdd ? 'sm:col-span-2' : ''
              }`}
            >
              <span
                className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 border ${
                  account.isVerified
                    ? 'bg-mint-surface border-live-green/25 text-live-green'
                    : 'bg-amber-soft border-amber-border text-on-surface'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="font-title text-title-card-sm text-on-surface block truncate">
                  {busy ? 'Launching...' : account.label}
                </span>
                <span className="font-body text-[11px] text-slate-ink block truncate mt-0.5">
                  {account.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <p
          role="alert"
          className="rounded-lg bg-blush-surface border border-blush-border px-3 py-2 text-[12px] text-crimson-urgent"
        >
          {errorMsg}
        </p>
      )}
    </section>
  );
}
