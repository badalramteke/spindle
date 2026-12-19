'use client';

import { ExternalLink, FileText, MapPin, Phone } from 'lucide-react';
import { useState } from 'react';
import { getVerificationDocSignedUrl } from '@/lib/api/onboarding';
import { HINGNA_ZONE_MAP, type HingnaZoneId } from '@/lib/constants';

interface ProfileSummaryCardProps {
  title: string;
  subtitle: string;
  address: string;
  zone: HingnaZoneId | null;
  phone: string;
  gstNumber: string | null;
  latitude: number | null;
  longitude: number | null;
  verificationDocUrl: string | null;
}

export function ProfileSummaryCard({
  title,
  subtitle,
  address,
  zone,
  phone,
  gstNumber,
  latitude,
  longitude,
  verificationDocUrl,
}: ProfileSummaryCardProps) {
  const [openingDoc, setOpeningDoc] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  const zoneLabel = zone ? HINGNA_ZONE_MAP[zone]?.label : 'Hingna MIDC';

  const handleViewDoc = async () => {
    if (!verificationDocUrl) return;
    setOpeningDoc(true);
    setDocError(null);
    const signedUrl = await getVerificationDocSignedUrl(verificationDocUrl);
    setOpeningDoc(false);
    if (!signedUrl) {
      setDocError('Unable to generate signed preview URL for verification document.');
      return;
    }
    window.open(signedUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="rounded-bento bg-surface-white border border-outline-subtle p-5 sm:p-6 flex flex-col gap-4 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="font-label text-label-micro text-slate-ink">{subtitle}</span>
          <h2 className="font-headline text-headline-home text-on-surface">{title}</h2>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-mint-surface text-green-ink font-label text-label-micro self-start">
          <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{zoneLabel}</span>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-body-sm text-on-surface-slate">
        <div className="rounded-lg bg-surface-warm border border-outline-subtle p-3">
          <p className="font-label text-label-micro text-muted-ink">Address</p>
          <p className="mt-0.5">{address}</p>
        </div>
        <div className="rounded-lg bg-surface-warm border border-outline-subtle p-3">
          <p className="font-label text-label-micro text-muted-ink">Contact &amp; GST</p>
          <p className="mt-0.5 inline-flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-slate-ink" aria-hidden="true" />
            <span>{phone}</span>
          </p>
          {gstNumber && <p className="font-mono text-xs text-slate-ink mt-1">GST: {gstNumber}</p>}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-outline-subtle">
        <span className="font-mono text-xs text-muted-ink tabular-nums">
          Coordinates:{' '}
          {latitude !== null && longitude !== null
            ? `${latitude.toFixed(5)}° N, ${longitude.toFixed(5)}° E`
            : 'Not pinned'}
        </span>

        {verificationDocUrl && (
          <button
            type="button"
            disabled={openingDoc}
            onClick={() => void handleViewDoc()}
            className="h-9 px-3.5 rounded-full bg-secondary text-on-secondary hover:bg-secondary-hover font-label text-label-micro inline-flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{openingDoc ? 'Opening...' : 'View Private Verification Doc'}</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </button>
        )}
      </div>

      {docError && (
        <p className="text-body-sm text-crimson-urgent">{docError}</p>
      )}
    </div>
  );
}
