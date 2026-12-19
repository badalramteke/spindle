import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { guessCsvMapping, normalizeCsvRows } from '@/lib/inventory/csvParser';
import {
  computeStockStatus,
  formatRelativeVerifiedTime,
  getFreshnessMeta,
} from '@/lib/inventory/freshness';

const ROOT_DIR = process.cwd();

describe('Phase 2 Inventory Helpers, CSV Import & SQL Policies', () => {
  it('computes stock_status accurately from quantity and minimum_quantity', () => {
    expect(computeStockStatus(0, 1)).toBe('out_of_stock');
    expect(computeStockStatus(-1, 1)).toBe('out_of_stock');
    expect(computeStockStatus(1, 2)).toBe('low_stock');
    expect(computeStockStatus(2, 2)).toBe('low_stock');
    expect(computeStockStatus(10, 2)).toBe('in_stock');
  });

  it('classifies freshness thresholds into fresh (<=48h), check_needed (3-14d), and stale (15d+)', () => {
    const now = Date.parse('2026-12-19T12:00:00Z');
    expect(getFreshnessMeta('2026-12-19T10:00:00Z', now).level).toBe('fresh');
    expect(getFreshnessMeta('2026-12-17T12:00:00Z', now).level).toBe('fresh');
    expect(getFreshnessMeta('2026-12-14T12:00:00Z', now).level).toBe('check_needed');
    expect(getFreshnessMeta('2026-12-01T12:00:00Z', now).level).toBe('stale');
    expect(formatRelativeVerifiedTime('2026-12-19T11:45:00Z', now)).toBe('15m ago');
  });

  it('maps messy CSV headers and separates valid rows from invalid/skipped rows', () => {
    const headers = ['Item Description', 'SKU Code', 'Make', 'Group', 'Stock Qty', 'Rate (INR)', 'State'];
    const mapping = guessCsvMapping(headers);
    expect(mapping.part_name).toBe('Item Description');
    expect(mapping.part_number).toBe('SKU Code');
    expect(mapping.brand).toBe('Make');
    expect(mapping.quantity).toBe('Stock Qty');
    expect(mapping.price).toBe('Rate (INR)');

    const parsed = normalizeCsvRows(
      [
        {
          'Item Description': 'SKF 6205-2RS Bearing',
          'SKU Code': '6205-2RS',
          Make: 'SKF',
          Group: 'Bearings',
          'Stock Qty': '12',
          'Rate (INR)': '₹340',
          State: 'OEM',
        },
        {
          'Item Description': '',
          'SKU Code': 'BAD-1',
          Make: 'Generic',
          Group: 'Other',
          'Stock Qty': '5',
          'Rate (INR)': '100',
          State: 'new',
        },
        {
          'Item Description': 'Negative Qty Part',
          'SKU Code': 'BAD-2',
          Make: 'Generic',
          Group: 'Belts',
          'Stock Qty': '-3',
          'Rate (INR)': '250',
          State: 'surplus',
        },
        {
          'Item Description': 'Rewound 5HP Motor',
          'SKU Code': 'MTR-5HP',
          Make: 'Crompton',
          Group: 'Motors',
          'Stock Qty': '1',
          'Rate (INR)': '12,500',
          State: 'Refurbished',
        },
      ],
      mapping
    );

    expect(parsed.valid).toHaveLength(2);
    expect(parsed.valid[0]).toMatchObject({
      part_name: 'SKF 6205-2RS Bearing',
      category: 'Bearings',
      quantity: 12,
      price: 340,
      condition: 'new_oem',
    });
    expect(parsed.valid[1]).toMatchObject({
      part_name: 'Rewound 5HP Motor',
      category: 'Motors',
      quantity: 1,
      price: 12500,
      condition: 'refurbished',
    });
    expect(parsed.skipped).toHaveLength(2);
  });

  it('allows supplier INSERT on public.parts while keeping UPDATE/DELETE admin-only', () => {
    const sql = fs.readFileSync(
      path.join(
        ROOT_DIR,
        'supabase',
        'migrations',
        '20261216000004_phase2_parts_insert_policy.sql'
      ),
      'utf8'
    );
    expect(sql).toMatch(/parts_insert_supplier_or_admin/i);
    expect(sql).toMatch(/FOR\s+INSERT/i);
    expect(sql).toMatch(/public\.dealers/i);
    expect(sql).not.toMatch(/FOR\s+UPDATE/i);
    expect(sql).not.toMatch(/FOR\s+DELETE/i);
  });

  it('guards Phase 2 inventory Edge Function with auth, ownership, and reserved_quantity checks', () => {
    const fn = fs.readFileSync(
      path.join(ROOT_DIR, 'supabase', 'functions', 'inventory', 'index.ts'),
      'utf8'
    );
    expect(fn).toContain('requireAuthenticatedUser');
    expect(fn).toContain(".eq('dealer_id', dealer.id)");
    expect(fn).toContain('reserved_quantity');
    expect(fn).toContain('last_verified_at');
  });
});
