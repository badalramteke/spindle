'use client';

import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { DemoSwitchButton } from '@/components/auth/DemoRoleSwitcher';
import { NearbyRadarMap } from '@/components/maps/NearbyRadarMap';
import { NearbyMatchCard } from '@/components/matching/NearbyMatchCard';
import { QuoteComparisonSection } from '@/components/quotes/QuoteComparisonSection';
import { REQUEST_STATUS_META, URGENCY_META } from '@/components/requests/requestMeta';
import { LiveStageTracker } from '@/components/ui/LiveStageTracker';
import {
  findNearbyInventoryMatches,
  getFactoryRequestDetail,
} from '@/lib/api/matching';
import { getOrderIdForRequest } from '@/lib/api/orders';
import { listRequestQuotes } from '@/lib/api/quotes';
import type { RequestRecord } from '@/lib/api/requests';
import { findDemoSupplierByName } from '@/lib/auth/demoAccounts';
import { HINGNA_ZONE_MAP } from '@/lib/constants';
import {
  formatElapsedMinutes,
  isCriticalEscalationDue,
  type NearbyMatchRecord,
} from '@/lib/matching/rankMatches';
import { getCategoryPartImage } from '@/lib/parts/partImages';
import type { ConfirmedQuoteRecord } from '@/lib/quotes/rankQuotes';
import { computeLifecycleStage } from '@/lib/workflow/stageTracker';

interface RequestDetailViewProps {
  requestId: string | null;
}

const RADIUS_OPTIONS = [5, 10, 15] as const;

export function RequestDetailView({ requestId }: RequestDetailViewProps) {
  const [request, setRequest] = useState<RequestRecord | null>(null);
  const [confirmedQuoteCount, setConfirmedQuoteCount] = useState(0);
  const [quotes, setQuotes] = useState<ConfirmedQuoteRecord[]>([]);
  const [existingOrderId, setExistingOrderId] = useState<string | null>(null);
  const [factoryCoords, setFactoryCoords] = useState<{ lat: number; lng: number; name: string } | null>(null);
  const [radiusKm, setRadiusKm] = useState<number>(5);
  const [matches, setMatches] = useState<NearbyMatchRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (targetRadius: number, isRefresh = false) => {
    if (!requestId) {
      setLoading(false);
      return;
    }
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const [detail, fetchedQuotes, linkedOrderId] = await Promise.all([
        getFactoryRequestDetail(requestId),
        listRequestQuotes(requestId),
        getOrderIdForRequest(requestId),
      ]);
      setRequest(detail.request);
      setQuotes(fetchedQuotes);
      setExistingOrderId(linkedOrderId);
      setConfirmedQuoteCount(Math.max(detail.confirmedQuoteCount, fetchedQuotes.length));
      setFactoryCoords(detail.factoryCoords);

      if (detail.request) {
        const nearby = await findNearbyInventoryMatches(
          detail.request,
          targetRadius,
          detail.factoryCoords
        );
        setMatches(nearby);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load nearby matches.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [requestId]);

  useEffect(() => {
    void loadData(radiusKm);
  }, [loadData, radiusKm]);

  if (loading) {
    return (
      <div className="rounded-bento bg-surface-white border border-outline-subtle p-8 text-center text-body-sm text-slate-ink">
        Scanning verified Hingna MIDC suppliers...
      </div>
    );
  }

  if (!request) {
    return (
      <div className="rounded-bento bg-surface-white border border-outline-subtle p-6 flex flex-col items-start gap-3">
        <h1 className="font-headline text-headline-home text-on-surface">Request not found</h1>
        <p className="font-body text-body-sm text-slate-ink">
          You can only view requests created by your factory.
        </p>
        <Link
          href="/factory"
          className="h-9 px-4 rounded-full bg-primary text-on-primary font-label text-label-micro inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Factory</span>
        </Link>
      </div>
    );
  }

  const urgencyMeta = URGENCY_META[request.urgency];
  const statusMeta = REQUEST_STATUS_META[request.status];
  const category = request.category ?? request.parts?.category ?? null;
  const escalationDue = isCriticalEscalationDue(
    request.urgency,
    request.created_at,
    confirmedQuoteCount
  );
  const center = factoryCoords ?? {
    lat: HINGNA_ZONE_MAP.hingna_phase_1.lat,
    lng: HINGNA_ZONE_MAP.hingna_phase_1.lng,
    name: 'Hingna MIDC Factory',
  };
  const targetDemoSupplier = findDemoSupplierByName(matches[0]?.business_name);
  const stageSnapshot = computeLifecycleStage({
    requestStatus: request.status,
    confirmedQuoteCount,
    orderStatus: existingOrderId ? 'reserved' : null,
  });
  const supplierConfirmHref = `/supplier?focusRequest=${encodeURIComponent(request.id)}`;

  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/factory"
        className="inline-flex items-center gap-1.5 font-label text-label-micro text-slate-ink hover:text-on-surface self-start"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Back to Factory Dashboard</span>
      </Link>

      {/* Request Summary Hero */}
      <div className="rounded-hero bg-primary text-on-primary p-5 sm:p-7 flex flex-col md:flex-row gap-5 items-start md:items-center shadow-md">
        <div className="w-24 h-24 rounded-2xl overflow-hidden bg-surface-warm shrink-0 border border-white/15">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={getCategoryPartImage(category)}
            alt={request.parts?.name ?? request.description}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex-1 min-w-0 flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-2.5 py-0.5 rounded-full border font-label text-[11px] ${urgencyMeta.badgeClass}`}
            >
              {urgencyMeta.label}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full border font-label text-[11px] ${statusMeta.badgeClass}`}
            >
              {statusMeta.label}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/12 text-cream-display font-label text-[11px] tabular-nums">
              <Clock className="w-3 h-3" aria-hidden="true" />
              <span>Elapsed {formatElapsedMinutes(request.created_at)}</span>
            </span>
          </div>

          <h1 className="font-display text-[32px] sm:text-[38px] leading-tight text-cream-display">
            {request.parts?.name || request.search_query || request.category || 'Spare-Part Request'}
          </h1>
          <p className="font-body text-body-sm text-secondary">{request.description}</p>
          <p className="font-label text-label-micro text-secondary tabular-nums">
            Needed: {request.requested_quantity} unit(s)
            {request.machine_name ? ` • Machine: ${request.machine_name}` : ''}
          </p>
        </div>

        <div className="rounded-2xl bg-white/10 border border-white/15 px-4 py-3 text-left md:text-right shrink-0">
          <span className="font-label text-[11px] text-secondary block">Stock Confirmation</span>
          <span className="inline-flex items-center gap-1.5 font-title text-title-card-sm text-cream-display mt-0.5">
            {confirmedQuoteCount > 0 ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-live-green" aria-hidden="true" />
                <span>{confirmedQuoteCount} Confirmed</span>
              </>
            ) : (
              <>
                <Clock className="w-4 h-4 text-coral-vermilion" aria-hidden="true" />
                <span>Awaiting Suppliers</span>
              </>
            )}
          </span>
        </div>
      </div>

      {/* Live 6-Stage Flow Tracker + Contextual Demo Switch */}
      <LiveStageTracker
        snapshot={stageSnapshot}
        actionSlot={
          existingOrderId ? (
            <Link
              href={`/orders/detail?id=${encodeURIComponent(existingOrderId)}`}
              className="btn-press h-9 px-4 rounded-full bg-primary text-on-primary font-label text-label-micro inline-flex items-center gap-1.5"
            >
              <span>Open Gate Pass</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          ) : request.status !== 'cancelled' ? (
            <DemoSwitchButton
              targetAccountId={targetDemoSupplier.id}
              redirectTo={supplierConfirmHref}
              rememberCurrentAsFactory
              label={
                confirmedQuoteCount > 0
                  ? `Add Another Quote (${targetDemoSupplier.shortLabel})`
                  : `Switch to ${targetDemoSupplier.shortLabel} & Confirm Stock`
              }
              tone={confirmedQuoteCount > 0 ? 'outline' : 'coral'}
            />
          ) : null
        }
      />

      {/* 15-Minute Critical Escalation Banner */}
      {escalationDue && (
        <div className="rounded-bento bg-blush-surface border border-blush-border p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-crimson-urgent shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-title text-title-card-sm text-crimson-urgent">
                No confirmation after 15 mins — Escalation Active
              </p>
              <p className="font-body text-body-sm text-on-surface-slate">
                Verified supplier phone numbers are unlocked below as a direct fallback.
              </p>
            </div>
          </div>
          {radiusKm < 15 && (
            <button
              type="button"
              onClick={() => setRadiusKm(15)}
              className="h-9 px-4 rounded-full bg-crimson-urgent text-on-primary font-label text-label-micro shrink-0"
            >
              Expand to 15 km
            </button>
          )}
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <span className="font-label text-label-micro text-slate-ink mr-1">Radius:</span>
          {RADIUS_OPTIONS.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={radiusKm === r}
              onClick={() => setRadiusKm(r)}
              className={`h-9 px-3.5 rounded-full font-label text-label-micro tabular-nums ${
                radiusKm === r
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-white border border-outline-subtle text-on-surface hover:bg-secondary'
              }`}
            >
              {r} km
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={refreshing}
          onClick={() => void loadData(radiusKm, true)}
          className="h-9 px-4 rounded-full bg-surface-white border border-outline-subtle hover:bg-secondary font-label text-label-micro inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{refreshing ? 'Scanning...' : 'Refresh Matches'}</span>
        </button>
      </div>

      {error && (
        <p className="rounded-xl bg-blush-surface border border-blush-border px-4 py-2.5 text-body-sm text-crimson-urgent">
          {error}
        </p>
      )}

      <QuoteComparisonSection
        request={request}
        quotes={quotes}
        existingOrderId={existingOrderId}
        suggestedSupplierId={targetDemoSupplier.id}
        suggestedSupplierLabel={targetDemoSupplier.shortLabel}
      />

      <NearbyRadarMap
        factoryLat={center.lat}
        factoryLng={center.lng}
        factoryName={center.name}
        radiusKm={radiusKm}
        matches={matches}
      />

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-headline text-headline-home text-on-surface">
            Nearby Verified Matches ({matches.length})
          </h2>
          {request.urgency === 'critical' && (
            <span className="font-label text-[11px] text-green-ink bg-mint-surface px-3 py-1 rounded-full">
              Ranked: Availability → ETA → Price
            </span>
          )}
        </div>

        {matches.length === 0 ? (
          <div className="rounded-bento bg-surface-white border border-outline-subtle p-6 text-body-sm text-slate-ink">
            No verified suppliers matched within {radiusKm} km. Try expanding the radius to 15 km.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {matches.map((match, idx) => (
              <NearbyMatchCard
                key={match.inventory_id}
                match={match}
                rank={idx + 1}
                showFallbackPhone={escalationDue}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
