'use client';

import { UploadCloud } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { LocationPinPicker } from '@/components/maps/LocationPinPicker';
import { submitDealerOnboarding, uploadVerificationDocument } from '@/lib/api/onboarding';
import {
  HINGNA_ZONES,
  HINGNA_ZONE_MAP,
  type HingnaZoneId,
  type SupplierType,
} from '@/lib/constants';

interface DealerOnboardingFormProps {
  userId: string;
  supplierType: SupplierType;
  defaultPhone?: string | null;
  onSuccess: () => Promise<void>;
}

const SUPPLIER_HEADINGS: Record<SupplierType, string> = {
  dealer: 'Spare-Part Dealer Profile',
  workshop: 'Repair Workshop Profile',
  factory_surplus: 'Factory Surplus Store Profile',
};

export function DealerOnboardingForm({
  userId,
  supplierType,
  defaultPhone,
  onSuccess,
}: DealerOnboardingFormProps) {
  const [businessName, setBusinessName] = useState('');
  const [address, setAddress] = useState('');
  const [zone, setZone] = useState<HingnaZoneId>('hingna_road');
  const [latitude, setLatitude] = useState(HINGNA_ZONE_MAP.hingna_road.lat);
  const [longitude, setLongitude] = useState(HINGNA_ZONE_MAP.hingna_road.lng);
  const [phone, setPhone] = useState(defaultPhone ?? '');
  const [gstNumber, setGstNumber] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleZoneChange = (nextZone: HingnaZoneId) => {
    setZone(nextZone);
    const preset = HINGNA_ZONE_MAP[nextZone];
    setLatitude(preset.lat);
    setLongitude(preset.lng);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      let verificationDocUrl: string | undefined;
      if (docFile) {
        verificationDocUrl = await uploadVerificationDocument(userId, docFile);
      }

      await submitDealerOnboarding(userId, {
        business_name: businessName,
        supplier_type: supplierType,
        address,
        zone,
        latitude,
        longitude,
        phone,
        gst_number: gstNumber.trim() ? gstNumber.trim() : undefined,
        verification_doc_url: verificationDocUrl,
      });

      await onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register supplier profile.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <p className="font-title text-title-card-sm text-on-surface">
        {SUPPLIER_HEADINGS[supplierType]}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-micro text-on-surface">Shop / Business Name</span>
          <input
            type="text"
            required
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="Mahalaxmi Bearing & Mill Store"
            className="h-10 px-3.5 rounded-lg border border-outline-subtle bg-surface-white text-body-sm"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-micro text-on-surface">Hingna MIDC Zone</span>
          <select
            value={zone}
            onChange={(e) => handleZoneChange(e.target.value as HingnaZoneId)}
            className="h-10 px-3 rounded-lg border border-outline-subtle bg-surface-white text-body-sm"
          >
            {HINGNA_ZONES.map((z) => (
              <option key={z.id} value={z.id}>
                {z.label}
              </option>
            ))}
          </select>
        </label>

        <label className="sm:col-span-2 flex flex-col gap-1">
          <span className="font-label text-label-micro text-on-surface">Shop / Counter Address</span>
          <input
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Shop 4, Hingna Road Industrial Estate, Nagpur"
            className="h-10 px-3.5 rounded-lg border border-outline-subtle bg-surface-white text-body-sm"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-micro text-on-surface">Confirmation Phone</span>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="9823020001"
            className="h-10 px-3.5 rounded-lg border border-outline-subtle bg-surface-white text-body-sm"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-micro text-on-surface">GSTIN / Shop Act No. (Optional)</span>
          <input
            type="text"
            value={gstNumber}
            onChange={(e) => setGstNumber(e.target.value)}
            placeholder="27AABCM5678G1Z9"
            className="h-10 px-3.5 rounded-lg border border-outline-subtle bg-surface-white text-body-sm"
          />
        </label>

        <label className="sm:col-span-2 flex flex-col gap-1">
          <span className="font-label text-label-micro text-on-surface">
            Verification Doc (PDF/JPG/PNG, Private)
          </span>
          <span className="h-10 px-3 rounded-lg border border-dashed border-outline-subtle bg-surface-warm flex items-center gap-2 text-body-sm text-slate-ink cursor-pointer">
            <UploadCloud className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {docFile ? docFile.name : 'Upload GST / Shop Act / Udyam certificate'}
            </span>
            <input
              type="file"
              accept=".pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
              className="sr-only"
            />
          </span>
        </label>
      </div>

      <LocationPinPicker
        latitude={latitude}
        longitude={longitude}
        onChange={(lat, lng) => {
          setLatitude(lat);
          setLongitude(lng);
        }}
      />

      {error && (
        <p className="rounded-lg bg-blush-surface border border-blush-border px-3 py-2 text-body-sm text-crimson-urgent">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="h-11 px-5 rounded-full bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60 font-label text-label-pill self-start"
      >
        {submitting ? 'Submitting Supplier Profile...' : 'Submit Supplier for Admin Verification'}
      </button>
    </form>
  );
}
