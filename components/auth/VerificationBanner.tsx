import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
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
      <div className="rounded-bento bg-mint-surface border border-live-green/30 p-4 flex items-start gap-3">
        <CheckCircle2 className="w-5 h-5 text-live-green shrink-0 mt-0.5" aria-hidden="true" />
        <div className="flex flex-col gap-0.5">
          <p className="font-title text-title-card-sm text-green-ink">
            Verified {entityLabel} Account
          </p>
          <p className="font-body text-body-sm text-slate-ink">
            Your Hingna MIDC profile is verified by the cluster admin.
          </p>
        </div>
      </div>
    );
  }

  if (status === 'rejected') {
    return (
      <div className="rounded-bento bg-blush-surface border border-blush-border p-4 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-crimson-urgent shrink-0 mt-0.5" aria-hidden="true" />
        <div className="flex flex-col gap-1">
          <p className="font-title text-title-card-sm text-crimson-urgent">
            {entityLabel} Verification Rejected
          </p>
          <p className="font-body text-body-sm text-on-surface-slate">
            {rejectionReason || 'Please contact the Hingna MIDC platform admin for review.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-bento bg-amber-soft border border-amber-border p-4 flex items-start gap-3">
      <Clock className="w-5 h-5 text-on-surface shrink-0 mt-0.5" aria-hidden="true" />
      <div className="flex flex-col gap-1">
        <p className="font-title text-title-card-sm text-on-surface">
          Verification Pending Admin Review
        </p>
        <p className="font-body text-body-sm text-slate-ink">
          {entityLabel === 'Supplier'
            ? 'Once verified, your stock appears in nearby factory searches.'
            : 'Your factory account is queued for verification review.'}
        </p>
      </div>
    </div>
  );
}
