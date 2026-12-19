'use client';

import dynamic from 'next/dynamic';
import { MapPin } from 'lucide-react';

const DynamicLeafletPinMap = dynamic(
  () => import('./LeafletPinMap').then((mod) => mod.LeafletPinMap),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-64 rounded-lg border border-outline-subtle bg-map-gray flex items-center justify-center text-body-sm text-slate-ink">
        Loading OpenStreetMap Hingna MIDC map...
      </div>
    ),
  }
);

interface LocationPinPickerProps {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lng: number) => void;
}

export function LocationPinPicker({
  latitude,
  longitude,
  onChange,
}: LocationPinPickerProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-label text-label-micro text-on-surface">
          <MapPin className="w-3.5 h-3.5 text-coral-vermilion" aria-hidden="true" />
          <span>Click map or drag pin to mark exact factory gate / shop location</span>
        </span>
        <span className="font-mono text-xs text-slate-ink tabular-nums">
          {latitude.toFixed(5)}, {longitude.toFixed(5)}
        </span>
      </div>
      <DynamicLeafletPinMap latitude={latitude} longitude={longitude} onChange={onChange} />
    </div>
  );
}
