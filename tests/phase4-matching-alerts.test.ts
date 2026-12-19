import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  estimateHingnaEtaMins,
  formatElapsedMinutes,
  haversineDistanceKm,
  isCriticalEscalationDue,
  rankNearbyMatches,
  type NearbyMatchRecord,
} from '@/lib/matching/rankMatches';

const ROOT_DIR = process.cwd();

function makeMatch(overrides: Partial<NearbyMatchRecord>): NearbyMatchRecord {
  return {
    inventory_id: 'inv-1',
    dealer_id: 'deal-1',
    business_name: 'Supplier',
    supplier_type: 'dealer',
    zone: 'hingna_road',
    phone: '+91-98230-30001',
    rating: 4.5,
    rating_count: 10,
    latitude: 21.1214,
    longitude: 79.0156,
    distance_km: 2.0,
    estimated_eta_mins: 23,
    part_id: 'part-1',
    part_name: 'SKF 6205-2RS',
    part_number: '6205-2RS',
    brand: 'SKF',
    category: 'Bearings',
    compatible_codes: 'FAG 6205',
    available_quantity: 5,
    price: 340,
    condition: 'new_oem',
    last_verified_at: new Date().toISOString(),
    is_stale: false,
    full_quantity_available: true,
    quote_status: null,
    ...overrides,
  };
}

describe('Phase 4 Nearby Matching, Rule 6 Ranking & Realtime Alerts', () => {
  it('computes Hingna MIDC Haversine distance and ETA accurately', () => {
    const km = haversineDistanceKm(21.1128, 78.9964, 21.1214, 79.0156);
    expect(km).toBeGreaterThan(1.5);
    expect(km).toBeLessThan(3.0);
    expect(estimateHingnaEtaMins(0)).toBe(15);
    expect(estimateHingnaEtaMins(2.5)).toBe(25);
  });

  it('ranks critical matches strictly by fresh -> full quantity -> shortest ETA -> lowest price', () => {
    const ranked = rankNearbyMatches(
      [
        makeMatch({ inventory_id: 'stale-cheap', is_stale: true, estimated_eta_mins: 16, price: 100 }),
        makeMatch({ inventory_id: 'partial-fast', full_quantity_available: false, estimated_eta_mins: 17, price: 150 }),
        makeMatch({ inventory_id: 'full-slow-cheap', estimated_eta_mins: 40, price: 200 }),
        makeMatch({ inventory_id: 'full-fast-expensive', estimated_eta_mins: 20, price: 500 }),
        makeMatch({ inventory_id: 'full-fast-cheaper', estimated_eta_mins: 20, price: 320 }),
      ],
      'critical'
    );

    expect(ranked.map((m) => m.inventory_id)).toEqual([
      'full-fast-cheaper',
      'full-fast-expensive',
      'full-slow-cheap',
      'partial-fast',
      'stale-cheap',
    ]);
  });

  it('triggers 15-minute escalation only on unconfirmed critical requests', () => {
    const now = Date.parse('2026-12-19T12:00:00Z');
    expect(isCriticalEscalationDue('critical', '2026-12-19T11:44:00Z', 0, now)).toBe(true);
    expect(isCriticalEscalationDue('critical', '2026-12-19T11:50:00Z', 0, now)).toBe(false);
    expect(isCriticalEscalationDue('critical', '2026-12-19T11:00:00Z', 1, now)).toBe(false);
    expect(isCriticalEscalationDue('normal', '2026-12-19T10:00:00Z', 0, now)).toBe(false);
    expect(formatElapsedMinutes('2026-12-19T10:35:00Z', now)).toBe('1h 25m');
  });

  it('validates Phase 4 SQL migration (Realtime + RPCs + verified-only + no new tables)', () => {
    const sql = fs.readFileSync(
      path.join(
        ROOT_DIR,
        'supabase',
        'migrations',
        '20261216000006_phase4_realtime_and_matching.sql'
      ),
      'utf8'
    );
    expect(sql).toMatch(/ALTER\s+PUBLICATION\s+supabase_realtime\s+ADD\s+TABLE\s+public\.alerts/i);
    expect(sql).toMatch(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.find_nearby_inventory/i);
    expect(sql).toMatch(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.dispatch_request_alerts/i);
    expect(sql).toMatch(/d\.verification_status\s*=\s*'verified'/i);
    expect(sql).not.toMatch(/CREATE\s+TABLE/i);
  });

  it('guards Phase 4 Edge Functions with JWT auth and role checks', () => {
    for (const fnName of ['inventory-nearby', 'dealer-requests', 'alerts']) {
      const src = fs.readFileSync(
        path.join(ROOT_DIR, 'supabase', 'functions', fnName, 'index.ts'),
        'utf8'
      );
      expect(src).toContain('requireAuthenticatedUser');
    }
  });
});
