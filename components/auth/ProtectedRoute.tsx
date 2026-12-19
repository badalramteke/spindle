'use client';

import { Lock, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { getRoleHomeRoute, ROLE_LABELS } from '@/lib/auth/roleRoutes';
import { useAuthSession, type AuthSessionState } from '@/lib/auth/useAuthSession';
import type { UserRole } from '@/lib/constants';

interface ProtectedRouteProps {
  allowedRoles: readonly UserRole[];
  children: (auth: AuthSessionState) => ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const router = useRouter();
  const auth = useAuthSession();

  useEffect(() => {
    if (!auth.loading && auth.configured && !auth.session) {
      router.replace('/login');
    }
  }, [auth.loading, auth.configured, auth.session, router]);

  if (auth.loading) {
    return (
      <div className="rounded-bento bg-surface-white border border-outline-subtle p-8 text-center text-body-sm text-slate-ink">
        Verifying your Spindle session and role permissions...
      </div>
    );
  }

  if (!auth.configured) {
    return (
      <div className="rounded-bento bg-amber-soft border border-amber-border p-6 flex flex-col gap-2">
        <p className="font-title text-title-card text-on-surface">
          Supabase is not configured yet
        </p>
        <p className="font-body text-body-sm text-slate-ink">
          Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
          <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in{' '}
          <code className="font-mono">.env.local</code> to use protected routes.
        </p>
      </div>
    );
  }

  if (auth.session && !auth.profile) {
    return (
      <div className="rounded-bento bg-blush-surface border border-blush-border p-6 flex flex-col items-start gap-3">
        <span className="inline-flex items-center gap-1.5 text-crimson-urgent font-label text-label-micro">
          <ShieldAlert className="w-4 h-4" aria-hidden="true" />
          <span>Profile Could Not Be Loaded</span>
        </span>
        <p className="font-body text-body-sm text-on-surface-slate">
          {auth.error ||
            'Signed in, but your public.users record could not be read. Check database migrations and table grants.'}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void auth.refresh()}
            className="h-9 px-4 rounded-full bg-primary text-on-primary font-label text-label-micro"
          >
            Retry
          </button>
          <button
            type="button"
            onClick={() => void auth.signOut()}
            className="h-9 px-4 rounded-full bg-surface-white border border-outline-subtle text-on-surface font-label text-label-micro"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (!auth.session || !auth.profile) {
    return (
      <div className="rounded-bento bg-surface-white border border-outline-subtle p-6 flex flex-col items-start gap-3">
        <span className="inline-flex items-center gap-1.5 text-crimson-urgent font-label text-label-micro">
          <Lock className="w-4 h-4" aria-hidden="true" />
          <span>Authentication Required</span>
        </span>
        <p className="font-body text-body-sm text-slate-ink">
          Redirecting to sign in...
        </p>
        <Link
          href="/login"
          className="h-9 px-4 rounded-full bg-primary text-on-primary font-label text-label-micro inline-flex items-center"
        >
          Go to Login
        </Link>
      </div>
    );
  }

  if (!allowedRoles.includes(auth.profile.role)) {
    const homeRoute = getRoleHomeRoute(auth.profile.role);
    return (
      <div className="rounded-bento bg-blush-surface border border-blush-border p-6 flex flex-col items-start gap-3">
        <span className="inline-flex items-center gap-1.5 text-crimson-urgent font-label text-label-micro">
          <ShieldAlert className="w-4 h-4" aria-hidden="true" />
          <span>Access Restricted (Role Guard)</span>
        </span>
        <h1 className="font-headline text-headline-home text-on-surface">
          You do not have permission to view this workspace
        </h1>
        <p className="font-body text-body-sm text-slate-ink">
          Signed in as <strong>{ROLE_LABELS[auth.profile.role]}</strong>.
        </p>
        <Link
          href={homeRoute}
          className="h-9 px-4 rounded-full bg-primary text-on-primary font-label text-label-micro inline-flex items-center"
        >
          Go to Your Workspace
        </Link>
      </div>
    );
  }

  return <>{children(auth)}</>;
}
