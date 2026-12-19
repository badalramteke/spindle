'use client';

import { ArrowRight, CheckCircle2, Clock, Star } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { DemoSwitchButton } from '@/components/auth/DemoRoleSwitcher';
import { SlidingPillTabs } from '@/components/ui/MotionPrimitives';
import { PAYMENT_MODE_LABELS, reserveOrder } from '@/lib/api/orders';
import type { RequestRecord } from '@/lib/api/requests';
import type { DemoAccountId } from '@/lib/auth/demoAccounts';
import { PAYMENT_MODES, type PaymentMode } from '@/lib/constants';
import { CONDITION_LABELS, formatRelativeVerifiedTime } from '@/lib/inventory/freshness';
import {
  computeQuoteTotal,
  rankConfirmedQuotes,
  type ConfirmedQuoteRecord,
  type QuoteSortOption,
} from '@/lib/quotes/rankQuotes';

interface QuoteComparisonSectionProps {
  request: RequestRecord;
  quotes: ConfirmedQuoteRecord[];
  existingOrderId: string | null;
  suggestedSupplierId?: DemoAccountId;
  suggestedSupplierLabel?: string;
}

export function QuoteComparisonSection({
  request,
  quotes,
  existingOrderId,
  suggestedSupplierId = 'dealer',
  suggestedSupplierLabel = 'Dealer',
}: QuoteComparisonSectionProps) {
  const router = useRouter();
  const [sortMode, setSortMode] = useState<QuoteSortOption>('rule6');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('upi_on_delivery');
  const [reservingId, setReservingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const rankedQuotes = useMemo(
    () => rankConfirmedQuotes(quotes, request.requested_quantity, request.urgency, sortMode),
    [quotes, request.requested_quantity, request.urgency, sortMode]
  );

  const handleReserve = async (quoteId: string) => {
    setError(null);
    setReservingId(quoteId);
    try {
      const order = await reserveOrder({
        request_id: request.id,
        quote_id: quoteId,
        payment_mode: paymentMode,
      });
      router.replace(`/orders/detail?id=${encodeURIComponent(order.id)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reserve order.');
      setReservingId(null);
    }
  };

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-headline text-headline-home text-on-surface">
            Confirmed Supplier Quotes ({rankedQuotes.length})
          </h2>
          <p className="font-body text-body-sm text-slate-ink">
            Compare verified quotes confirmed in stock.
          </p>
        </div>

        {request.urgency === 'critical' ? (
          <span className="font-label text-[11px] text-crimson-urgent bg-blush-surface border border-blush-border px-3 py-1 rounded-full">
            Critical Order: Availability → ETA → Price
          </span>
        ) : (
          <SlidingPillTabs<QuoteSortOption>
            role="group"
            size="sm"
            ariaLabel="Sort quotes"
            value={sortMode}
            onChange={setSortMode}
            options={[
              { id: 'rule6', label: 'Fastest + Full' },
              { id: 'price', label: 'Lowest Price' },
              { id: 'rating', label: 'Top Rated' },
            ]}
          />
        )}
      </div>

      {existingOrderId && (
        <div className="rounded-bento bg-mint-surface border border-live-green/35 p-4 flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 font-title text-title-card-sm text-green-ink">
            <CheckCircle2 className="w-4 h-4 text-live-green" aria-hidden="true" />
            <span>Order Reserved &amp; Gate Pass Generated</span>
          </span>
          <Link
            href={`/orders/detail?id=${encodeURIComponent(existingOrderId)}`}
            className="h-9 px-4 rounded-full bg-primary text-on-primary font-label text-label-micro inline-flex items-center gap-1.5"
          >
            <span>Open Gate-Pass Slip</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}

      {!existingOrderId && rankedQuotes.length > 0 && (
        <div className="rounded-2xl bg-surface-warm border border-outline-subtle p-3 flex flex-wrap items-center gap-2">
          <span className="font-label text-label-micro text-on-surface mr-1">
            Offline Payment Terms:
          </span>
          {PAYMENT_MODES.map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={paymentMode === mode}
              onClick={() => setPaymentMode(mode)}
              className={`h-8 px-3 rounded-full font-label text-[11px] ${
                paymentMode === mode
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-white border border-outline-subtle text-slate-ink'
              }`}
            >
              {PAYMENT_MODE_LABELS[mode]}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-blush-surface border border-blush-border px-4 py-2.5 text-body-sm text-crimson-urgent"
        >
          {error}
        </p>
      )}

      {rankedQuotes.length === 0 ? (
        <div className="rounded-bento bg-surface-white border border-outline-subtle p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-body-sm text-slate-ink">
            <Clock className="w-4 h-4 text-coral-vermilion shrink-0" aria-hidden="true" />
            <span>No supplier has confirmed stock yet.</span>
          </div>
          {!existingOrderId && request.status !== 'cancelled' && (
            <DemoSwitchButton
              targetAccountId={suggestedSupplierId}
              redirectTo={`/supplier?focusRequest=${encodeURIComponent(request.id)}`}
              rememberCurrentAsFactory
              label={`Confirm as ${suggestedSupplierLabel} Now`}
              tone="coral"
            />
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {rankedQuotes.map((quote, idx) => {
            const total = computeQuoteTotal(quote);
            const isFull = quote.quantity >= request.requested_quantity;
            const isSelected = quote.status === 'selected';

            return (
              <article
                key={quote.id}
                className={`card-smooth rounded-bento border p-4 shadow-sm flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-mint-surface/50 border-live-green'
                    : idx === 0
                      ? 'bg-surface-white border-primary/40 ring-1 ring-primary/10'
                      : 'bg-surface-white border-outline-subtle'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full bg-primary text-on-primary font-label text-[10px] tabular-nums">
                        {idx === 0 ? '#1 Best Match' : `#${idx + 1}`}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full border font-label text-[11px] ${
                          isFull
                            ? 'bg-mint-surface text-green-ink border-live-green/30'
                            : 'bg-amber-surface text-on-surface border-amber-border'
                        }`}
                      >
                        {isFull
                          ? `Full Qty (${quote.quantity})`
                          : `Partial (${quote.quantity}/${request.requested_quantity})`}
                      </span>
                    </div>
                    <h3 className="font-title text-title-card text-on-surface mt-1">
                      {quote.dealers?.business_name ?? 'Verified Supplier'}
                    </h3>
                    <p className="font-body text-[12px] text-slate-ink">
                      {CONDITION_LABELS[quote.condition]} • Confirmed{' '}
                      {quote.confirmed_at ? formatRelativeVerifiedTime(quote.confirmed_at) : 'now'}
                    </p>
                  </div>

                  <span className="inline-flex items-center gap-1 font-label text-label-micro tabular-nums shrink-0">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                    <span>{Number(quote.dealers?.rating ?? 0).toFixed(1)}</span>
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-outline-subtle text-body-sm">
                  <div>
                    <span className="font-label text-[11px] text-muted-ink block">ETA</span>
                    <span className="font-title text-title-card-sm tabular-nums">
                      ~{quote.estimated_delivery_time} mins
                    </span>
                  </div>
                  <div>
                    <span className="font-label text-[11px] text-muted-ink block">Distance</span>
                    <span className="font-title text-title-card-sm tabular-nums">
                      {quote.distance_km !== null ? `${quote.distance_km} km` : '—'}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-label text-[11px] text-muted-ink block">Total</span>
                    <span className="font-title text-title-card text-on-surface tabular-nums">
                      ₹{total.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {quote.notes && (
                  <p className="text-[12px] text-slate-ink bg-surface-warm rounded-lg px-3 py-2">
                    {quote.notes}
                  </p>
                )}

                {!existingOrderId && quote.status === 'confirmed' && (
                  <button
                    type="button"
                    disabled={reservingId !== null}
                    onClick={() => void handleReserve(quote.id)}
                    className="h-10 px-4 rounded-full bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60 font-label text-label-micro inline-flex items-center justify-center gap-1.5"
                  >
                    <span>
                      {reservingId === quote.id ? 'Reserving Stock...' : 'Select & Reserve'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
