'use client';

import { Bike, Package, Truck, UserRoundCheck } from 'lucide-react';
import { useState } from 'react';
import { DeliveryRouteIllustration } from '@/components/ui/IndustrialIllustrations';
import { createOrderDelivery, type DeliveryRecord } from '@/lib/api/deliveries';
import {
  PORTER_VEHICLE_TIERS,
  selectPorterVehicleType,
  type DeliveryProvider,
} from '@/lib/constants';
import { computeShipmentWeightKg } from '@/lib/delivery/porterMeta';

interface BookDeliveryCardProps {
  orderId: string;
  unitWeightKg: number | null | undefined;
  quantity: number;
  onBooked: (delivery: DeliveryRecord) => void;
}

export function BookDeliveryCard({
  orderId,
  unitWeightKg,
  quantity,
  onBooked,
}: BookDeliveryCardProps) {
  const [provider, setProvider] = useState<DeliveryProvider>('porter');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalWeightKg = computeShipmentWeightKg(unitWeightKg, quantity);
  const recommendedTierId = selectPorterVehicleType(totalWeightKg);
  const recommendedTier = PORTER_VEHICLE_TIERS[recommendedTierId];
  const activeTier =
    provider === 'self_pickup' ? PORTER_VEHICLE_TIERS.self_pickup : recommendedTier;

  const TierIcon =
    provider === 'self_pickup'
      ? UserRoundCheck
      : recommendedTierId === 'two_wheeler'
        ? Bike
        : Truck;

  const handleBook = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const delivery = await createOrderDelivery({
        order_id: orderId,
        provider,
      });
      onBooked(delivery);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to book delivery.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-bento bg-surface-white border border-outline-subtle p-5 sm:p-6 shadow-sm flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex-1 min-w-[220px]">
          <span className="font-label text-[11px] uppercase tracking-wider text-coral-vermilion">
            Hyperlocal Dispatch
          </span>
          <h2 className="font-headline text-headline-home text-on-surface mt-0.5">
            Book Delivery
          </h2>
          <p className="font-body text-body-sm text-slate-ink">
            Vehicle size is matched automatically to your shipment weight.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <DeliveryRouteIllustration className="hidden sm:block w-36 h-16" />
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-warm border border-outline-subtle font-label text-label-micro tabular-nums shrink-0">
            <Package className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{totalWeightKg} kg total</span>
          </span>
        </div>
      </div>

      {/* Provider Toggle */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          aria-pressed={provider === 'porter'}
          onClick={() => setProvider('porter')}
          className={`p-4 rounded-2xl border text-left transition-colors ${
            provider === 'porter'
              ? 'bg-primary text-on-primary border-primary'
              : 'bg-surface-warm text-on-surface border-outline-subtle hover:bg-secondary'
          }`}
        >
          <span className="font-title text-title-card-sm block">Porter Delivery</span>
          <span
            className={`font-body text-[12px] block mt-0.5 ${
              provider === 'porter' ? 'text-secondary' : 'text-slate-ink'
            }`}
          >
            Recommended: {recommendedTier.label} ({recommendedTier.etaWindow})
          </span>
        </button>

        <button
          type="button"
          aria-pressed={provider === 'self_pickup'}
          onClick={() => setProvider('self_pickup')}
          className={`p-4 rounded-2xl border text-left transition-colors ${
            provider === 'self_pickup'
              ? 'bg-primary text-on-primary border-primary'
              : 'bg-surface-warm text-on-surface border-outline-subtle hover:bg-secondary'
          }`}
        >
          <span className="font-title text-title-card-sm block">Factory Self-Pickup</span>
          <span
            className={`font-body text-[12px] block mt-0.5 ${
              provider === 'self_pickup' ? 'text-secondary' : 'text-slate-ink'
            }`}
          >
            Send your own runner to the supplier counter
          </span>
        </button>
      </div>

      {/* Auto-Matched Vehicle Summary */}
      <div className="rounded-2xl bg-sand-surface border border-amber-border p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-surface-white border border-outline-subtle flex items-center justify-center shrink-0">
            <TierIcon className="w-5 h-5 text-on-surface" aria-hidden="true" />
          </div>
          <div>
            <p className="font-title text-title-card-sm text-on-surface">
              {activeTier.label}
              {activeTier.maxKg ? ` (up to ${activeTier.maxKg} kg)` : ''}
            </p>
            <p className="font-body text-[12px] text-slate-ink">
              {activeTier.bestFor} • ETA {activeTier.etaWindow}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleBook()}
          className="h-10 px-5 rounded-full bg-coral-vermilion text-primary hover:opacity-95 disabled:opacity-60 font-label text-label-pill shrink-0"
        >
          {submitting
            ? 'Booking...'
            : provider === 'porter'
              ? 'Book Porter Delivery'
              : 'Schedule Self-Pickup'}
        </button>
      </div>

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
