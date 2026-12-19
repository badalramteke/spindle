'use client';

import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { DemoSwitchButton } from '@/components/auth/DemoRoleSwitcher';
import type { VerificationStatus } from '@/lib/constants';

interface VerificationBannerProps {
  entityLabel: 'Factory' | 'Supplier';
  status: VerificationStatus;
  rejectionReason?: string | null;
}

export function VerificationBanner({
  entityLabel,
  status,
  rejectionReason,
}: VerificationBannerProps) {
  if (status === 'verified') {
    return (
      <div className="rounded-bento bg-mint-surface border border-live-green/30 p-4 flex items-center gap-3">
        <CheckCircle2 className="w-5 h-5 text-live-green shrink-0" aria-hidden="true" />
        <div className="flex flex-col">
          <p className="font-title text-title-card-sm text-green-ink">
            Verified {entityLabel}
          </p>
          <p className="font-body text-body-sm text-slate-ink">
            Visible in Hingna MIDC matches.
          </p>
        </div>
      </div>
    );
  }

  if (status === 'rejected') {
    return (
      <div className="rounded-bento bg-blush-surface border border-blush-border p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-crimson-urgent shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex flex-col gap-0.5">
            <p className="font-title text-title-card-sm text-crimson-urgent">
              {entityLabel} Verification Rejected
            </p>
            <p className="font-body text-body-sm text-on-surface-slate">
              {rejectionReason || 'Contact the Hingna MIDC admin for review.'}
            </p>
          </div>
        </div>
        <DemoSwitchButton
          targetAccountId="admin"
          redirectTo="/admin"
          label="Open Admin Queue"
          tone="outline"
        />
      </div>
    );
  }

  return (
    <div className="rounded-bento bg-amber-soft border border-amber-border p-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <Clock className="w-5 h-5 text-on-surface shrink-0 mt-0.5" aria-hidden="true" />
        <div className="flex flex-col gap-0.5">
          <p className="font-title text-title-card-sm text-on-surface">
            Pending Admin Verification
          </p>
          <p className="font-body text-body-sm text-slate-ink">
            {entityLabel === 'Supplier'
              ? 'Stock stays hidden from nearby search until approved (Rule 1).'
              : 'Waiting for cluster admin approval.'}
          </p>
        </div>
      </div>
      <DemoSwitchButton
        targetAccountId="admin"
        redirectTo="/admin"
        label="Switch to Admin & Approve"
        tone="primary"
      />
    </div>
  );
}
