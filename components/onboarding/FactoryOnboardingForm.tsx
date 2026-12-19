'use client';

import { UploadCloud } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { LocationPinPicker } from '@/components/maps/LocationPinPicker';
import { submitFactoryOnboarding, uploadVerificationDocument } from '@/lib/api/onboarding';
import { HINGNA_ZONES, HINGNA_ZONE_MAP, type HingnaZoneId } from '@/lib/constants';

interface FactoryOnboardingFormProps {
  userId: string;
  defaultPhone?: string | null;
  defaultContactName?: string;
  onSuccess: () => Promise<void>;
}

export function FactoryOnboardingForm({
  userId,
  defaultPhone,
  defaultContactName,
  onSuccess,
}: FactoryOnboardingFormProps) {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [zone, setZone] = useState<HingnaZoneId>('hingna_phase_1');
  const [latitude, setLatitude] = useState(HINGNA_ZONE_MAP.hingna_phase_1.lat);
  const [longitude, setLongitude] = useState(HINGNA_ZONE_MAP.hingna_phase_1.lng);
  const [contactPerson, setContactPerson] = useState(defaultContactName ?? '');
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

      await submitFactoryOnboarding(userId, {
        name,
        address,
        zone,
        latitude,
        longitude,
        contact_person: contactPerson,
        phone,
        gst_number: gstNumber.trim() ? gstNumber.trim() : undefined,
        verification_doc_url: verificationDocUrl,
      });

      await onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register factory profile.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-micro text-on-surface">Factory Name</span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Vidarbha Precision Gears Pvt Ltd"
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
          <span className="font-label text-label-micro text-on-surface">MIDC Plot / Gate Address</span>
          <input
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Plot E-14, Hingna MIDC Phase I, Nagpur"
            className="h-10 px-3.5 rounded-lg border border-outline-subtle bg-surface-white text-body-sm"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-micro text-on-surface">Contact Person</span>
          <input
            type="text"
            required
            value={contactPerson}
            onChange={(e) => setContactPerson(e.target.value)}
            placeholder="Maintenance Supervisor"
            className="h-10 px-3.5 rounded-lg border border-outline-subtle bg-surface-white text-body-sm"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-micro text-on-surface">Direct Phone</span>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="9823010001"
            className="h-10 px-3.5 rounded-lg border border-outline-subtle bg-surface-white text-body-sm"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-micro text-on-surface">GSTIN / Udyam No. (Optional)</span>
          <input
            type="text"
            value={gstNumber}
            onChange={(e) => setGstNumber(e.target.value)}
            placeholder="27AABCV1234F1Z5"
            className="h-10 px-3.5 rounded-lg border border-outline-subtle bg-surface-white text-body-sm"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-micro text-on-surface">
            Verification Doc (PDF/JPG/PNG, Private)
          </span>
          <span className="h-10 px-3 rounded-lg border border-dashed border-outline-subtle bg-surface-warm flex items-center gap-2 text-body-sm text-slate-ink cursor-pointer">
            <UploadCloud className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{docFile ? docFile.name : 'Upload GST / Udyam certificate'}</span>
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
        {submitting ? 'Submitting Factory Profile...' : 'Submit Factory for Admin Verification'}
      </button>
    </form>
  );
}
