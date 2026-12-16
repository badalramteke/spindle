'use client';

import { Bike, Gauge, Package, Truck } from 'lucide-react';
import { useState } from 'react';
import { PORTER_VEHICLE_TIERS, selectPorterVehicleType } from '@/lib/constants';

const SAMPLE_WEIGHTS = [0.2, 1.8, 38, 620] as const;

export function PorterMatcherCard() {
  const [simWeightKg, setSimWeightKg] = useState<number>(1.8);

  const recommendedVehicleId = selectPorterVehicleType(simWeightKg);
  const recommendedTier = PORTER_VEHICLE_TIERS[recommendedVehicleId];

  return (
    <div className="lg:col-span-7 rounded-bento bg-surface-white border border-outline-subtle p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 id="porter-tiers-heading" className="font-headline text-headline-home text-on-surface">
            Nagpur Porter Vehicle Tier Matcher
          </h2>
          <p className="font-body text-body-sm text-slate-ink">
            Interactive preview of <code className="font-mono">selectPorterVehicleType(weightKg)</code> from{' '}
            <code className="font-mono">lib/constants</code>.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-chip-bg font-label text-label-micro text-on-surface tabular-nums self-start">
          <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{simWeightKg} kg</span>
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {SAMPLE_WEIGHTS.map((sampleWeight) => (
          <button
            key={sampleWeight}
            type="button"
            aria-pressed={simWeightKg === sampleWeight}
            onClick={() => setSimWeightKg(sampleWeight)}
            className={`h-9 px-3.5 rounded-full font-label text-label-micro tabular-nums transition-colors duration-press ${
              simWeightKg === sampleWeight
                ? 'bg-primary text-on-primary'
                : 'bg-surface-warm border border-outline-subtle text-on-surface hover:bg-secondary'
            }`}
          >
            {sampleWeight} kg sample
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {(['two_wheeler', 'three_wheeler', 'mini_truck'] as const).map((tierKey) => {
          const tier = PORTER_VEHICLE_TIERS[tierKey];
          const isSelected = recommendedVehicleId === tierKey;
          const TierIcon =
            tierKey === 'two_wheeler' ? Bike : tierKey === 'three_wheeler' ? Package : Truck;
          return (
            <div
              key={tier.id}
              className={`rounded-lg border p-3.5 flex flex-col gap-1.5 ${
                isSelected
                  ? 'bg-mint-surface border-live-green text-on-surface'
                  : 'bg-surface-warm border-outline-subtle text-slate-ink'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <TierIcon className="w-4 h-4 text-on-surface" aria-hidden="true" />
                <span className="font-label text-label-micro tabular-nums">≤ {tier.maxKg} kg</span>
              </div>
              <p className="font-title text-title-card-sm text-on-surface">{tier.label}</p>
              <p className="font-body text-body-sm">{tier.etaWindow}</p>
              <p className="font-body text-body-sm">{tier.bestFor}</p>
            </div>
          );
        })}
      </div>

      <p className="font-body text-body-sm text-green-ink bg-mint-surface border border-live-green/25 rounded-lg px-3.5 py-2">
        Recommended for <strong>{simWeightKg} kg</strong>: <strong>{recommendedTier.label}</strong> (
        {recommendedTier.etaWindow})
      </p>
    </div>
  );
}
