import { describe, expect, it } from 'vitest';
import {
  ALERT_CHANNELS,
  ALERT_TYPES,
  DELIVERY_PROVIDERS,
  DELIVERY_STATUSES,
  DELIVERY_VEHICLE_TYPES,
  FRESHNESS_THRESHOLDS_HOURS,
  HINGNA_ZONES,
  HINGNA_ZONE_IDS,
  HINGNA_ZONE_MAP,
  ORDER_STATUSES,
  PART_CATEGORIES,
  PART_CONDITIONS,
  PAYMENT_MODES,
  PORTER_VEHICLE_TIERS,
  QUOTE_STATUSES,
  REQUEST_STATUSES,
  REQUEST_URGENCIES,
  STOCK_STATUSES,
  STORAGE_BUCKETS,
  SUPPLIER_TYPES,
  USER_ROLES,
  VERIFICATION_STATUSES,
  selectPorterVehicleType,
} from '@/lib/constants';
import {
  adminVerificationActionSchema,
  bulkInventoryImportSchema,
  confirmInventorySchema,
  confirmReceiptSchema,
  createDeliverySchema,
  createInventorySchema,
  createOrderSchema,
  createQuoteSchema,
  createRatingSchema,
  createRequestSchema,
  dealerOnboardingSchema,
  factoryOnboardingSchema,
  partPayloadSchema,
  updateDeliveryStatusSchema,
} from '@/lib/validators';

const VALID_UUID = '11111111-1111-4111-8111-111111111101';
const VALID_UUID_2 = '22222222-2222-4222-8222-222222222202';

describe('Hingna MIDC zones & DB enum constants', () => {
  it('defines all 5 Hingna MIDC zones with Nagpur coordinates', () => {
    expect(HINGNA_ZONE_IDS).toEqual([
      'hingna_phase_1',
      'hingna_phase_2',
      'hingna_road',
      'electronics_zone',
      'lokmanya_nagar',
    ]);
    expect(HINGNA_ZONES).toHaveLength(5);

    const expectedCoords = {
      hingna_phase_1: { lat: 21.1128, lng: 78.9964 },
      hingna_phase_2: { lat: 21.1035, lng: 78.9832 },
      hingna_road: { lat: 21.1214, lng: 79.0156 },
      electronics_zone: { lat: 21.1286, lng: 79.0018 },
      lokmanya_nagar: { lat: 21.1162, lng: 79.0241 },
    } as const;

    for (const zone of HINGNA_ZONES) {
      expect(zone.label.length).toBeGreaterThan(3);
      expect(zone.lat).toBeCloseTo(expectedCoords[zone.id].lat, 4);
      expect(zone.lng).toBeCloseTo(expectedCoords[zone.id].lng, 4);
      expect(HINGNA_ZONE_MAP[zone.id]).toEqual(zone);
    }
  });

  it('matches all DB enum arrays from Files/DATABASE_SCHEMA.md', () => {
    expect(USER_ROLES).toEqual([
      'factory_maintenance',
      'factory_procurement',
      'dealer',
      'workshop',
      'admin',
    ]);
    expect(SUPPLIER_TYPES).toEqual(['dealer', 'workshop', 'factory_surplus']);
    expect(VERIFICATION_STATUSES).toEqual(['pending', 'verified', 'rejected']);
    expect(PART_CATEGORIES).toEqual([
      'Bearings',
      'Belts',
      'Sensors',
      'Valves',
      'Hydraulics',
      'Motors',
      'Fasteners',
      'Electricals',
      'Other',
    ]);
    expect(PART_CONDITIONS).toEqual([
      'new_oem',
      'new_aftermarket',
      'surplus_unused',
      'refurbished',
    ]);
    expect(STOCK_STATUSES).toEqual(['in_stock', 'low_stock', 'out_of_stock']);
    expect(REQUEST_URGENCIES).toEqual(['critical', 'high', 'normal']);
    expect(REQUEST_STATUSES).toEqual([
      'open',
      'quotes_received',
      'reserved',
      'in_delivery',
      'completed',
      'cancelled',
    ]);
    expect(QUOTE_STATUSES).toEqual([
      'pending',
      'confirmed',
      'declined',
      'selected',
      'expired',
    ]);
    expect(ORDER_STATUSES).toEqual([
      'reserved',
      'in_delivery',
      'delivered',
      'receipt_confirmed',
      'cancelled',
      'disputed',
    ]);
    expect(PAYMENT_MODES).toEqual([
      'upi_on_delivery',
      'cash_on_delivery',
      'b2b_credit',
    ]);
    expect(DELIVERY_PROVIDERS).toEqual(['porter', 'self_pickup']);
    expect(DELIVERY_STATUSES).toEqual([
      'requested',
      'driver_assigned',
      'picked_up',
      'in_transit',
      'delivered',
      'cancelled',
    ]);
    expect(DELIVERY_VEHICLE_TYPES).toEqual([
      'two_wheeler',
      'three_wheeler',
      'mini_truck',
      'self_pickup',
    ]);
    expect(ALERT_TYPES).toEqual([
      'urgent_request',
      'quote_confirmed',
      'order_reserved',
      'delivery_update',
      'verification_status',
    ]);
    expect(ALERT_CHANNELS).toEqual(['in_app', 'email']);
    expect(FRESHNESS_THRESHOLDS_HOURS).toEqual({
      freshMaxHours: 48,
      checkNeededMaxHours: 336,
    });
    expect(STORAGE_BUCKETS).toEqual({
      PART_PHOTOS: 'part-photos',
      DELIVERY_PROOF: 'delivery-proof',
      VERIFICATION_DOCS: 'verification-docs',
    });
  });

  it('defines Nagpur Porter vehicle tiers and selects tier accurately on weight boundaries', () => {
    expect(PORTER_VEHICLE_TIERS.two_wheeler.maxKg).toBe(20);
    expect(PORTER_VEHICLE_TIERS.three_wheeler.maxKg).toBe(500);
    expect(PORTER_VEHICLE_TIERS.mini_truck.maxKg).toBe(750);
    expect(PORTER_VEHICLE_TIERS.self_pickup.maxKg).toBeNull();

    const cases: Array<[number, 'two_wheeler' | 'three_wheeler' | 'mini_truck']> = [
      [0, 'two_wheeler'],
      [0.13, 'two_wheeler'],
      [20, 'two_wheeler'],
      [20.01, 'three_wheeler'],
      [38, 'three_wheeler'],
      [500, 'three_wheeler'],
      [500.01, 'mini_truck'],
      [750, 'mini_truck'],
    ];

    for (const [weight, expectedTier] of cases) {
      expect(selectPorterVehicleType(weight)).toBe(expectedTier);
    }
  });
});

describe('Zod contract validators (lib/validators.ts)', () => {
  it('validates factoryOnboardingSchema & dealerOnboardingSchema & adminVerificationActionSchema', () => {
    expect(
      factoryOnboardingSchema.safeParse({
        name: 'Vidarbha Precision Gears',
        address: 'Plot E-14, MIDC Hingna Phase I',
        zone: 'hingna_phase_1',
        latitude: 21.1128,
        longitude: 78.9964,
        contact_person: 'Rajesh Deshmukh',
        phone: '+91-98230-20001',
        gst_number: '27AAACV4129K1Z4',
      }).success
    ).toBe(true);

    expect(
      factoryOnboardingSchema.safeParse({
        name: 'X',
        address: 'Plot',
        zone: 'invalid_zone',
        latitude: 95,
        longitude: 78.9964,
        contact_person: 'R',
        phone: '123',
      }).success
    ).toBe(false);

    expect(
      dealerOnboardingSchema.safeParse({
        business_name: 'Mahalaxmi Bearing & Mill Store',
        supplier_type: 'dealer',
        address: 'Shop 4, Hingna Road',
        zone: 'hingna_road',
        latitude: 21.1214,
        longitude: 79.0156,
        phone: '+91-98230-30001',
      }).success
    ).toBe(true);

    expect(
      dealerOnboardingSchema.safeParse({
        business_name: 'Bad Supplier',
        supplier_type: 'invalid_type',
        address: 'Shop 4, Hingna Road',
        zone: 'hingna_road',
        latitude: 21.1214,
        longitude: 79.0156,
        phone: '+91-98230-30001',
      }).success
    ).toBe(false);

    expect(
      adminVerificationActionSchema.safeParse({
        verification_status: 'verified',
      }).success
    ).toBe(true);
    expect(
      adminVerificationActionSchema.safeParse({
        verification_status: 'rejected',
        rejection_reason: 'GST document blurry',
      }).success
    ).toBe(true);
    expect(
      adminVerificationActionSchema.safeParse({
        verification_status: 'pending',
      }).success
    ).toBe(false);
  });

  it('validates createRequestSchema (valid catalog/free-text + invalid quantity/urgency)', () => {
    expect(
      createRequestSchema.safeParse({
        part_id: VALID_UUID,
        search_query: 'SKF 6205',
        category: 'Bearings',
        description: 'SKF 6205-2RS 25mm bore bearing needed urgently',
        machine_name: 'CNC Lathe #3',
        quantity: 2,
        urgency: 'critical',
        required_by: '2026-12-20T12:00:00Z',
      }).success
    ).toBe(true);

    expect(
      createRequestSchema.safeParse({
        part_id: null,
        description: '24V PNP proximity sensor M12',
        quantity: 1,
        urgency: 'high',
      }).success
    ).toBe(true);

    expect(
      createRequestSchema.safeParse({
        description: 'Valid description',
        quantity: 0,
        urgency: 'critical',
      }).success
    ).toBe(false);

    expect(
      createRequestSchema.safeParse({
        description: 'Valid description',
        quantity: -3,
        urgency: 'critical',
      }).success
    ).toBe(false);

    expect(
      createRequestSchema.safeParse({
        description: 'Valid description',
        quantity: 2,
        urgency: 'emergency_now',
      }).success
    ).toBe(false);
  });

  it('validates inventory schemas (create, bulk import with part_name, confirm)', () => {
    expect(
      partPayloadSchema.safeParse({
        part_number: '6205-2RS',
        name: 'SKF 6205-2RS Bearing',
        brand: 'SKF',
        category: 'Bearings',
        weight_kg: 0.13,
      }).success
    ).toBe(true);

    expect(
      createInventorySchema.safeParse({
        part_id: VALID_UUID,
        quantity: 0,
        minimum_quantity: 2,
        condition: 'new_oem',
        price: 340,
      }).success
    ).toBe(true);

    expect(
      createInventorySchema.safeParse({
        quantity: 5,
        condition: 'new_oem',
        price: 340,
      }).success
    ).toBe(false);

    expect(
      createInventorySchema.safeParse({
        part_id: VALID_UUID,
        quantity: -1,
        condition: 'new_oem',
        price: 340,
      }).success
    ).toBe(false);

    expect(
      createInventorySchema.safeParse({
        part_id: VALID_UUID,
        quantity: 5,
        condition: 'new_oem',
        price: -10,
      }).success
    ).toBe(false);

    expect(
      bulkInventoryImportSchema.safeParse({
        items: [
          {
            part_name: 'Fenner B52 V-Belt',
            part_number: 'B52',
            brand: 'Fenner',
            category: 'Belts',
            quantity: 14,
            price: 420,
            condition: 'new_oem',
          },
        ],
      }).success
    ).toBe(true);

    // Must require part_name (not name) and non-empty items array
    expect(
      bulkInventoryImportSchema.safeParse({
        items: [
          {
            name: 'Fenner B52 V-Belt',
            category: 'Belts',
            quantity: 14,
            price: 420,
            condition: 'new_oem',
          },
        ],
      }).success
    ).toBe(false);

    expect(bulkInventoryImportSchema.safeParse({ items: [] }).success).toBe(false);

    expect(confirmInventorySchema.safeParse({}).success).toBe(true);
    expect(confirmInventorySchema.safeParse({ quantity: 8, price: 320 }).success).toBe(true);
    expect(confirmInventorySchema.safeParse({ quantity: -1 }).success).toBe(false);
    expect(confirmInventorySchema.safeParse({ price: -5 }).success).toBe(false);
  });

  it('validates quote, order, receipt OTP, rating, and delivery schemas', () => {
    expect(
      createQuoteSchema.safeParse({
        inventory_id: VALID_UUID,
        quantity: 2,
        price: 340,
        condition: 'new_oem',
        estimated_delivery_time: 25,
        delivery_fee: 60,
        notes: 'Ready at counter',
      }).success
    ).toBe(true);

    expect(
      createQuoteSchema.safeParse({
        quantity: 0,
        price: 340,
        condition: 'new_oem',
        estimated_delivery_time: 25,
      }).success
    ).toBe(false);

    expect(
      createQuoteSchema.safeParse({
        quantity: 2,
        price: -1,
        condition: 'new_oem',
        estimated_delivery_time: 25,
      }).success
    ).toBe(false);

    expect(
      createOrderSchema.safeParse({
        request_id: VALID_UUID,
        quote_id: VALID_UUID_2,
        payment_mode: 'upi_on_delivery',
      }).success
    ).toBe(true);

    expect(
      createOrderSchema.safeParse({
        request_id: 'not-a-uuid',
        quote_id: VALID_UUID_2,
        payment_mode: 'razorpay',
      }).success
    ).toBe(false);

    expect(confirmReceiptSchema.safeParse({ handover_otp: '4821' }).success).toBe(true);
    for (const badOtp of ['123', '12345', 'abcd', '48a1', '']) {
      expect(confirmReceiptSchema.safeParse({ handover_otp: badOtp }).success).toBe(false);
    }

    expect(
      createRatingSchema.safeParse({
        stars: 5,
        tags: ['Fast Response', 'Exact Part'],
        comment: 'Delivered in 25 mins',
      }).success
    ).toBe(true);
    expect(createRatingSchema.safeParse({ stars: 0 }).success).toBe(false);
    expect(createRatingSchema.safeParse({ stars: 6 }).success).toBe(false);
    expect(createRatingSchema.safeParse({ stars: 4.5 }).success).toBe(false);

    expect(
      createDeliverySchema.safeParse({
        order_id: VALID_UUID,
        provider: 'porter',
      }).success
    ).toBe(true);
    expect(
      createDeliverySchema.safeParse({
        order_id: VALID_UUID,
        provider: 'dunzo',
      }).success
    ).toBe(false);

    for (const status of ['driver_assigned', 'picked_up', 'in_transit', 'delivered']) {
      expect(updateDeliveryStatusSchema.safeParse({ status }).success).toBe(true);
    }
    for (const disallowedStatus of ['requested', 'cancelled', 'unknown']) {
      expect(
        updateDeliveryStatusSchema.safeParse({ status: disallowedStatus }).success
      ).toBe(false);
    }
  });
});
