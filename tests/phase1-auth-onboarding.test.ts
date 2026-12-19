import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { uploadVerificationDocument } from '@/lib/api/onboarding';
import {
  getRoleHomeRoute,
  isFactoryRole,
  isSupplierRole,
  SIGNUP_ROLES,
} from '@/lib/auth/roleRoutes';

const ROOT_DIR = process.cwd();

describe('Phase 1 Auth, Role Routing & Onboarding Guards', () => {
  it('routes every role to its strict workspace and excludes admin from SIGNUP_ROLES', () => {
    expect(SIGNUP_ROLES).toEqual([
      'factory_maintenance',
      'factory_procurement',
      'dealer',
      'workshop',
    ]);
    expect(SIGNUP_ROLES).not.toContain('admin');

    expect(getRoleHomeRoute('factory_maintenance')).toBe('/factory');
    expect(getRoleHomeRoute('factory_procurement')).toBe('/factory');
    expect(getRoleHomeRoute('dealer')).toBe('/supplier');
    expect(getRoleHomeRoute('workshop')).toBe('/supplier');
    expect(getRoleHomeRoute('admin')).toBe('/admin');

    expect(isFactoryRole('factory_maintenance')).toBe(true);
    expect(isFactoryRole('dealer')).toBe(false);
    expect(isSupplierRole('workshop')).toBe(true);
    expect(isSupplierRole('admin')).toBe(false);
  });

  it('defines auth.users -> public.users sync trigger safely without allowing admin signup', () => {
    const authSyncSql = fs.readFileSync(
      path.join(ROOT_DIR, 'supabase', 'migrations', '20261216000003_auth_user_sync.sql'),
      'utf8'
    );

    expect(authSyncSql).toMatch(/CREATE\s+OR\s+REPLACE\s+FUNCTION\s+public\.handle_new_user\s*\(/i);
    expect(authSyncSql).toMatch(/SECURITY\s+DEFINER/i);
    expect(authSyncSql).toMatch(/CREATE\s+TRIGGER\s+on_auth_user_created/i);
    expect(authSyncSql).toMatch(/AFTER\s+INSERT\s+ON\s+auth\.users/i);
    expect(authSyncSql).toMatch(
      /v_raw_role\s+IN\s*\('factory_maintenance',\s*'factory_procurement',\s*'dealer',\s*'workshop'\)/i
    );
    expect(authSyncSql).toMatch(/false\s*\)\s*ON\s+CONFLICT/i);
  });

  it('enforces JWT auth, role checks, and pending verification in Phase 1 Edge Functions', () => {
    const factoriesFn = fs.readFileSync(
      path.join(ROOT_DIR, 'supabase', 'functions', 'factories', 'index.ts'),
      'utf8'
    );
    const dealersFn = fs.readFileSync(
      path.join(ROOT_DIR, 'supabase', 'functions', 'dealers', 'index.ts'),
      'utf8'
    );

    expect(factoriesFn).toContain('requireAuthenticatedUser');
    expect(factoriesFn).toContain("verification_status: 'pending'");
    expect(factoriesFn).toContain('factory_maintenance');
    expect(factoriesFn).toContain('factory_procurement');

    expect(dealersFn).toContain('requireAuthenticatedUser');
    expect(dealersFn).toContain("verification_status: 'pending'");
    expect(dealersFn).toContain('factory_surplus');
  });

  it('rejects verification document uploads cleanly when Supabase is unconfigured', async () => {
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const prevPubKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_URL = '';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = '';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = '';

    const fakeFile = new File(['dummy'], 'gst.pdf', { type: 'application/pdf' });
    await expect(uploadVerificationDocument('user-1', fakeFile)).rejects.toThrow(
      /not configured/i
    );

    process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevKey;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevPubKey;
  });
});
