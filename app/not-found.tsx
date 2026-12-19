import Link from 'next/link';
import { AppShell } from '@/components/layout/AppShell';

export default function NotFoundPage() {
  return (
    <AppShell>
      <div className="max-w-lg mx-auto rounded-bento bg-surface-white border border-outline-subtle p-6 sm:p-8 flex flex-col items-start gap-3 shadow-sm">
        <span className="font-label text-label-micro text-crimson-urgent bg-blush-surface px-3 py-1 rounded-full">
          404 • Route Not Found
        </span>
        <h1 className="font-headline text-headline-home text-on-surface">
          This Spindle page does not exist yet
        </h1>
        <p className="font-body text-body-sm text-slate-ink">
          Return to the Hingna MIDC home page or sign in to your workspace.
        </p>
        <div className="flex items-center gap-2 pt-1">
          <Link
            href="/"
            className="h-9 px-4 rounded-full bg-primary text-on-primary font-label text-label-micro inline-flex items-center"
          >
            Back Home
          </Link>
          <Link
            href="/login"
            className="h-9 px-4 rounded-full bg-secondary text-on-secondary font-label text-label-micro inline-flex items-center"
          >
            Sign In
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
