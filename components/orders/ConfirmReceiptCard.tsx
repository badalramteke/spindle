'use client';

import { CheckCircle2, KeyRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { confirmOrderReceipt } from '@/lib/api/orders';

interface ConfirmReceiptCardProps {
  orderId: string;
  onConfirmed: () => Promise<void>;
}

export function ConfirmReceiptCard({ orderId, onConfirmed }: ConfirmReceiptCardProps) {
  const [otp, setOtp] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const cleaned = otp.replace(/\D/g, '').slice(0, 4);
    if (cleaned.length !== 4) {
      setError('Enter the 4-digit handover OTP printed on the Gate-Pass Slip.');
      return;
    }

    setSubmitting(true);
    try {
      await confirmOrderReceipt(orderId, { handover_otp: cleaned });
      setOtp('');
      await onConfirmed();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to confirm receipt.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-bento bg-mint-surface/55 border border-live-green/40 p-5 sm:p-6 flex flex-col gap-3 print:hidden">
      <div className="flex items-start gap-2.5">
        <KeyRound className="w-5 h-5 text-green-ink shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <h2 className="font-headline text-headline-home text-on-surface">
            Confirm Part Receipt at Factory Gate
          </h2>
          <p className="font-body text-body-sm text-slate-ink">
            Inspect the delivered part and enter the 4-digit handover OTP to finalize the order, deduct reserved supplier stock, and unlock supplier rating.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-3 pt-1">
        <input
          type="text"
          inputMode="numeric"
          maxLength={4}
          pattern="\d{4}"
          required
          aria-label="4-digit handover OTP"
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
          placeholder="4-digit OTP"
          className="h-11 w-40 px-4 rounded-xl border border-outline-subtle bg-surface-white font-headline text-center text-xl tracking-[0.35em] tabular-nums"
        />

        <button
          type="submit"
          disabled={submitting}
          className="h-11 px-5 rounded-full bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60 font-label text-label-pill inline-flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          <span>{submitting ? 'Verifying OTP...' : 'Confirm Receipt & Deduct Stock'}</span>
        </button>
      </form>

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-blush-surface border border-blush-border px-4 py-2.5 text-body-sm text-crimson-urgent"
        >
          {error}
        </p>
      )}
    </section>
  );
}
