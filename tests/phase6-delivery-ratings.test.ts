import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { selectPorterVehicleType } from '@/lib/constants';
import {
  buildPilotPickupCopyText,
  computeShipmentWeightKg,
  getDeliveryStepIndex,
  getNextDeliveryStatus,
} from '@/lib/delivery/porterMeta';

const ROOT_DIR = process.cwd();

describe('Phase 6 Porter Delivery, Receipt Confirmation & Ratings', () => {
  it('auto-selects Nagpur Porter vehicle tiers strictly from shipment weight', () => {
    // 0.2 kg bearing -> two_wheeler
    expect(computeShipmentWeightKg(0.1, 2)).toBe(0.2);
    expect(selectPorterVehicleType(computeShipmentWeightKg(0.1, 2))).toBe('two_wheeler');
    expect(selectPorterVehicleType(20)).toBe('two_wheeler');

    // 38 kg motor -> three_wheeler
    expect(computeShipmentWeightKg(38, 1)).toBe(38);
    expect(selectPorterVehicleType(computeShipmentWeightKg(38, 1))).toBe('three_wheeler');
    expect(selectPorterVehicleType(500)).toBe('three_wheeler');

    // > 500 kg heavy assembly -> mini_truck
    expect(selectPorterVehicleType(650)).toBe('mini_truck');
  });

  it('tracks 5-step delivery progression cleanly and builds pilot dispatch text', () => {
    expect(getDeliveryStepIndex('requested')).toBe(0);
    expect(getDeliveryStepIndex('delivered')).toBe(4);
    expect(getNextDeliveryStatus('requested')).toBe('driver_assigned');
    expect(getNextDeliveryStatus('driver_assigned')).toBe('picked_up');
    expect(getNextDeliveryStatus('picked_up')).toBe('in_transit');
    expect(getNextDeliveryStatus('in_transit')).toBe('delivered');
    expect(getNextDeliveryStatus('delivered')).toBeNull();

    const copy = buildPilotPickupCopyText({
      orderRef: 'ORD12345',
      providerOrderId: 'PLT-ORD12345',
      vehicleType: 'two_wheeler',
      partName: 'SKF 6205-2RS',
      quantity: 2,
      pickupName: 'Mahalaxmi Bearings',
      pickupAddress: 'Hingna Road',
      pickupPhone: '+91-98230-30001',
      dropName: 'Vidarbha Precision Gears',
      dropAddress: 'Plot E-12, Hingna MIDC Phase I',
      dropPhone: '+91-98230-10001',
    });
    expect(copy).toContain('PLT-ORD12345');
    expect(copy).toContain('Porter 2-Wheeler');
    expect(copy).toContain('SKF 6205-2RS x 2');
  });

  it('validates Phase 6 SQL migration (Realtime, RPCs, OTP deduction, rating recalc, no new tables)', () => {
    const sql = fs.readFileSync(
      path.join(
        ROOT_DIR,
        'supabase',
        'migrations',
        '20261216000008_phase6_delivery_receipt_ratings.sql'
      ),
      'utf8'
    );

    expect(sql).toMatch(/ALTER\s+PUBLICATION\s+supabase_realtime\s+ADD\s+TABLE\s+public\.deliveries/i);
    expect(sql).toMatch(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.create_order_delivery/i);
    expect(sql).toMatch(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.update_delivery_status_pilot/i);
    expect(sql).toMatch(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.confirm_order_receipt/i);
    expect(sql).toMatch(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.submit_order_rating/i);
    expect(sql).toMatch(/FOR\s+UPDATE/i);
    expect(sql).toMatch(/PLT-/);
    expect(sql).toMatch(/handover_otp/i);
    expect(sql).toMatch(/AVG\(stars\)/i);
    expect(sql).toMatch(/NOTIFY\s+pgrst,\s*'reload schema'/i);
    expect(sql).not.toMatch(/CREATE\s+TABLE/i);
  });

  it('guards Phase 6 Edge Functions with auth, HMAC webhook verification, and Zod validation', () => {
    const deliveriesFn = fs.readFileSync(
      path.join(ROOT_DIR, 'supabase', 'functions', 'deliveries', 'index.ts'),
      'utf8'
    );
    expect(deliveriesFn).toContain('requireAuthenticatedUser');
    expect(deliveriesFn).toContain('PORTER_API_KEY');
    expect(deliveriesFn).toContain('safeParse');

    const webhookFn = fs.readFileSync(
      path.join(ROOT_DIR, 'supabase', 'functions', 'webhooks-porter', 'index.ts'),
      'utf8'
    );
    expect(webhookFn).toContain('X-Porter-Signature');
    expect(webhookFn).toContain('PORTER_WEBHOOK_SECRET');
    expect(webhookFn).toContain('HMAC');
    expect(webhookFn).toContain('timingSafeEqualHex');

    const ordersFn = fs.readFileSync(
      path.join(ROOT_DIR, 'supabase', 'functions', 'orders', 'index.ts'),
      'utf8'
    );
    expect(ordersFn).toContain('confirm-receipt');
    expect(ordersFn).toContain('rating');
  });
});
