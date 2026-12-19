'use client';

import { BellRing, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DemoSwitchButton } from '@/components/auth/DemoRoleSwitcher';
import { ConfirmQuoteModal } from '@/components/quotes/ConfirmQuoteModal';
import { URGENCY_META } from '@/components/requests/requestMeta';
import {
  listDealerIncomingRequests,
  type DealerIncomingRequestRecord,
} from '@/lib/api/matching';
import {
  getRememberedDemoFactoryEmail,
  resolveDemoFactoryEmail,
} from '@/lib/auth/demoAccounts';
import { HINGNA_ZONE_MAP } from '@/lib/constants';
import { formatElapsedMinutes } from '@/lib/matching/rankMatches';
import { getCategoryPartImage } from '@/lib/parts/partImages';

interface DealerRequestsFeedProps {
  userId: string;
  dealerId: string;
  isVerified: boolean;
}

const CONFIRM_LABEL_MAP: Record<string, { label: string; tone: string }> = {
  pending_supplier: {
    label: 'Needs Confirmation',
    tone: 'bg-amber-soft text-on-surface border-amber-border',
  },
  pending: {
    label: 'Pending',
    tone: 'bg-amber-soft text-on-surface border-amber-border',
  },
  confirmed: {
    label: 'Confirmed',
    tone: 'bg-mint-surface text-green-ink border-live-green/35',
  },
  selected: {
    label: 'Selected',
    tone: 'bg-primary text-on-primary border-primary',
  },
  declined: {
    label: 'Declined',
    tone: 'bg-chip-bg text-muted-ink border-outline-subtle',
  },
  expired: {
    label: 'Expired',
    tone: 'bg-chip-bg text-muted-ink border-outline-subtle',
  },
};

export function DealerRequestsFeed({ userId, dealerId, isVerified }: DealerRequestsFeedProps) {
  const searchParams = useSearchParams();
  const focusRequestId = searchParams.get('focusRequest');
  const autoOpenedRef = useRef<string | null>(null);

  const [requests, setRequests] = useState<DealerIncomingRequestRecord[]>([]);
  const [selectedRequest, setSelectedRequest] = useState<DealerIncomingRequestRecord | null>(null);
  const [lastQuotedInfo, setLastQuotedInfo] = useState<{
    requestId: string;
    factoryName: string | null;
    partLabel: string;
  } | null>(null);
  const [loading, setLoading] = useState(isVerified);
  const [error, setError] = useState<string | null>(null);

  const loadFeed = useCallback(async () => {
    if (!isVerified) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const rows = await listDealerIncomingRequests(dealerId);
      setRequests(rows);

      if (focusRequestId && autoOpenedRef.current !== focusRequestId) {
        const match = rows.find((r) => r.id === focusRequestId);
        if (
          match &&
          (match.supplier_confirmation_status === 'pending_supplier' ||
            match.supplier_confirmation_status === 'pending')
        ) {
          autoOpenedRef.current = focusRequestId;
          setSelectedRequest(match);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load incoming requests.');
    } finally {
      setLoading(false);
    }
  }, [dealerId, isVerified, focusRequestId]);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  if (!isVerified) {
    return (
      <section className="rounded-bento bg-amber-soft border border-amber-border p-5 text-body-sm text-slate-ink">
        Incoming factory requests unlock once your supplier account is verified by the Admin.
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BellRing className="w-5 h-5 text-crimson-urgent" aria-hidden="true" />
          <h2 className="font-headline text-headline-home text-on-surface">
            Incoming Factory Requests ({requests.length})
          </h2>
        </div>
        <button
          type="button"
          onClick={() => void loadFeed()}
          className="h-9 px-3.5 rounded-full bg-surface-white border border-outline-subtle hover:bg-secondary font-label text-label-micro inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {lastQuotedInfo && (
        <div className="rounded-bento bg-mint-surface border border-live-green/40 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-green-ink">
            <CheckCircle2 className="w-5 h-5 text-live-green shrink-0" aria-hidden="true" />
            <div>
              <p className="font-title text-title-card-sm">
                Quote confirmed for {lastQuotedInfo.partLabel}
              </p>
              <p className="font-body text-[12px] text-slate-ink">
                Ready for {lastQuotedInfo.factoryName ?? 'the factory'} to compare &amp; reserve.
              </p>
            </div>
          </div>
          <DemoSwitchButton
            targetEmail={resolveDemoFactoryEmail(
              lastQuotedInfo.factoryName,
              getRememberedDemoFactoryEmail()
            )}
            redirectTo={`/factory/requests/detail?id=${encodeURIComponent(lastQuotedInfo.requestId)}`}
            label="Switch to Factory & Reserve"
            tone="primary"
          />
        </div>
      )}

      {error && (
        <p className="rounded-xl bg-blush-surface border border-blush-border px-4 py-2.5 text-body-sm text-crimson-urgent">
          {error}
        </p>
      )}

      {loading ? (
        <div className="rounded-bento bg-surface-white border border-outline-subtle p-6 text-center text-body-sm text-slate-ink">
          Checking open Hingna MIDC requests...
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-bento bg-surface-warm border border-outline-subtle p-7 text-center flex flex-col items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/illustrations/empty-requests.jpg"
            alt=""
            className="w-24 h-24 object-cover rounded-2xl mix-blend-multiply"
          />
          <p className="font-title text-title-card-sm text-on-surface">No open requests right now</p>
          <p className="font-body text-body-sm text-slate-ink max-w-sm">
            Urgent factory requests near you will appear here live.
          </p>
        </div>
      ) : (
        <div className="stagger-grid grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {requests.map((req) => {
            const urgencyMeta = URGENCY_META[req.urgency];
            const confirmMeta =
              CONFIRM_LABEL_MAP[req.supplier_confirmation_status] ??
              CONFIRM_LABEL_MAP.pending_supplier;
            const zoneLabel = req.factories?.zone
              ? HINGNA_ZONE_MAP[req.factories.zone]?.shortLabel
              : 'Hingna MIDC';
            const category = req.category ?? req.parts?.category ?? null;
            const isFocused = focusRequestId === req.id;

            return (
              <article
                key={req.id}
                className={`rounded-bento border p-4 shadow-sm flex gap-3 transition-shadow ${
                  isFocused
                    ? 'bg-amber-soft/50 border-coral-vermilion ring-2 ring-coral-vermilion/25'
                    : req.urgency === 'critical'
                      ? 'bg-blush-surface/40 border-blush-border'
                      : 'bg-surface-white border-outline-subtle'
                }`}
              >
                <div className="w-16 h-16 rounded-2xl overflow-hidden bg-surface-warm border border-outline-subtle shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getCategoryPartImage(category)}
                    alt={req.description}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-full border font-label text-[11px] ${urgencyMeta.badgeClass}`}
                    >
                      {urgencyMeta.label}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full border font-label text-[11px] ${confirmMeta.tone}`}
                    >
                      {confirmMeta.label}
                    </span>
                    <span className="inline-flex items-center gap-1 font-label text-[11px] text-muted-ink ml-auto tabular-nums">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {formatElapsedMinutes(req.created_at)}
                    </span>
                  </div>

                  <h3 className="font-title text-title-card-sm text-on-surface truncate">
                    {req.parts?.name || req.search_query || req.category || 'Part Request'}
                  </h3>
                  <p className="font-body text-[12px] text-slate-ink line-clamp-2">
                    {req.description}
                  </p>
                  <p className="font-label text-[11px] text-muted-ink">
                    {req.factories?.name ?? 'Factory'} ({zoneLabel}) • Qty: {req.requested_quantity}
                  </p>

                  {(req.supplier_confirmation_status === 'pending_supplier' ||
                    req.supplier_confirmation_status === 'pending') && (
                    <div className="pt-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedRequest(req)}
                        className="h-8 px-3.5 rounded-full bg-primary text-on-primary hover:bg-primary-hover font-label text-[11px] inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Confirm Stock &amp; Quote</span>
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmQuoteModal
        open={selectedRequest !== null}
        userId={userId}
        dealerId={dealerId}
        request={selectedRequest}
        onClose={() => setSelectedRequest(null)}
        onSubmitted={async () => {
          if (selectedRequest) {
            setLastQuotedInfo({
              requestId: selectedRequest.id,
              factoryName: selectedRequest.factories?.name ?? null,
              partLabel:
                selectedRequest.parts?.name ||
                selectedRequest.search_query ||
                selectedRequest.category ||
                'part request',
            });
          }
          await loadFeed();
        }}
      />
    </section>
  );
}
