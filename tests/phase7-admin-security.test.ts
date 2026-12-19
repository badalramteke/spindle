import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildOrderAuditTimeline } from '@/lib/admin/auditTimeline';

const ROOT_DIR = process.cwd();

describe('Phase 7 Admin Verification, Disputes, Audit Trail & Security Guards', () => {
  it('assembles immutable order audit timeline in reverse-chronological order without audit_logs', () => {
    const events = buildOrderAuditTimeline({
      orderId: 'ord-123',
      requestCreatedAt: '2026-12-19T08:00:00Z',
      requestDescription: 'SKF 6205-2RS needed urgently',
      quoteConfirmedAt: '2026-12-19T08:05:00Z',
      orderCreatedAt: '2026-12-19T08:08:00Z',
      orderStatus: 'receipt_confirmed',
      pickupTime: '2026-12-19T08:15:00Z',
      deliveryTime: '2026-12-19T08:30:00Z',
      receiptConfirmedAt: '2026-12-19T08:35:00Z',
      alerts: [
        {
          id: 'al-1',
          type: 'order_reserved',
          title: 'Order Reserved',
          message: 'Prepare part',
          created_at: '2026-12-19T08:08:30Z',
        },
      ],
    });

    expect(events.length).toBe(7);
    expect(events[0].title).toContain('Receipt Confirmed');
    expect(events[events.length - 1].title).toBe('Request Created');
  });

  it('validates Phase 7 SQL migration (admin guards, stock release on cancel, zero new tables)', () => {
    const sql = fs.readFileSync(
      path.join(
        ROOT_DIR,
        'supabase',
        'migrations',
        '20261216000009_phase7_admin_and_disputes.sql'
      ),
      'utf8'
    );

    expect(sql).toMatch(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.admin_review_verification/i);
    expect(sql).toMatch(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.flag_order_dispute/i);
    expect(sql).toMatch(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.resolve_order_dispute/i);
    expect(sql).toMatch(/public\.is_admin\(\)/i);
    expect(sql).toMatch(/UPDATE\s+public\.users\s+SET\s+is_verified\s*=\s*true/i);
    expect(sql).toMatch(/reserved_quantity\s*-\s*v_order\.quantity/i);
    const sqlStatementsOnly = sql.replace(/--.*$/gm, '');
    expect(sqlStatementsOnly).not.toMatch(/CREATE\s+TABLE/i);
    expect(sqlStatementsOnly).not.toMatch(/audit_logs/i);
  });

  it('ensures every non-webhook Edge Function enforces JWT authentication', () => {
    const fnRoot = path.join(ROOT_DIR, 'supabase', 'functions');
    const dirs = fs
      .readdirSync(fnRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name !== '_shared')
      .map((d) => d.name);

    expect(dirs.length).toBeGreaterThanOrEqual(10);

    for (const dir of dirs) {
      const src = fs.readFileSync(path.join(fnRoot, dir, 'index.ts'), 'utf8');
      if (dir === 'webhooks-porter') {
        expect(src).toContain('X-Porter-Signature');
        expect(src).toContain('PORTER_WEBHOOK_SECRET');
      } else {
        expect(src, `${dir} must enforce requireAuthenticatedUser`).toContain(
          'requireAuthenticatedUser'
        );
      }
    }
  });

  it('confirms admin-verifications Edge Function enforces admin role check', () => {
    const src = fs.readFileSync(
      path.join(ROOT_DIR, 'supabase', 'functions', 'admin-verifications', 'index.ts'),
      'utf8'
    );
    expect(src).toContain("ctx.role !== 'admin'");
    expect(src).toContain('safeParse');
  });

  it('confirms no service_role secret key is referenced in browser client code', () => {
    for (const folder of ['app', 'components', 'lib']) {
      const stack = [path.join(ROOT_DIR, folder)];
      while (stack.length > 0) {
        const current = stack.pop()!;
        for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
          const full = path.join(current, entry.name);
          if (entry.isDirectory()) stack.push(full);
          else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
            const text = fs.readFileSync(full, 'utf8');
            expect(text, `${full} must never expose SUPABASE_SERVICE_ROLE_KEY`).not.toContain(
              'SUPABASE_SERVICE_ROLE_KEY'
            );
            expect(text, `${full} must never expose PORTER_WEBHOOK_SECRET`).not.toContain(
              'PORTER_WEBHOOK_SECRET'
            );
            expect(text, `${full} must never use getPublicUrl on private buckets`).not.toContain(
              'getPublicUrl'
            );
          }
        }
      }
    }
  });
});
