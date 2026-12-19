'use client';

import { Flag } from 'lucide-react';
import { useState } from 'react';
import { flagOrderDispute } from '@/lib/api/admin';

interface DisputeOrderButtonProps {
  orderId: string;
  onFlagged: () => Promise<void>;
}

export function DisputeOrderButton({ orderId, onFlagged }: DisputeOrderButtonProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setBusy(true);
    setError(null);
    try {
      await flagOrderDispute(orderId, reason.trim() || 'Issue reported during handover');
      setOpen(false);
      setReason('');
      await onFlagged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to flag dispute.');
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="h-9 px-4 rounded-full bg-blush-surface border border-blush-border text-crimson-urgent hover:opacity-90 font-label text-label-micro inline-flex items-center gap-1.5 self-start print:hidden"
      >
        <Flag className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Report Issue / Dispute Order</span>
      </button>
    );
  }

  return (
    <div className="rounded-bento bg-blush-surface border border-blush-border p-4 flex flex-col gap-3 print:hidden">
      <p className="font-title text-title-card-sm text-crimson-urgent">
        Flag Order Dispute for Admin Review
      </p>
      <input
        type="text"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Describe issue (e.g., wrong bore size, damaged seal, rider delay)"
        className="h-10 px-3 rounded-xl border border-blush-border bg-surface-white text-body-sm"
      />
      {error && <p className="text-body-sm text-crimson-urgent">{error}</p>}
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSubmit()}
          className="h-9 px-4 rounded-full bg-crimson-urgent text-on-primary font-label text-label-micro"
        >
          {busy ? 'Flagging...' : 'Submit Dispute'}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="h-9 px-4 rounded-full bg-surface-white border border-outline-subtle font-label text-label-micro"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
