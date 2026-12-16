import type { PartCategory, UserRole } from '@/lib/constants';

export const NAV_ITEMS = [
  { id: 'overview', href: '#overview', label: 'Cluster Live' },
  { id: 'health-check', href: '#health-check', label: 'Supabase Health' },
  { id: 'zones', href: '#zones', label: 'MIDC Zones' },
  { id: 'catalog-preview', href: '#catalog-preview', label: 'Seed Catalog' },
  { id: 'porter-tiers', href: '#porter-tiers', label: 'Porter Tiers' },
] as const;

export const ROLE_PREVIEWS: ReadonlyArray<{
  id: UserRole;
  label: string;
  badgeTone: string;
}> = [
  { id: 'factory_maintenance', label: 'Factory Maintenance', badgeTone: 'bg-blush-surface text-crimson-urgent border-blush-border' },
  { id: 'factory_procurement', label: 'Factory Procurement', badgeTone: 'bg-sand-surface text-on-surface border-amber-border' },
  { id: 'dealer', label: 'Spare-Part Dealer', badgeTone: 'bg-mint-surface text-green-ink border-live-green/30' },
  { id: 'workshop', label: 'Repair Workshop', badgeTone: 'bg-secondary text-on-secondary border-outline-subtle' },
  { id: 'admin', label: 'Cluster Admin', badgeTone: 'bg-primary text-on-primary border-primary' },
];

export const PHASE_0_ALERTS = [
  {
    id: 'alert-phase0-rls',
    title: 'Phase 0 RLS & Schema Baseline',
    detail: '11 PostgreSQL tables & 3 private/scoped storage buckets prepared.',
    time: 'Phase 0',
    unread: true,
  },
  {
    id: 'alert-phase0-realtime',
    title: 'Realtime Alerts Channel Ready',
    detail: 'Supabase Realtime subscription target: public.alerts (Phase 4 wire-up).',
    time: 'Standby',
    unread: true,
  },
] as const;

export interface SeedPartPreview {
  partNumber: string;
  name: string;
  brand: string;
  category: PartCategory;
  compatibleCodes: string;
  weightKg: number;
  priceInr: number;
  zoneLabel: string;
  supplierType: 'Dealer' | 'Workshop' | 'Factory Surplus';
  freshness: 'Fresh ≤ 48h' | 'Check Needed';
}

export const SAMPLE_PARTS_PREVIEW: readonly SeedPartPreview[] = [
  {
    partNumber: '6205-2RS',
    name: 'Deep Groove Ball Bearing 25mm Bore',
    brand: 'SKF',
    category: 'Bearings',
    compatibleCodes: 'FAG 6205-2RSR, NBC 6205',
    weightKg: 0.13,
    priceInr: 340,
    zoneLabel: 'Hingna Road',
    supplierType: 'Dealer',
    freshness: 'Fresh ≤ 48h',
  },
  {
    partNumber: 'E2B-M12KS04-WP-B1',
    name: 'Inductive Proximity Sensor 24V PNP',
    brand: 'Omron',
    category: 'Sensors',
    compatibleCodes: 'Autonics PR12-4DP, Sick IME12',
    weightKg: 0.08,
    priceInr: 1450,
    zoneLabel: 'Electronics Zone',
    supplierType: 'Dealer',
    freshness: 'Fresh ≤ 48h',
  },
  {
    partNumber: 'B52',
    name: 'Classic Wrapped V-Belt (1375mm Li)',
    brand: 'Fenner',
    category: 'Belts',
    compatibleCodes: 'Pix B52, Dunlop B52',
    weightKg: 0.25,
    priceInr: 420,
    zoneLabel: 'Hingna Road',
    supplierType: 'Dealer',
    freshness: 'Fresh ≤ 48h',
  },
  {
    partNumber: 'DSG-01-3C2-D24',
    name: 'Solenoid Directional Valve 24V DC',
    brand: 'Yuken',
    category: 'Valves',
    compatibleCodes: 'Rexroth 4WE6J, Polyhydron 4WE6',
    weightKg: 1.8,
    priceInr: 4800,
    zoneLabel: 'Phase I',
    supplierType: 'Factory Surplus',
    freshness: 'Check Needed',
  },
  {
    partNumber: 'ND112M-4P-5HP',
    name: '5HP 3-Phase Induction Motor (Rewound)',
    brand: 'Crompton',
    category: 'Motors',
    compatibleCodes: 'Siemens 1LE7 5HP, ABB M2BA 5HP',
    weightKg: 38.0,
    priceInr: 12500,
    zoneLabel: 'Phase I',
    supplierType: 'Workshop',
    freshness: 'Fresh ≤ 48h',
  },
] as const;

export const PHASE_0_READINESS = [
  {
    title: 'Static Export Next.js Shell',
    detail: 'App Router + Tailwind CSS v3 + Cloudflare Pages static output (out/).',
  },
  {
    title: 'Shared Contracts (lib/*)',
    detail: 'Nagpur Hingna MIDC 5-zone presets, DB enums, Zod schemas, and Porter weight matcher.',
  },
  {
    title: '11-Table PostgreSQL + RLS Baseline',
    detail: 'Defined in supabase/migrations/ with pg_trgm, Haversine helper & 3 storage buckets.',
  },
  {
    title: 'Hingna MIDC Seed Dataset',
    detail: '1 Admin, 3 Verified Factories, 3 Verified Suppliers + 1 Pending Dealer (Rule 1 test).',
  },
] as const;
