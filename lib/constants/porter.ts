import type { DeliveryVehicleType } from './enums';

export interface PorterVehicleTier {
  id: DeliveryVehicleType;
  label: string;
  maxKg: number | null;
  etaWindow: string;
  bestFor: string;
}

export const PORTER_VEHICLE_TIERS: Readonly<Record<DeliveryVehicleType, PorterVehicleTier>> = {
  two_wheeler: {
    id: 'two_wheeler',
    label: 'Porter 2-Wheeler',
    maxKg: 20,
    etaWindow: '15–30 mins',
    bestFor: 'Bearings, sensors, V-belts, valves & seals',
  },
  three_wheeler: {
    id: 'three_wheeler',
    label: 'Porter 3-Wheeler / E-Loader',
    maxKg: 500,
    etaWindow: '25–45 mins',
    bestFor: 'Electric motors, hydraulic pumps & bulk spares',
  },
  mini_truck: {
    id: 'mini_truck',
    label: 'Porter Mini-Truck (Tata Ace)',
    maxKg: 750,
    etaWindow: '35–60 mins',
    bestFor: 'Heavy machine assemblies, gearboxes & dies',
  },
  self_pickup: {
    id: 'self_pickup',
    label: 'Factory Self-Pickup Runner',
    maxKg: null,
    etaWindow: 'Immediate gate handover',
    bestFor: 'Walk-in or plant runner pickup within 1 km',
  },
} as const;

export const FRESHNESS_THRESHOLDS_HOURS = {
  freshMaxHours: 48,
  checkNeededMaxHours: 336, // 14 days
} as const;

export const STORAGE_BUCKETS = {
  PART_PHOTOS: 'part-photos',
  DELIVERY_PROOF: 'delivery-proof',
  VERIFICATION_DOCS: 'verification-docs',
} as const;

/**
 * Selects the recommended Nagpur Porter vehicle tier from total shipment weight (kg).
 */
export function selectPorterVehicleType(
  totalWeightKg: number
): 'two_wheeler' | 'three_wheeler' | 'mini_truck' {
  if (!Number.isFinite(totalWeightKg) || totalWeightKg <= 20) {
    return 'two_wheeler';
  }
  if (totalWeightKg <= 500) {
    return 'three_wheeler';
  }
  return 'mini_truck';
}
