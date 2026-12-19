'use client';

import { Building2, CheckCircle2, FileText, Store, XCircle } from 'lucide-react';
import { useState } from 'react';
import { VerifiedShieldIllustration } from '@/components/ui/IndustrialIllustrations';
import {
  reviewAdminVerification,
  type AdminDealerVerificationItem,
  type AdminFactoryVerificationItem,
} from '@/lib/api/admin';
import { getVerificationDocSignedUrl } from '@/lib/api/onboarding';
import { HINGNA_ZONE_MAP, type VerificationStatus } from '@/lib/constants';

interface VerificationQueueTabProps {
  statusFilter: VerificationStatus | 'all';
  onStatusFilterChange: (next: VerificationStatus | 'all') => void;
  factories: AdminFactoryVerificationItem[];
  dealers: AdminDealerVerificationItem[];
  onReviewed: () => Promise<void>;
}

const FILTER_OPTIONS: ReadonlyArray<{ id: VerificationStatus | 'all'; label: string }> = [
  { id: 'pending', label: 'Pending' },
  { id: 'verified', label: 'Verified' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'all', label: 'All' },
];

export function VerificationQueueTab({
  statusFilter,
  onStatusFilterChange,
  factories,
  dealers,
  onReviewed,
}: VerificationQueueTabProps) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<{
    type: 'factory' | 'dealer';
    id: string;
    name: string;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleOpenDoc = async (path: string) => {
    setError(null);
    const url = await getVerificationDocSignedUrl(path);
    if (!url) {
      setError('Could not generate a signed link for this verification document.');
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleApprove = async (type: 'factory' | 'dealer', id: string) => {
    const key = `${type}-${id}`;
    setBusyKey(key);
    setError(null);
    try {
      await reviewAdminVerification(type, id, 'verified');
      await onReviewed();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approval failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    if (rejectReason.trim().length < 3) {
      setError('Please enter a brief rejection reason for the applicant.');
      return;
    }
    const key = `${rejectTarget.type}-${rejectTarget.id}`;
    setBusyKey(key);
    setError(null);
    try {
      await reviewAdminVerification(
        rejectTarget.type,
        rejectTarget.id,
        'rejected',
        rejectReason.trim()
      );
      setRejectTarget(null);
      setRejectReason('');
      await onReviewed();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rejection failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const entries = [
    ...dealers.map((d) => ({
      type: 'dealer' as const,
      id: d.id,
      name: d.business_name,
      subType: d.supplier_type,
      zone: d.zone,
      address: d.address,
      phone: d.phone,
      gst: d.gst_number,
      status: d.verification_status,
      docUrl: d.verification_doc_url,
      rejectionReason: d.rejection_reason,
      ownerEmail: d.users?.email ?? null,
    })),
    ...factories.map((f) => ({
      type: 'factory' as const,
      id: f.id,
      name: f.name,
      subType: 'factory',
      zone: f.zone,
      address: f.address,
      phone: f.phone,
      gst: f.gst_number,
      status: f.verification_status,
      docUrl: f.verification_doc_url,
      rejectionReason: f.rejection_reason,
      ownerEmail: f.users?.email ?? null,
    })),
  ];

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={statusFilter === opt.id}
              onClick={() => onStatusFilterChange(opt.id)}
              className={`h-9 px-3.5 rounded-full font-label text-label-micro ${
                statusFilter === opt.id
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-white border border-outline-subtle text-slate-ink hover:bg-secondary'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <span className="font-label text-label-micro text-muted-ink tabular-nums">
          {entries.length} registration(s)
        </span>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-blush-surface border border-blush-border px-4 py-2.5 text-body-sm text-crimson-urgent"
        >
          {error}
        </p>
      )}

      {rejectTarget && (
        <div className="rounded-bento bg-blush-surface border border-blush-border p-4 flex flex-col gap-3">
          <p className="font-title text-title-card-sm text-crimson-urgent">
            Reject {rejectTarget.name}
          </p>
          <input
            type="text"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason shown to applicant (e.g., blurred GST certificate)"
            className="h-10 px-3 rounded-xl border border-blush-border bg-surface-white text-body-sm"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() => void handleConfirmReject()}
              className="h-9 px-4 rounded-full bg-crimson-urgent text-on-primary font-label text-label-micro"
            >
              Confirm Reject
            </button>
            <button
              type="button"
              onClick={() => {
                setRejectTarget(null);
                setRejectReason('');
              }}
              className="h-9 px-4 rounded-full bg-surface-white border border-outline-subtle font-label text-label-micro"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="rounded-bento bg-surface-white border border-outline-subtle p-8 text-center flex flex-col items-center gap-2">
          <VerifiedShieldIllustration className="w-24 h-24" />
          <p className="font-title text-title-card-sm text-on-surface">All clear</p>
          <p className="font-body text-body-sm text-slate-ink">
            No {statusFilter === 'all' ? '' : statusFilter} registrations right now.
          </p>
        </div>
      ) : (
        <div className="stagger-grid grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {entries.map((item) => {
            const key = `${item.type}-${item.id}`;
            const zoneLabel = item.zone ? HINGNA_ZONE_MAP[item.zone]?.label : 'Hingna MIDC';
            const EntityIcon = item.type === 'dealer' ? Store : Building2;

            return (
              <article
                key={key}
                className="rounded-bento bg-surface-white border border-outline-subtle p-4 shadow-sm flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-warm border border-outline-subtle font-label text-[11px] uppercase">
                        <EntityIcon className="w-3 h-3" aria-hidden="true" />
                        <span>{item.subType.replace('_', ' ')}</span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full border font-label text-[11px] ${
                          item.status === 'verified'
                            ? 'bg-mint-surface text-green-ink border-live-green/35'
                            : item.status === 'rejected'
                              ? 'bg-blush-surface text-crimson-urgent border-blush-border'
                              : 'bg-amber-soft text-on-surface border-amber-border'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <h3 className="font-title text-title-card text-on-surface mt-1 truncate">
                      {item.name}
                    </h3>
                    <p className="font-body text-[12px] text-slate-ink">
                      {zoneLabel} • {item.address}
                    </p>
                    <p className="font-mono text-[11px] text-muted-ink mt-1">
                      GST/Udyam: {item.gst || 'Not provided'} • {item.phone}
                    </p>
                    {item.ownerEmail && (
                      <p className="font-body text-[11px] text-muted-ink">{item.ownerEmail}</p>
                    )}
                    {item.rejectionReason && (
                      <p className="font-body text-[12px] text-crimson-urgent mt-1">
                        Reason: {item.rejectionReason}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-outline-subtle">
                  {item.docUrl && (
                    <button
                      type="button"
                      onClick={() => void handleOpenDoc(item.docUrl!)}
                      className="h-8 px-3 rounded-full bg-surface-warm border border-outline-subtle hover:bg-secondary font-label text-[11px] inline-flex items-center gap-1"
                    >
                      <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>View Doc</span>
                    </button>
                  )}

                  {item.status !== 'verified' && (
                    <button
                      type="button"
                      disabled={busyKey === key}
                      onClick={() => void handleApprove(item.type, item.id)}
                      className="h-8 px-3.5 rounded-full bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60 font-label text-[11px] inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{busyKey === key ? 'Saving...' : 'Approve'}</span>
                    </button>
                  )}

                  {item.status !== 'rejected' && (
                    <button
                      type="button"
                      disabled={busyKey === key}
                      onClick={() => {
                        setRejectTarget({ type: item.type, id: item.id, name: item.name });
                        setRejectReason('');
                      }}
                      className="h-8 px-3.5 rounded-full bg-blush-surface border border-blush-border text-crimson-urgent font-label text-[11px] inline-flex items-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reject</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
