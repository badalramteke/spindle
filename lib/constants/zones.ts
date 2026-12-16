export const HINGNA_ZONE_IDS = [
  'hingna_phase_1',
  'hingna_phase_2',
  'hingna_road',
  'electronics_zone',
  'lokmanya_nagar',
] as const;

export type HingnaZoneId = (typeof HINGNA_ZONE_IDS)[number];

export interface HingnaZonePreset {
  id: HingnaZoneId;
  label: string;
  shortLabel: string;
  clusterFocus: string;
  lat: number;
  lng: number;
}

export const HINGNA_ZONES: readonly HingnaZonePreset[] = [
  {
    id: 'hingna_phase_1',
    label: 'Hingna MIDC Phase I',
    shortLabel: 'Phase I',
    clusterFocus: 'CNC, Engineering, Foundries & Auto-Ancillaries',
    lat: 21.1128,
    lng: 78.9964,
  },
  {
    id: 'hingna_phase_2',
    label: 'Hingna MIDC Phase II',
    shortLabel: 'Phase II',
    clusterFocus: 'Precision Machining, Pressing & Packaging Lines',
    lat: 21.1035,
    lng: 78.9832,
  },
  {
    id: 'hingna_road',
    label: 'Hingna Road / Industrial Belt',
    shortLabel: 'Hingna Road',
    clusterFocus: 'Bearings, Mill Stores & Hardware Dealers',
    lat: 21.1214,
    lng: 79.0156,
  },
  {
    id: 'electronics_zone',
    label: 'Electronics Zone & Wadi Border',
    shortLabel: 'Electronics Zone',
    clusterFocus: 'Proximity Sensors, PLCs, Switchgear & Motors',
    lat: 21.1286,
    lng: 79.0018,
  },
  {
    id: 'lokmanya_nagar',
    label: 'Lokmanya Nagar',
    shortLabel: 'Lokmanya Nagar',
    clusterFocus: 'Hydraulics, Pneumatics & Repair Workshops',
    lat: 21.1162,
    lng: 79.0241,
  },
] as const;

export const HINGNA_ZONE_MAP: Readonly<Record<HingnaZoneId, HingnaZonePreset>> = {
  hingna_phase_1: HINGNA_ZONES[0],
  hingna_phase_2: HINGNA_ZONES[1],
  hingna_road: HINGNA_ZONES[2],
  electronics_zone: HINGNA_ZONES[3],
  lokmanya_nagar: HINGNA_ZONES[4],
} as const;
