import type { DeliveryStatus, DeliveryVehicleType } from '@/lib/constants';
import { PORTER_VEHICLE_TIERS } from '@/lib/constants';

export const DELIVERY_STEPS: ReadonlyArray<{
  status: Exclude<DeliveryStatus, 'cancelled'>;
  label: string;
  shortLabel: string;
}> = [
  { status: 'requested', label: 'Booking Requested', shortLabel: 'Requested' },
  { status: 'driver_assigned', label: 'Driver Assigned', shortLabel: 'Assigned' },
  { status: 'picked_up', label: 'Picked Up', shortLabel: 'Picked Up' },
  { status: 'in_transit', label: 'In Transit', shortLabel: 'In Transit' },
  { status: 'delivered', label: 'Delivered at Gate', shortLabel: 'Delivered' },
] as const;

export const DELIVERY_STATUS_LABELS: Readonly<Record<DeliveryStatus, string>> = {
  requested: 'Booking Requested',
  driver_assigned: 'Driver Assigned',
  picked_up: 'Picked Up from Supplier',
  in_transit: 'In Transit to Factory',
  delivered: 'Delivered at Factory Gate',
  cancelled: 'Cancelled',
};

export const RATING_QUICK_TAGS = [
  'Fast Response',
  'Exact Part',
  'Good Packaging',
  'Accurate Stock',
  'Gate Ready',
] as const;

export function getDeliveryStepIndex(status: DeliveryStatus): number {
  const idx = DELIVERY_STEPS.findIndex((step) => step.status === status);
  return idx >= 0 ? idx : 0;
}

export function getNextDeliveryStatus(
  status: DeliveryStatus
): 'driver_assigned' | 'picked_up' | 'in_transit' | 'delivered' | null {
  switch (status) {
    case 'requested':
      return 'driver_assigned';
    case 'driver_assigned':
      return 'picked_up';
    case 'picked_up':
      return 'in_transit';
    case 'in_transit':
      return 'delivered';
    default:
      return null;
  }
}

export function computeShipmentWeightKg(unitWeightKg: number | null | undefined, quantity: number): number {
  const safeUnit = typeof unitWeightKg === 'number' && Number.isFinite(unitWeightKg) && unitWeightKg >= 0
    ? unitWeightKg
    : 1;
  return Number((safeUnit * Math.max(1, quantity)).toFixed(2));
}

export function buildPilotPickupCopyText(params: {
  orderRef: string;
  providerOrderId: string;
  vehicleType: DeliveryVehicleType;
  partName: string;
  quantity: number;
  pickupName: string;
  pickupAddress: string;
  pickupPhone: string;
  dropName: string;
  dropAddress: string;
  dropPhone: string;
}): string {
  const tier = PORTER_VEHICLE_TIERS[params.vehicleType]?.label ?? params.vehicleType;
  return [
    `Spindle Hingna MIDC Dispatch (${params.providerOrderId})`,
    `Order Ref: ${params.orderRef} | Vehicle: ${tier}`,
    `Item: ${params.partName} x ${params.quantity}`,
    `Pickup: ${params.pickupName} — ${params.pickupAddress} (${params.pickupPhone})`,
    `Drop: ${params.dropName} — ${params.dropAddress} (${params.dropPhone})`,
  ].join('\n');
}
