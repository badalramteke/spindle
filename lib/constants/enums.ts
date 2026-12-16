export const USER_ROLES = [
  'factory_maintenance',
  'factory_procurement',
  'dealer',
  'workshop',
  'admin',
] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const SUPPLIER_TYPES = ['dealer', 'workshop', 'factory_surplus'] as const;
export type SupplierType = (typeof SUPPLIER_TYPES)[number];

export const VERIFICATION_STATUSES = ['pending', 'verified', 'rejected'] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const PART_CATEGORIES = [
  'Bearings',
  'Belts',
  'Sensors',
  'Valves',
  'Hydraulics',
  'Motors',
  'Fasteners',
  'Electricals',
  'Other',
] as const;
export type PartCategory = (typeof PART_CATEGORIES)[number];

export const PART_CONDITIONS = [
  'new_oem',
  'new_aftermarket',
  'surplus_unused',
  'refurbished',
] as const;
export type PartCondition = (typeof PART_CONDITIONS)[number];

export const STOCK_STATUSES = ['in_stock', 'low_stock', 'out_of_stock'] as const;
export type StockStatus = (typeof STOCK_STATUSES)[number];

export const REQUEST_URGENCIES = ['critical', 'high', 'normal'] as const;
export type RequestUrgency = (typeof REQUEST_URGENCIES)[number];

export const REQUEST_STATUSES = [
  'open',
  'quotes_received',
  'reserved',
  'in_delivery',
  'completed',
  'cancelled',
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const QUOTE_STATUSES = [
  'pending',
  'confirmed',
  'declined',
  'selected',
  'expired',
] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export const ORDER_STATUSES = [
  'reserved',
  'in_delivery',
  'delivered',
  'receipt_confirmed',
  'cancelled',
  'disputed',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_MODES = [
  'upi_on_delivery',
  'cash_on_delivery',
  'b2b_credit',
] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export const DELIVERY_PROVIDERS = ['porter', 'self_pickup'] as const;
export type DeliveryProvider = (typeof DELIVERY_PROVIDERS)[number];

export const DELIVERY_STATUSES = [
  'requested',
  'driver_assigned',
  'picked_up',
  'in_transit',
  'delivered',
  'cancelled',
] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

export const DELIVERY_VEHICLE_TYPES = [
  'two_wheeler',
  'three_wheeler',
  'mini_truck',
  'self_pickup',
] as const;
export type DeliveryVehicleType = (typeof DELIVERY_VEHICLE_TYPES)[number];

export const ALERT_TYPES = [
  'urgent_request',
  'quote_confirmed',
  'order_reserved',
  'delivery_update',
  'verification_status',
] as const;
export type AlertType = (typeof ALERT_TYPES)[number];

export const ALERT_CHANNELS = ['in_app', 'email'] as const;
export type AlertChannel = (typeof ALERT_CHANNELS)[number];
