'use client';

import { useState, type ReactNode } from 'react';
import { ROLE_PREVIEWS } from '@/data/phase0PreviewData';
import { HINGNA_ZONES, type HingnaZoneId, type UserRole } from '@/lib/constants';
import { AppFooter } from './AppFooter';
import { HeaderNav } from './HeaderNav';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [selectedZoneId, setSelectedZoneId] = useState<HingnaZoneId>('hingna_phase_1');
  const [previewRole, setPreviewRole] = useState<UserRole>('factory_maintenance');

  const activeZone =
    HINGNA_ZONES.find((zone) => zone.id === selectedZoneId) ?? HINGNA_ZONES[0];
  const activeRole =
    ROLE_PREVIEWS.find((role) => role.id === previewRole) ?? ROLE_PREVIEWS[0];

  const cycleZone = () => {
    const idx = HINGNA_ZONES.findIndex((z) => z.id === selectedZoneId);
    setSelectedZoneId(HINGNA_ZONES[(idx + 1) % HINGNA_ZONES.length].id);
  };

  const cycleRolePreview = () => {
    const idx = ROLE_PREVIEWS.findIndex((r) => r.id === previewRole);
    setPreviewRole(ROLE_PREVIEWS[(idx + 1) % ROLE_PREVIEWS.length].id);
  };

  return (
    <div className="min-h-dvh flex flex-col bg-surface text-on-surface">
      <HeaderNav
        activeZone={activeZone}
        activeRoleLabel={activeRole.label}
        activeRoleBadgeTone={activeRole.badgeTone}
        onCycleZone={cycleZone}
        onCycleRole={cycleRolePreview}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        {children}
      </main>

      <AppFooter activeZoneLabel={activeZone.label} />
    </div>
  );
}
