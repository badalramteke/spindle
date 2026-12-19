import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { canCancelRequest, sortRequestsByUrgency } from '@/lib/api/requests';
import { PART_CATEGORIES } from '@/lib/constants';
import { CATEGORY_PART_IMAGES, getCategoryPartImage } from '@/lib/parts/partImages';

const ROOT_DIR = process.cwd();

describe('Phase 3 Factory Requests, Urgency Sorting & Part Images', () => {
  it('sorts critical requests first, then high, then normal (newest first within urgency)', () => {
    const sorted = sortRequestsByUrgency([
      { urgency: 'normal', created_at: '2026-12-19T12:00:00Z' },
      { urgency: 'high', created_at: '2026-12-19T10:00:00Z' },
      { urgency: 'critical', created_at: '2026-12-19T08:00:00Z' },
      { urgency: 'critical', created_at: '2026-12-19T11:00:00Z' },
      { urgency: 'high', created_at: '2026-12-19T11:30:00Z' },
    ]);

    expect(sorted.map((r) => `${r.urgency}:${r.created_at}`)).toEqual([
      'critical:2026-12-19T11:00:00Z',
      'critical:2026-12-19T08:00:00Z',
      'high:2026-12-19T11:30:00Z',
      'high:2026-12-19T10:00:00Z',
      'normal:2026-12-19T12:00:00Z',
    ]);
  });

  it('allows cancellation only for open and quotes_received requests', () => {
    expect(canCancelRequest('open')).toBe(true);
    expect(canCancelRequest('quotes_received')).toBe(true);
    expect(canCancelRequest('reserved')).toBe(false);
    expect(canCancelRequest('in_delivery')).toBe(false);
    expect(canCancelRequest('completed')).toBe(false);
    expect(canCancelRequest('cancelled')).toBe(false);
  });

  it('maps every PartCategory to a local studio spare-part image path', () => {
    for (const category of PART_CATEGORIES) {
      expect(CATEGORY_PART_IMAGES[category]).toMatch(/^\/images\/parts\/[a-z]+\.jpg$/);
    }
    expect(getCategoryPartImage('Sensors')).toBe('/images/parts/sensors.jpg');
    expect(getCategoryPartImage(null)).toBe('/images/parts/bearings.jpg');
  });

  it('guards requests Edge Function with JWT auth, factory ownership, and requested_quantity mapping', () => {
    const fn = fs.readFileSync(
      path.join(ROOT_DIR, 'supabase', 'functions', 'requests', 'index.ts'),
      'utf8'
    );
    expect(fn).toContain('requireAuthenticatedUser');
    expect(fn).toContain('requested_quantity: parsed.data.quantity');
    expect(fn).toContain(".eq('factory_id', factoryId)");
    expect(fn).toContain("status: 'open'");
  });
});
