import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  computeQuoteTotal,
  rankConfirmedQuotes,
  type ConfirmedQuoteRecord,
} from '@/lib/quotes/rankQuotes';

const ROOT_DIR = process.cwd();

function makeQuote(overrides: Partial<ConfirmedQuoteRecord>): ConfirmedQuoteRecord {
  return {
    id: 'quote-1',
    request_id: 'req-1',
    dealer_id: 'dealer-1',
    inventory_id: 'inv-1',
    quantity: 4,
    price: 350,
    condition: 'new_oem',
    estimated_delivery_time: 25,
    delivery_fee: 60,
    distance_km: 2.1,
    notes: null,
    photo_url: null,
    status: 'confirmed',
    confirmed_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    dealers: {
      id: 'dealer-1',
      business_name: 'Mahalaxmi Bearings',
      supplier_type: 'dealer',
      zone: 'hingna_road',
      rating: 4.6,
      rating_count: 14,
      phone: '+91-98230-30001',
    },
    ...overrides,
  };
}

describe('Phase 5 Quotes & Atomic Order Reservation', () => {
  it('computes server-aligned quote totals accurately', () => {
    expect(computeQuoteTotal({ price: 320.5, quantity: 2, delivery_fee: 60 })).toBe(701);
    expect(computeQuoteTotal({ price: 199.99, quantity: 3, delivery_fee: 0 })).toBe(599.97);
  });

  it('locks critical quotes strictly to Rule 6 (full qty -> shortest ETA -> lowest price)', () => {
    const quotes = [
      makeQuote({ id: 'partial-fast-cheap', quantity: 2, estimated_delivery_time: 10, price: 100 }),
      makeQuote({ id: 'full-slow-cheap', quantity: 5, estimated_delivery_time: 40, price: 150 }),
      makeQuote({ id: 'full-fast-expensive', quantity: 4, estimated_delivery_time: 20, price: 500 }),
      makeQuote({ id: 'full-fast-cheaper', quantity: 4, estimated_delivery_time: 20, price: 300 }),
    ];

    // Even if sortMode is 'price', critical requests enforce Rule 6
    const ranked = rankConfirmedQuotes(quotes, 4, 'critical', 'price');
    expect(ranked.map((q) => q.id)).toEqual([
      'full-fast-cheaper',
      'full-fast-expensive',
      'full-slow-cheap',
      'partial-fast-cheap',
    ]);
  });

  it('allows price and rating sorting on normal urgency quotes', () => {
    const quotes = [
      makeQuote({
        id: 'expensive-top-rated',
        price: 500,
        delivery_fee: 50,
        dealers: { ...makeQuote({}).dealers!, rating: 4.9 },
      }),
      makeQuote({
        id: 'cheap-mid-rated',
        price: 200,
        delivery_fee: 40,
        dealers: { ...makeQuote({}).dealers!, rating: 4.2 },
      }),
    ];

    expect(rankConfirmedQuotes(quotes, 2, 'normal', 'price').map((q) => q.id)).toEqual([
      'cheap-mid-rated',
      'expensive-top-rated',
    ]);
    expect(rankConfirmedQuotes(quotes, 2, 'normal', 'rating').map((q) => q.id)).toEqual([
      'expensive-top-rated',
      'cheap-mid-rated',
    ]);
  });

  it('validates Phase 5 SQL migration (RPCs, FOR UPDATE locks, Rule 3, OTP, no new tables)', () => {
    const sql = fs.readFileSync(
      path.join(
        ROOT_DIR,
        'supabase',
        'migrations',
        '20261216000007_phase5_quotes_and_orders.sql'
      ),
      'utf8'
    );

    expect(sql).toMatch(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.submit_supplier_quote/i);
    expect(sql).toMatch(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.reserve_order_atomic/i);
    expect(sql).toMatch(/FOR\s+UPDATE/i);
    expect(sql).toMatch(/v_quote\.status\s*<>\s*'confirmed'/i);
    expect(sql).toMatch(/reserved_quantity\s*=\s*reserved_quantity\s*\+\s*v_quote\.quantity/i);
    expect(sql).toMatch(/handover_otp/i);
    expect(sql).toMatch(/SET\s+status\s*=\s*'expired'/i);
    expect(sql).toMatch(/NOTIFY\s+pgrst,\s*'reload schema'/i);
    expect(sql).not.toMatch(/CREATE\s+TABLE/i);
  });

  it('guards Phase 5 Edge Functions with JWT auth and Zod validation', () => {
    for (const fnName of ['request-quotes', 'orders']) {
      const src = fs.readFileSync(
        path.join(ROOT_DIR, 'supabase', 'functions', fnName, 'index.ts'),
        'utf8'
      );
      expect(src).toContain('requireAuthenticatedUser');
      expect(src).toContain('safeParse');
    }
  });
});
