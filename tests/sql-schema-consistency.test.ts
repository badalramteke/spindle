import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT_DIR = process.cwd();
const SCHEMA_SQL_PATH = path.join(
  ROOT_DIR,
  'supabase',
  'migrations',
  '20261216000001_initial_schema.sql'
);
const STORAGE_SQL_PATH = path.join(
  ROOT_DIR,
  'supabase',
  'migrations',
  '20261216000002_storage_buckets.sql'
);
const SEED_SQL_PATH = path.join(ROOT_DIR, 'supabase', 'seed.sql');

const EXPECTED_TABLES = [
  'users',
  'factories',
  'dealers',
  'parts',
  'inventory',
  'requests',
  'quotes',
  'orders',
  'deliveries',
  'ratings',
  'alerts',
] as const;

describe('Supabase SQL schema, storage & seed static consistency', () => {
  const schemaSql = fs.readFileSync(SCHEMA_SQL_PATH, 'utf8');
  const storageSql = fs.readFileSync(STORAGE_SQL_PATH, 'utf8');
  const seedSql = fs.readFileSync(SEED_SQL_PATH, 'utf8');

  it('enables extensions schema, pg_trgm, postgis, calculate_distance_km, and is_admin()', () => {
    expect(schemaSql).toMatch(/CREATE\s+SCHEMA\s+IF\s+NOT\s+EXISTS\s+extensions/i);
    expect(schemaSql).toMatch(/CREATE\s+EXTENSION\s+IF\s+NOT\s+EXISTS\s+pg_trgm\s+WITH\s+SCHEMA\s+extensions/i);
    expect(schemaSql).toMatch(/CREATE\s+EXTENSION\s+IF\s+NOT\s+EXISTS\s+postgis\s+WITH\s+SCHEMA\s+extensions/i);
    expect(schemaSql).toMatch(/SET\s+search_path\s*=\s*public\s*,\s*extensions/i);
    expect(schemaSql).toMatch(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.calculate_distance_km\s*\(/i);
    expect(schemaSql).toMatch(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.is_admin\s*\(/i);
    expect(schemaSql).toMatch(/SECURITY\s+DEFINER/i);
  });

  it('defines all 11 canonical tables with ENABLE ROW LEVEL SECURITY and no invented tables', () => {
    const tableMatches = Array.from(
      schemaSql.matchAll(/CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+public\.([a-z_]+)/gi),
      (m) => m[1]
    );
    expect(new Set(tableMatches)).toEqual(new Set(EXPECTED_TABLES));
    expect(tableMatches).toHaveLength(11);

    for (const table of EXPECTED_TABLES) {
      const rlsRegex = new RegExp(
        `ALTER\\s+TABLE\\s+public\\.${table}\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`,
        'i'
      );
      expect(schemaSql).toMatch(rlsRegex);
    }

    expect(schemaSql).not.toMatch(/audit_logs/i);
  });

  it('creates required search, GIN trigram, and matching indexes', () => {
    expect(schemaSql).toMatch(/idx_parts_part_number_category/i);
    expect(schemaSql).toMatch(/idx_parts_name_compatible_trgm[\s\S]*USING\s+gin[\s\S]*gin_trgm_ops/i);
    expect(schemaSql).toMatch(/idx_inventory_dealer_status_verified/i);
    expect(schemaSql).toMatch(/idx_dealers_verification_lat_lng/i);
  });

  it('defines all 3 private storage buckets and storage.objects RLS policies', () => {
    for (const bucket of ['part-photos', 'delivery-proof', 'verification-docs']) {
      const bucketInsertRegex = new RegExp(
        `\\(\\s*'${bucket}'\\s*,\\s*'${bucket}'\\s*,\\s*false\\s*,`,
        'i'
      );
      expect(storageSql).toMatch(bucketInsertRegex);
    }

    expect(storageSql).toMatch(/ON\s+storage\.objects/i);
    expect(storageSql).toMatch(/part_photos_select_authenticated/i);
    expect(storageSql).toMatch(/delivery_proof_select_order_parties/i);
    expect(storageSql).toMatch(/verification_docs_select_owner_or_admin/i);
  });

  it('seeds 1 admin, 3 verified factories, 3 verified dealers (3 types), 1 pending dealer, and >= 25 parts/inventory rows', () => {
    expect(seedSql).toMatch(/ON\s+CONFLICT\s*\(\s*id\s*\)\s+DO\s+NOTHING/i);

    // 1 admin
    const adminMatches = seedSql.match(/'admin@spindle-midc\.in'/g) ?? [];
    expect(adminMatches.length).toBeGreaterThanOrEqual(1);

    // 3 verified factories
    const factoryIds = seedSql.match(/'22222222-2222-4222-8222-2222222222\d{2}'/g) ?? [];
    expect(new Set(factoryIds).size).toBe(3);

    // 3 verified dealers covering dealer, workshop, factory_surplus + 1 pending dealer
    const dealerIds = seedSql.match(/'33333333-3333-4333-8333-3333333333\d{2}'/g) ?? [];
    expect(new Set(dealerIds).size).toBe(4);
    expect(seedSql).toMatch(/'dealer'/);
    expect(seedSql).toMatch(/'workshop'/);
    expect(seedSql).toMatch(/'factory_surplus'/);
    expect(seedSql).toMatch(/'pending'/);

    // >= 25 parts and >= 25 inventory rows
    const partIds = seedSql.match(/'44444444-4444-4444-8444-4444444444\d{2}'/g) ?? [];
    expect(new Set(partIds).size).toBeGreaterThanOrEqual(25);

    const inventoryIds = seedSql.match(/'55555555-5555-4555-8555-5555555555\d{2}'/g) ?? [];
    expect(new Set(inventoryIds).size).toBeGreaterThanOrEqual(25);

    // Must not seed future-phase workflow tables (requests, quotes, orders, deliveries, ratings, alerts)
    expect(seedSql).not.toMatch(/INSERT\s+INTO\s+public\.(requests|quotes|orders|deliveries|ratings|alerts)/i);
  });
});
