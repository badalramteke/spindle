'use client';

import {
  ArrowRight,
  Building2,
  ChevronDown,
  Clock,
  FlaskConical,
  ShieldCheck,
  Store,
  Wrench,
  X,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  DEMO_ACCOUNTS,
  getDemoAccountById,
  isDemoAccountEmail,
  rememberReturnDemoFactory,
  signInAsDemoEmail,
  type DemoAccountDef,
  type DemoAccountId,
} from '@/lib/auth/demoAccounts';
import { getRoleHomeRoute } from '@/lib/auth/roleRoutes';
import { useAuthSession } from '@/lib/auth/useAuthSession';

function getAccountIcon(account: DemoAccountDef) {
  if (account.id === 'factory') return Building2;
  if (account.id === 'workshop') return Wrench;
  if (account.id === 'admin') return ShieldCheck;
  if (account.id === 'pending_dealer') return Clock;
  return Store;
}

/**
 * Compact floating Demo Role Switcher shown ONLY when signed into a seeded demo account.
 * Real user accounts never see this control.
 */
export function DemoRoleSwitcher() {
  const router = useRouter();
  const auth = useAuthSession();
  const [open, setOpen] = useState(false);
  const [switchingEmail, setSwitchingEmail] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (auth.loading || !auth.profile || !isDemoAccountEmail(auth.profile.email)) {
    return null;
  }

  const currentEmail = auth.profile.email.toLowerCase();
  const activeAccount = DEMO_ACCOUNTS.find((acc) => acc.email.toLowerCase() === currentEmail);

  const handleSwitch = async (account: DemoAccountDef) => {
    if (account.email.toLowerCase() === currentEmail) {
      setOpen(false);
      return;
    }
    setErrorMsg(null);
    setSwitchingEmail(account.email);
    try {
      const { role } = await signInAsDemoEmail(account.email);
      await auth.refresh();
      setOpen(false);
      router.replace(getRoleHomeRoute(role));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to switch demo account.');
    } finally {
      setSwitchingEmail(null);
    }
  };

  return (
    <div
      ref={containerRef}
      className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2 print:hidden"
    >
      {open && (
        <div
          role="dialog"
          aria-label="Switch Demo Account"
          className="popover-panel w-72 sm:w-80 rounded-hero bg-surface-white border border-outline-subtle shadow-2xl p-3 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between px-1">
            <span className="inline-flex items-center gap-1.5 font-label text-label-micro text-on-surface">
              <FlaskConical className="w-3.5 h-3.5 text-coral-vermilion" aria-hidden="true" />
              <span>Switch Demo Role</span>
            </span>
            <button
              type="button"
              aria-label="Close demo switcher"
              onClick={() => setOpen(false)}
              className="w-7 h-7 rounded-full hover:bg-surface inline-flex items-center justify-center text-muted-ink"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            {DEMO_ACCOUNTS.map((account) => {
              const Icon = getAccountIcon(account);
              const isCurrent = account.email.toLowerCase() === currentEmail;
              const isBusy = switchingEmail === account.email;

              return (
                <button
                  key={account.id}
                  type="button"
                  disabled={switchingEmail !== null}
                  onClick={() => void handleSwitch(account)}
                  className={`rounded-xl border px-3 py-2.5 text-left flex items-center gap-2.5 transition-all duration-press disabled:opacity-60 ${
                    isCurrent
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-surface-warm/70 hover:bg-secondary/60 border-outline-subtle text-on-surface'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 ${
                      isCurrent ? 'bg-white/15 text-coral-vermilion' : 'bg-surface-white border border-outline-subtle text-on-surface'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="flex-1 min-w-0 leading-tight">
                    <span className="block font-title text-[13px] truncate">
                      {isBusy ? 'Switching...' : account.label}
                    </span>
                    <span
                      className={`block font-body text-[11px] truncate ${
                        isCurrent ? 'text-secondary' : 'text-slate-ink'
                      }`}
                    >
                      {account.company}
                    </span>
                  </span>
                  {isCurrent && (
                    <span className="font-label text-[10px] px-2 py-0.5 rounded-full bg-live-green text-white shrink-0">
                      Active
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="rounded-lg bg-blush-surface border border-blush-border px-2.5 py-2 text-[11px] text-crimson-urgent"
            >
              {errorMsg}
            </p>
          )}
        </div>
      )}

      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="btn-press h-10 px-4 rounded-full bg-primary text-on-primary hover:bg-primary-hover shadow-xl border border-white/15 font-label text-label-micro inline-flex items-center gap-2"
      >
        <FlaskConical className="w-3.5 h-3.5 text-coral-vermilion" aria-hidden="true" />
        <span>Demo: {activeAccount?.shortLabel ?? 'Switch Role'}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}

interface DemoSwitchButtonProps {
  targetAccountId?: DemoAccountId;
  targetEmail?: string;
  redirectTo: string;
  label: string;
  rememberCurrentAsFactory?: boolean;
  tone?: 'primary' | 'coral' | 'outline';
  className?: string;
}

/**
 * Contextual 1-click evaluator action button (e.g. "Switch to Dealer & Confirm").
 * Hidden automatically for real (non-demo) user signups.
 */
export function DemoSwitchButton({
  targetAccountId,
  targetEmail,
  redirectTo,
  label,
  rememberCurrentAsFactory = false,
  tone = 'coral',
  className = '',
}: DemoSwitchButtonProps) {
  const router = useRouter();
  const auth = useAuthSession();
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (auth.loading || !auth.profile || !isDemoAccountEmail(auth.profile.email)) {
    return null;
  }

  const emailToUse =
    targetEmail ?? (targetAccountId ? getDemoAccountById(targetAccountId).email : '');
  if (!emailToUse) return null;

  const toneClass =
    tone === 'coral'
      ? 'bg-coral-vermilion text-primary hover:opacity-95 border border-coral-vermilion'
      : tone === 'outline'
        ? 'bg-surface-white text-on-surface hover:bg-secondary border border-outline-subtle'
        : 'bg-primary text-on-primary hover:bg-primary-hover border border-primary';

  const handleClick = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      if (rememberCurrentAsFactory) {
        rememberReturnDemoFactory(auth.profile?.email);
      }
      await signInAsDemoEmail(emailToUse);
      await auth.refresh();
      router.push(redirectTo);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to switch demo account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`flex flex-col items-start gap-1 print:hidden ${className}`}>
      <button
        type="button"
        disabled={busy}
        onClick={() => void handleClick()}
        className={`btn-press h-9 px-4 rounded-full font-label text-label-micro inline-flex items-center gap-1.5 disabled:opacity-60 shadow-sm whitespace-nowrap ${toneClass}`}
      >
        <FlaskConical className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{busy ? 'Switching...' : label}</span>
        <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      </button>
      {errorMsg && <span className="text-[11px] text-crimson-urgent">{errorMsg}</span>}
    </div>
  );
}
