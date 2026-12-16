'use client';

import { MapPin, ShieldCheck } from 'lucide-react';
import type { HingnaZonePreset } from '@/lib/constants';

interface RoleZoneControlsProps {
  activeZone: HingnaZonePreset;
  activeRoleLabel: string;
  activeRoleBadgeTone: string;
  onCycleZone: () => void;
  onCycleRole: () => void;
}

export function RoleZoneControls({
  activeZone,
  activeRoleLabel,
  activeRoleBadgeTone,
  onCycleZone,
  onCycleRole,
}: RoleZoneControlsProps) {
  return (
    <>
      <button
        type="button"
        onClick={onCycleZone}
        title="Cycle Hingna MIDC Zone preset"
        className="hidden sm:inline-flex h-9 px-3 rounded-full bg-surface-white border border-outline-subtle text-on-surface font-label text-label-micro items-center gap-1.5 hover:bg-secondary active:scale-[0.97] transition-transform duration-press"
      >
        <MapPin className="w-3.5 h-3.5 text-live-green" aria-hidden="true" />
        <span>{activeZone.shortLabel}</span>
      </button>

      <button
        type="button"
        onClick={onCycleRole}
        title="Preview Phase 0 industrial role badge"
        className={`h-9 px-3 rounded-full border font-label text-label-micro inline-flex items-center gap-1.5 active:scale-[0.97] transition-transform duration-press ${activeRoleBadgeTone}`}
      >
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden md:inline">Role Preview:</span>
        <span>{activeRoleLabel}</span>
      </button>
    </>
  );
}
