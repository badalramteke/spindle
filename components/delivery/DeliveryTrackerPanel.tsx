'use client';

import {
  Camera,
  Check,
  Copy,
  ExternalLink,
  Navigation,
  Phone,
  Truck,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  getDeliveryProofSignedUrl,
  updateDeliveryStatus,
  uploadDeliveryProof,
  type DeliveryRecord,
} from '@/lib/api/deliveries';
import { PORTER_VEHICLE_TIERS } from '@/lib/constants';
import {
  buildPilotPickupCopyText,
  DELIVERY_STATUS_LABELS,
  DELIVERY_STEPS,
  getDeliveryStepIndex,
  getNextDeliveryStatus,
} from '@/lib/delivery/porterMeta';

interface DeliveryTrackerPanelProps {
  orderId: string;
  orderRef: string;
  partName: string;
  quantity: number;
  pickupName: string;
  pickupAddress: string;
  pickupPhone: string;
  dropName: string;
  dropAddress: string;
  dropPhone: string;
  delivery: DeliveryRecord;
  canUpdateStatus: boolean;
  isOrderFinalized: boolean;
  onUpdated: (delivery: DeliveryRecord) => void;
}

export function DeliveryTrackerPanel({
  orderId,
  orderRef,
  partName,
  quantity,
  pickupName,
  pickupAddress,
  pickupPhone,
  dropName,
  dropAddress,
  dropPhone,
  delivery,
  canUpdateStatus,
  isOrderFinalized,
  onUpdated,
}: DeliveryTrackerPanelProps) {
  const nextStatus = getNextDeliveryStatus(delivery.status);
  const [targetStatus, setTargetStatus] = useState<'driver_assigned' | 'picked_up' | 'in_transit' | 'delivered'>(
    nextStatus ?? 'delivered'
  );
  const [driverName, setDriverName] = useState(delivery.driver_name ?? '');
  const [driverPhone, setDriverPhone] = useState(delivery.driver_phone ?? '');
  const [vehicleNumber, setVehicleNumber] = useState(delivery.vehicle_number ?? '');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [signedProofUrl, setSignedProofUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const next = getNextDeliveryStatus(delivery.status);
    if (next) setTargetStatus(next);
  }, [delivery.status]);

  useEffect(() => {
    let active = true;
    if (!delivery.proof_image_url) {
      setSignedProofUrl(null);
      return;
    }
    void getDeliveryProofSignedUrl(delivery.proof_image_url).then((url) => {
      if (active) setSignedProofUrl(url);
    });
    return () => {
      active = false;
    };
  }, [delivery.proof_image_url]);

  const currentIdx = getDeliveryStepIndex(delivery.status);
  const tier = PORTER_VEHICLE_TIERS[delivery.vehicle_type];

  const handleCopySummary = async () => {
    const text = buildPilotPickupCopyText({
      orderRef,
      providerOrderId: delivery.provider_order_id ?? delivery.id.slice(0, 8),
      vehicleType: delivery.vehicle_type,
      partName,
      quantity,
      pickupName,
      pickupAddress,
      pickupPhone,
      dropName,
      dropAddress,
      dropPhone,
    });
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleStatusUpdate = async (event: FormEvent) => {
    event.preventDefault();
    await pushDeliveryStatus(targetStatus);
  };

  const pushDeliveryStatus = async (
    nextStage: 'driver_assigned' | 'picked_up' | 'in_transit' | 'delivered'
  ) => {
    setError(null);
    setSaving(true);
    try {
      let proofPath: string | undefined;
      if (proofFile) {
        proofPath = await uploadDeliveryProof(orderId, proofFile);
      }

      const updated = await updateDeliveryStatus(delivery.id, {
        status: nextStage,
        driver_name: driverName.trim() || undefined,
        driver_phone: driverPhone.trim() || undefined,
        vehicle_number: vehicleNumber.trim() || undefined,
        proof_image_url: proofPath,
      });
      setProofFile(null);
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update delivery status.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-bento bg-surface-white border border-outline-subtle p-5 sm:p-6 shadow-sm flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-mint-surface border border-live-green/35 font-label text-[11px] text-green-ink">
              <Truck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{DELIVERY_STATUS_LABELS[delivery.status]}</span>
            </span>
            <span className="font-mono text-xs text-muted-ink">
              Ref: {delivery.provider_order_id ?? 'PILOT'}
            </span>
          </div>
          <h2 className="font-headline text-headline-home text-on-surface mt-1">
            {tier?.label ?? delivery.vehicle_type}
          </h2>
          <p className="font-body text-body-sm text-slate-ink">
            Live status updates automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="h-9 px-3.5 rounded-full bg-surface-warm border border-outline-subtle hover:bg-secondary font-label text-label-micro inline-flex items-center gap-1.5"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-live-green" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied Dispatch' : 'Copy Dispatch Info'}</span>
          </button>

          {delivery.tracking_url && (
            <a
              href={delivery.tracking_url}
              target="_blank"
              rel="noreferrer"
              className="h-9 px-3.5 rounded-full bg-primary text-on-primary font-label text-label-micro inline-flex items-center gap-1.5"
            >
              <span>Porter Link</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>

      {/* 5-Step Progress Bar */}
      <ol className="grid grid-cols-5 gap-1.5 sm:gap-2" aria-label="Delivery progress">
        {DELIVERY_STEPS.map((step, idx) => {
          const isCompleted = idx < currentIdx || delivery.status === 'delivered';
          const isActive = idx === currentIdx && delivery.status !== 'delivered';

          return (
            <li key={step.status} className="flex flex-col items-center text-center gap-1.5">
              <div
                className={`w-full h-2 rounded-full transition-colors ${
                  isCompleted
                    ? 'bg-live-green'
                    : isActive
                      ? 'bg-coral-vermilion'
                      : 'bg-outline-subtle'
                }`}
              />
              <span
                className={`font-label text-[10px] sm:text-[11px] leading-tight ${
                  isCompleted || isActive ? 'text-on-surface font-semibold' : 'text-muted-ink'
                }`}
              >
                {step.shortLabel}
              </span>
            </li>
          );
        })}
      </ol>

      {/* Driver Details */}
      {(delivery.driver_name || delivery.driver_phone || delivery.vehicle_number) && (
        <div className="rounded-2xl bg-surface-warm border border-outline-subtle p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Navigation className="w-4 h-4 text-on-surface shrink-0" aria-hidden="true" />
            <div>
              <p className="font-title text-title-card-sm text-on-surface">
                {delivery.driver_name || 'Assigned Driver'}
                {delivery.vehicle_number ? ` • ${delivery.vehicle_number}` : ''}
              </p>
              <p className="font-body text-[12px] text-slate-ink">
                Share this vehicle plate with MIDC factory gate security.
              </p>
            </div>
          </div>

          {delivery.driver_phone && (
            <a
              href={`tel:${delivery.driver_phone}`}
              className="h-9 px-3.5 rounded-full bg-surface-white border border-outline-subtle font-mono text-xs inline-flex items-center gap-1.5"
            >
              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{delivery.driver_phone}</span>
            </a>
          )}
        </div>
      )}

      {/* Proof of Delivery Photo */}
      {signedProofUrl && (
        <div className="flex flex-col gap-2">
          <span className="font-label text-label-micro text-on-surface">
            Proof of Delivery
          </span>
          <div className="w-full max-w-sm rounded-2xl overflow-hidden border border-outline-subtle bg-surface-warm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={signedProofUrl}
              alt="Gate handover proof of delivery"
              className="w-full h-48 object-cover"
            />
          </div>
        </div>
      )}

      {/* Manual Pilot Update Form (Supplier / Admin only) */}
      {canUpdateStatus && !isOrderFinalized && delivery.status !== 'delivered' && (
        <form
          onSubmit={handleStatusUpdate}
          className="rounded-2xl bg-sand-surface border border-amber-border p-4 flex flex-col gap-3 print:hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-title text-title-card-sm text-on-surface">
                Update Delivery Status
              </p>
              <p className="font-body text-[12px] text-slate-ink">
                Tap once to advance, or add optional driver details below.
              </p>
            </div>
            {nextStatus && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void pushDeliveryStatus(nextStatus)}
                className="btn-press h-10 px-5 rounded-full bg-coral-vermilion text-primary hover:opacity-95 disabled:opacity-60 font-label text-label-pill shrink-0"
              >
                {saving ? 'Updating...' : `Mark: ${DELIVERY_STATUS_LABELS[nextStatus]}`}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] text-on-surface">Next Stage *</span>
              <select
                value={targetStatus}
                onChange={(e) =>
                  setTargetStatus(
                    e.target.value as 'driver_assigned' | 'picked_up' | 'in_transit' | 'delivered'
                  )
                }
                className="h-10 px-3 py-2 leading-normal rounded-xl border border-outline-subtle bg-surface-white text-body-sm"
              >
                <option value="driver_assigned">Driver Assigned</option>
                <option value="picked_up">Picked Up</option>
                <option value="in_transit">In Transit</option>
                <option value="delivered">Delivered at Gate</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] text-on-surface">Driver Name</span>
              <input
                type="text"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                placeholder="Rajesh Pawar"
                className="h-10 px-3 rounded-xl border border-outline-subtle bg-surface-white text-body-sm"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] text-on-surface">Driver Phone</span>
              <input
                type="tel"
                value={driverPhone}
                onChange={(e) => setDriverPhone(e.target.value)}
                placeholder="+91-98230-XXXXX"
                className="h-10 px-3 rounded-xl border border-outline-subtle bg-surface-white text-body-sm"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] text-on-surface">Vehicle Plate</span>
              <input
                type="text"
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value)}
                placeholder="MH-31-CQ-4821"
                className="h-10 px-3 rounded-xl border border-outline-subtle bg-surface-white text-body-sm"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="h-10 px-3.5 rounded-xl border border-dashed border-outline-subtle bg-surface-white flex items-center gap-2 text-body-sm text-slate-ink cursor-pointer">
              <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-[220px]">
                {proofFile ? proofFile.name : 'Upload proof-of-delivery photo'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </label>

            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 rounded-full bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60 font-label text-label-micro"
            >
              {saving ? 'Updating...' : 'Save Delivery Update'}
            </button>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-blush-surface border border-blush-border px-3 py-2 text-body-sm text-crimson-urgent"
            >
              {error}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
