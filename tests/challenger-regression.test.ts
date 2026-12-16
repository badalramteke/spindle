import { describe, expect, it, afterEach } from 'vitest';
import { selectPorterVehicleType } from '@/lib/constants';
import {
  checkSupabaseHealth,
  getSupabaseClient,
  isSupabaseConfigured,
} from '@/lib/supabaseClient';
import {
  confirmInventorySchema,
  confirmReceiptSchema,
  createInventorySchema,
  createOrderSchema,
  createQuoteSchema,
  createRatingSchema,
  createRequestSchema,
  dealerOnboardingSchema,
  factoryOnboardingSchema,
  partPayloadSchema,
  bulkInventoryImportSchema,
  updateDeliveryStatusSchema,
} from '@/lib/validators';

const VALID_UUID = '11111111-1111-4111-8111-111111111101';

describe('Gate 2 Challenger — Boundary & Edge-Case Regressions', () => {
  const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  afterEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = originalUrl;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = originalKey;
  });

  describe('lib/validators.ts — numeric & datetime boundaries', () => {
    it('rejects Infinity on inventory price, quote price/delivery_fee, and part weight_kg', () => {
      expect(
        createInventorySchema.safeParse({
          part_id: VALID_UUID,
          quantity: 5,
          condition: 'new_oem',
          price: Infinity,
        }).success
      ).toBe(false);

      expect(
        bulkInventoryImportSchema.safeParse({
          items: [
            {
              part_name: 'SKF 6205-2RS',
              category: 'Bearings',
              quantity: 5,
              price: Infinity,
              condition: 'new_oem',
            },
          ],
        }).success
      ).toBe(false);

      expect(confirmInventorySchema.safeParse({ price: Infinity }).success).toBe(false);

      expect(
        createQuoteSchema.safeParse({
          quantity: 1,
          price: Infinity,
          condition: 'new_oem',
          estimated_delivery_time: 20,
          delivery_fee: Infinity,
        }).success
      ).toBe(false);

      expect(
        partPayloadSchema.safeParse({
          name: 'Deep Groove Bearing',
          category: 'Bearings',
          weight_kg: Infinity,
        }).success
      ).toBe(false);
    });

    it('accepts IST (+05:30) ISO-8601 offset datetimes in createRequestSchema.required_by', () => {
      const res = createRequestSchema.safeParse({
        description: 'SKF 6205-2RS urgent bearing',
        quantity: 2,
        urgency: 'critical',
        required_by: '2026-12-20T12:00:00+05:30',
      });
      expect(res.success).toBe(true);
    });

    it('rejects NaN, -Infinity, -0 positive quantities, floats, whitespace-only strings, and malformed UUIDs', () => {
      expect(
        createRequestSchema.safeParse({
          description: 'SKF 6205',
          quantity: NaN,
          urgency: 'critical',
        }).success
      ).toBe(false);

      expect(
        createRequestSchema.safeParse({
          description: 'SKF 6205',
          quantity: -0,
          urgency: 'critical',
        }).success
      ).toBe(false);

      expect(
        createRequestSchema.safeParse({
          description: 'SKF 6205',
          quantity: 1.5,
          urgency: 'critical',
        }).success
      ).toBe(false);

      expect(
        factoryOnboardingSchema.safeParse({
          name: '   ',
          address: 'Plot E-14, Hingna MIDC',
          zone: 'hingna_phase_1',
          latitude: 21.1128,
          longitude: 78.9964,
          contact_person: 'Rajesh',
          phone: '        ',
        }).success
      ).toBe(false);

      expect(
        dealerOnboardingSchema.safeParse({
          business_name: 'Valid Shop',
          supplier_type: 'dealer',
          address: 'Hingna Road',
          zone: 'hingna_road',
          latitude: NaN,
          longitude: 79.0156,
          phone: '9823010001',
        }).success
      ).toBe(false);

      expect(
        createOrderSchema.safeParse({
          request_id: "'; DROP TABLE orders;--",
          quote_id: VALID_UUID,
          payment_mode: 'upi_on_delivery',
        }).success
      ).toBe(false);

      expect(confirmReceiptSchema.safeParse({ handover_otp: '1234\n' }).success).toBe(false);
      expect(createRatingSchema.safeParse({ stars: 4.5 }).success).toBe(false);
      expect(updateDeliveryStatusSchema.safeParse({ status: 'requested' }).success).toBe(false);
    });
  });

  describe('lib/constants.ts — Porter weight boundaries', () => {
    it('classifies exact weight tier boundaries cleanly', () => {
      expect(selectPorterVehicleType(0.01)).toBe('two_wheeler');
      expect(selectPorterVehicleType(20)).toBe('two_wheeler');
      expect(selectPorterVehicleType(20.0001)).toBe('three_wheeler');
      expect(selectPorterVehicleType(500)).toBe('three_wheeler');
      expect(selectPorterVehicleType(500.0001)).toBe('mini_truck');
      expect(selectPorterVehicleType(750)).toBe('mini_truck');
    });
  });

  describe('lib/supabaseClient.ts — edge-case env values in non-browser Node', () => {
    it('handles ftp, empty, whitespace-padded, missing-key, and localhost URLs safely', async () => {
      process.env.NEXT_PUBLIC_SUPABASE_URL = 'ftp://example.supabase.co';
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
      expect(isSupabaseConfigured()).toBe(false);
      expect(getSupabaseClient()).toBeNull();

      process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://';
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';
      expect(isSupabaseConfigured()).toBe(false);

      process.env.NEXT_PUBLIC_SUPABASE_URL = '  http://localhost:54321  ';
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = '   ';
      expect(isSupabaseConfigured()).toBe(false);

      process.env.NEXT_PUBLIC_SUPABASE_URL = '  http://localhost:54321  ';
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = '  local-anon-key  ';
      expect(isSupabaseConfigured()).toBe(true);
      expect(getSupabaseClient()).not.toBeNull();

      process.env.NEXT_PUBLIC_SUPABASE_URL = '';
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = '';
      const health = await checkSupabaseHealth();
      expect(health.status).toBe('unconfigured');
      expect(health.configured).toBe(false);
    });
  });
});
