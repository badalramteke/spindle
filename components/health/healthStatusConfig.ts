import { Activity, AlertTriangle, CheckCircle2, Wrench, type LucideIcon } from 'lucide-react';
import type { SupabaseHealthResult } from '@/lib/supabaseClient';

export interface HealthVisualConfig {
  badgeLabel: string;
  badgeStyle: string;
  cardStyle: string;
  Icon: LucideIcon;
  iconTone: string;
}

const CHECKING_CONFIG: HealthVisualConfig = {
  badgeLabel: 'Checking Supabase...',
  badgeStyle: 'bg-secondary text-on-secondary border-outline-subtle',
  cardStyle: 'bg-surface-white border-outline-subtle',
  Icon: Activity,
  iconTone: 'text-slate-ink',
};

const HEALTH_CONFIG_MAP: Record<SupabaseHealthResult['status'], HealthVisualConfig> = {
  healthy: {
    badgeLabel: 'Connected & Healthy',
    badgeStyle: 'bg-mint-surface text-green-ink border-live-green/30',
    cardStyle: 'bg-surface-white border-live-green/35',
    Icon: CheckCircle2,
    iconTone: 'text-live-green',
  },
  unconfigured: {
    badgeLabel: 'Env Unconfigured',
    badgeStyle: 'bg-amber-surface text-on-surface border-amber-border',
    cardStyle: 'bg-amber-soft border-amber-border',
    Icon: Wrench,
    iconTone: 'text-on-surface',
  },
  error: {
    badgeLabel: 'Connection Error',
    badgeStyle: 'bg-blush-surface text-crimson-urgent border-blush-border',
    cardStyle: 'bg-blush-surface border-blush-border',
    Icon: AlertTriangle,
    iconTone: 'text-crimson-urgent',
  },
};

export function getHealthVisualConfig(
  health: SupabaseHealthResult | null,
  isChecking: boolean
): HealthVisualConfig {
  if (!health || isChecking) {
    return CHECKING_CONFIG;
  }
  return HEALTH_CONFIG_MAP[health.status];
}
