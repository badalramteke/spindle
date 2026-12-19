'use client';

import { Radar } from 'lucide-react';
import dynamic from 'next/dynamic';
import type { NearbyMatchRecord } from '@/lib/matching/rankMatches';

const DynamicLeafletRadarMap = dynamic(
  () => import('./LeafletRadarMap').then((mod) => mod.LeafletRadarMap),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-72 sm:h-80 rounded-map border border-outline-subtle bg-map-gray flex items-center justify-center text-body-sm text-slate-ink">
        Loading Hingna MIDC OpenStreetMap radar...
      </div>
    ),
  }
);

interface NearbyRadarMapProps {
  factoryLat: number;
  factoryLng: number;
  factoryName: string;
  radiusKm: number;
  matches: NearbyMatchRecord[];
}

export function NearbyRadarMap(props: NearbyRadarMapProps) {
  return (
    <div className="rounded-bento bg-surface-white border border-outline-subtle p-4 shadow-sm flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-title text-title-card-sm text-on-surface">
          <Radar className="w-4 h-4 text-live-green" aria-hidden="true" />
          <span>Hingna MIDC Nearby Radar ({props.radiusKm} km)</span>
        </span>
        <div className="flex flex-wrap items-center gap-3 font-label text-[11px] text-slate-ink">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-primary inline-block" aria-hidden="true" />
            Factory
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-live-green inline-block" aria-hidden="true" />
            Full Stock
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-coral-vermilion inline-block" aria-hidden="true" />
            Partial
          </span>
        </div>
      </div>

      <DynamicLeafletRadarMap {...props} />
    </div>
  );
}
