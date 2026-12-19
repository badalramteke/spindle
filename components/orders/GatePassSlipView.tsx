'use client';

import { ArrowLeft, CheckCircle2, KeyRound, Printer } from 'lucide-react';
import Link from 'next/link';
import { DemoSwitchButton } from '@/components/auth/DemoRoleSwitcher';
import { BookDeliveryCard } from '@/components/delivery/BookDeliveryCard';
import { DeliveryTrackerPanel } from '@/components/delivery/DeliveryTrackerPanel';
import { DeliveryRouteMap } from '@/components/maps/DeliveryRouteMap';
import { ConfirmReceiptCard } from '@/components/orders/ConfirmReceiptCard';
import { DisputeOrderButton } from '@/components/orders/DisputeOrderButton';
import { OrderRatingCard } from '@/components/orders/OrderRatingCard';
import { LiveStageTracker } from '@/components/ui/LiveStageTracker';
import type { DeliveryRecord } from '@/lib/api/deliveries';
import {
  ORDER_STATUS_META,
  PAYMENT_MODE_LABELS,
  type OrderRatingRecord,
  type OrderRecord,
} from '@/lib/api/orders';
import {
  findDemoSupplierByName,
  resolveDemoFactoryEmail,
} from '@/lib/auth/demoAccounts';
import { HINGNA_ZONE_MAP, type UserRole } from '@/lib/constants';
import { getCategoryPartImage } from '@/lib/parts/partImages';
import { computeLifecycleStage } from '@/lib/workflow/stageTracker';

interface GatePassSlipViewProps {
  order: OrderRecord;
  delivery: DeliveryRecord | null;
  rating: OrderRatingRecord | null;
  viewerRole: UserRole;
  backHref: string;
  onRefresh: () => Promise<void>;
  onDeliveryChange: (delivery: DeliveryRecord) => void;
  onRatingChange: (rating: OrderRatingRecord) => void;
}

export function GatePassSlipView({
  order,
  delivery,
  rating,
  viewerRole,
  backHref,
  onRefresh,
  onDeliveryChange,
  onRatingChange,
}: GatePassSlipViewProps) {
  const statusMeta = ORDER_STATUS_META[order.status];
  const category = order.requests?.parts?.category ?? order.requests?.category ?? null;
  const partName =
    order.requests?.parts?.name ||
    order.requests?.search_query ||
    order.requests?.description ||
    'Spare Part';
  const otpDigits = (order.handover_otp ?? '----').split('');
  const unitPrice = order.quotes?.price ?? 0;
  const deliveryFee = order.quotes?.delivery_fee ?? 0;

  const isFactory = viewerRole === 'factory_maintenance' || viewerRole === 'factory_procurement';
  const isSupplier = viewerRole === 'dealer' || viewerRole === 'workshop';
  const isAdmin = viewerRole === 'admin';
  const orderRef = order.id.slice(0, 8).toUpperCase();

  const pickupFallback =
    (order.dealers?.zone && HINGNA_ZONE_MAP[order.dealers.zone]) || HINGNA_ZONE_MAP.hingna_road;
  const dropFallback =
    (order.factories?.zone && HINGNA_ZONE_MAP[order.factories.zone]) ||
    HINGNA_ZONE_MAP.hingna_phase_1;
  const pickupLat = order.dealers?.latitude ?? pickupFallback.lat;
  const pickupLng = order.dealers?.longitude ?? pickupFallback.lng;
  const dropLat = order.factories?.latitude ?? dropFallback.lat;
  const dropLng = order.factories?.longitude ?? dropFallback.lng;

  const canBookDelivery =
    !delivery && order.status === 'reserved' && (isFactory || isSupplier || isAdmin);
  const canConfirmReceipt =
    (isFactory || isAdmin) &&
    (order.status === 'in_delivery' || order.status === 'delivered');

  const demoSupplier = findDemoSupplierByName(order.dealers?.business_name);
  const demoFactoryEmail = resolveDemoFactoryEmail(order.factories?.name);
  const orderPageHref = `/orders/detail?id=${encodeURIComponent(order.id)}`;
  const stageSnapshot = computeLifecycleStage({
    orderStatus: order.status,
    deliveryStatus: delivery?.status ?? null,
    hasRating: Boolean(rating),
  });

  const stageActionSlot =
    order.status === 'in_delivery' && delivery && delivery.status !== 'delivered' && isFactory ? (
      <DemoSwitchButton
        targetAccountId={demoSupplier.id}
        redirectTo={orderPageHref}
        rememberCurrentAsFactory
        label={`Switch to ${demoSupplier.shortLabel} & Dispatch`}
        tone="coral"
      />
    ) : order.status === 'delivered' && isSupplier ? (
      <DemoSwitchButton
        targetEmail={demoFactoryEmail}
        redirectTo={orderPageHref}
        label="Switch to Factory & Enter OTP"
        tone="coral"
      />
    ) : order.status === 'disputed' && (isFactory || isSupplier) ? (
      <DemoSwitchButton
        targetAccountId="admin"
        redirectTo="/admin"
        label="Switch to Admin & Resolve"
        tone="primary"
      />
    ) : null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 font-label text-label-micro text-slate-ink hover:text-on-surface"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Workspace</span>
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="h-9 px-4 rounded-full bg-surface-white border border-outline-subtle hover:bg-secondary font-label text-label-micro inline-flex items-center gap-1.5"
        >
          <Printer className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Print Gate Pass</span>
        </button>
      </div>

      {/* Live 6-Stage Flow Tracker + Contextual Demo Switch */}
      <LiveStageTracker snapshot={stageSnapshot} actionSlot={stageActionSlot} />

      {/* Printable Order & Gate-Pass Slip */}
      <article className="rounded-hero bg-surface-white border border-outline-subtle shadow-sm overflow-hidden">
        <div className="bg-primary text-on-primary p-6 sm:p-7 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-2xl overflow-hidden bg-surface-warm shrink-0 border border-white/15">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getCategoryPartImage(category)}
                alt={partName}
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <span className="font-label text-[11px] uppercase tracking-wider text-coral-vermilion">
                Order &amp; Gate-Pass Slip
              </span>
              <h1 className="font-display text-[32px] leading-tight text-cream-display mt-0.5">
                {partName}
              </h1>
              <p className="font-mono text-xs text-secondary mt-0.5">
                Ref: {order.id.slice(0, 8).toUpperCase()} •{' '}
                {order.requests?.parts?.part_number ?? 'Custom Spec'}
              </p>
            </div>
          </div>

          <span
            className={`px-3 py-1 rounded-full border font-label text-label-micro inline-flex items-center gap-1.5 bg-surface-white ${statusMeta.badgeClass}`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{statusMeta.label}</span>
          </span>
        </div>

        <div className="p-6 sm:p-7 flex flex-col gap-5">
          {/* 4-Digit Handover OTP */}
          <div className="rounded-bento bg-sand-surface spindle-dot-grid border border-amber-border p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <KeyRound className="w-5 h-5 text-on-surface shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-title text-title-card-sm text-on-surface">
                  Factory Gate Handover OTP
                </p>
                <p className="font-body text-body-sm text-slate-ink">
                  {order.status === 'delivered' && isFactory
                    ? 'Enter these 4 digits in the Confirm Receipt box below.'
                    : 'Share only when the part arrives at your factory gate.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2" aria-label={`OTP ${order.handover_otp ?? ''}`}>
              {otpDigits.map((digit, idx) => (
                <span
                  key={`${digit}-${idx}`}
                  className="w-11 h-12 rounded-xl bg-surface-white border border-outline-subtle font-headline text-otp-digit text-on-surface flex items-center justify-center tabular-nums shadow-sm"
                >
                  {digit}
                </span>
              ))}
            </div>
          </div>

          {/* Parties */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-surface-warm border border-outline-subtle p-4">
              <span className="font-label text-[11px] uppercase text-muted-ink">Pickup (Supplier)</span>
              <p className="font-title text-title-card text-on-surface mt-1">
                {order.dealers?.business_name ?? 'Supplier'}
              </p>
              <p className="font-body text-body-sm text-slate-ink mt-0.5">
                {order.dealers?.zone ? `${HINGNA_ZONE_MAP[order.dealers.zone]?.label} — ` : ''}
                {order.dealers?.address}
              </p>
              <p className="font-mono text-xs text-slate-ink mt-1">{order.dealers?.phone}</p>
            </div>

            <div className="rounded-2xl bg-surface-warm border border-outline-subtle p-4">
              <span className="font-label text-[11px] uppercase text-muted-ink">Drop (Factory Gate)</span>
              <p className="font-title text-title-card text-on-surface mt-1">
                {order.factories?.name ?? 'Factory'}
              </p>
              <p className="font-body text-body-sm text-slate-ink mt-0.5">
                {order.factories?.zone ? `${HINGNA_ZONE_MAP[order.factories.zone]?.label} — ` : ''}
                {order.factories?.address}
              </p>
              <p className="font-mono text-xs text-slate-ink mt-1">{order.factories?.phone}</p>
            </div>
          </div>

          {/* Offline Settlement Summary */}
          <div className="rounded-2xl border border-outline-subtle p-4 flex flex-col gap-2 text-body-sm">
            <div className="flex justify-between">
              <span className="text-slate-ink">
                Unit Price × Qty ({order.quantity} × ₹{unitPrice.toLocaleString('en-IN')})
              </span>
              <span className="font-title tabular-nums">
                ₹{(unitPrice * order.quantity).toLocaleString('en-IN')}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-ink">Estimated Delivery Fee</span>
              <span className="font-title tabular-nums">₹{deliveryFee.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-outline-subtle text-title-card">
              <span>Agreed Total ({PAYMENT_MODE_LABELS[order.payment_mode]})</span>
              <span className="tabular-nums">₹{Number(order.total_amount).toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>
      </article>

      {/* Phase 6: Book Porter Delivery (when reserved) */}
      {canBookDelivery && (
        <BookDeliveryCard
          orderId={order.id}
          unitWeightKg={order.requests?.parts?.weight_kg}
          quantity={order.quantity}
          onBooked={(created) => {
            onDeliveryChange(created);
            void onRefresh();
          }}
        />
      )}

      {/* Phase 6: Live Delivery Tracker & Pickup -> Drop Route Map */}
      {delivery && (
        <>
          <DeliveryTrackerPanel
            orderId={order.id}
            orderRef={orderRef}
            partName={partName}
            quantity={order.quantity}
            pickupName={order.dealers?.business_name ?? 'Supplier'}
            pickupAddress={order.dealers?.address ?? ''}
            pickupPhone={order.dealers?.phone ?? ''}
            dropName={order.factories?.name ?? 'Factory'}
            dropAddress={order.factories?.address ?? ''}
            dropPhone={order.factories?.phone ?? ''}
            delivery={delivery}
            canUpdateStatus={isSupplier || isAdmin}
            isOrderFinalized={order.status === 'receipt_confirmed' || order.status === 'cancelled'}
            onUpdated={(updated) => {
              onDeliveryChange(updated);
              void onRefresh();
            }}
          />

          <div className="flex flex-col gap-2 print:hidden">
            <span className="font-label text-label-micro text-on-surface">
              Pickup → Factory Gate Route (OpenStreetMap)
            </span>
            <DeliveryRouteMap
              pickupLat={pickupLat}
              pickupLng={pickupLng}
              pickupName={order.dealers?.business_name ?? 'Supplier Pickup'}
              dropLat={dropLat}
              dropLng={dropLng}
              dropName={order.factories?.name ?? 'Factory Gate Drop'}
              deliveryStatus={delivery.status}
            />
          </div>
        </>
      )}

      {/* Phase 6: Factory OTP Receipt Confirmation */}
      {canConfirmReceipt && (
        <ConfirmReceiptCard orderId={order.id} onConfirmed={onRefresh} />
      )}

      {/* Phase 6: Post-Receipt Supplier Rating */}
      <OrderRatingCard
        orderId={order.id}
        dealerName={order.dealers?.business_name ?? 'Supplier'}
        existingRating={rating}
        canRate={isFactory && order.status === 'receipt_confirmed'}
        onRated={onRatingChange}
      />

      {/* Phase 7: Factory/Supplier Dispute Action */}
      {(isFactory || isSupplier) &&
        (order.status === 'reserved' ||
          order.status === 'in_delivery' ||
          order.status === 'delivered') && (
          <DisputeOrderButton orderId={order.id} onFlagged={onRefresh} />
        )}
    </div>
  );
}
