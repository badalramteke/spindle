import { afterEach, describe, expect, it, vi } from 'vitest';

const ORIGINAL_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ORIGINAL_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const ORIGINAL_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

function restoreEnv() {
  if (ORIGINAL_URL === undefined) {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  } else {
    process.env.NEXT_PUBLIC_SUPABASE_URL = ORIGINAL_URL;
  }

  if (ORIGINAL_ANON_KEY === undefined) {
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  } else {
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = ORIGINAL_ANON_KEY;
  }

  if (ORIGINAL_PUBLISHABLE_KEY === undefined) {
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  } else {
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = ORIGINAL_PUBLISHABLE_KEY;
  }
}

describe('lib/supabaseClient health & configuration guards', () => {
  afterEach(() => {
    vi.resetModules();
    vi.doUnmock('@supabase/supabase-js');
    restoreEnv();
  });

  it('returns unconfigured safely when env vars are empty or missing', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = '';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = '';
    vi.resetModules();

    const { isSupabaseConfigured, getSupabaseClient, checkSupabaseHealth } = await import(
      '@/lib/supabaseClient'
    );

    expect(isSupabaseConfigured()).toBe(false);
    expect(getSupabaseClient()).toBeNull();

    const health = await checkSupabaseHealth();
    expect(health.status).toBe('unconfigured');
    expect(health.configured).toBe(false);
    expect(health.latencyMs).toBeNull();
    expect(health.verifiedDealerCount).toBeNull();
    expect(health.catalogPartCount).toBeNull();
    expect(health.message).toContain('NEXT_PUBLIC_SUPABASE_URL');
  });

  it('treats invalid placeholder URLs (missing http/https) as unconfigured without throwing', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'your-project.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key-placeholder';
    vi.resetModules();

    const { isSupabaseConfigured, getSupabaseClient, checkSupabaseHealth } = await import(
      '@/lib/supabaseClient'
    );

    expect(isSupabaseConfigured()).toBe(false);
    expect(getSupabaseClient()).toBeNull();

    const health = await checkSupabaseHealth();
    expect(health.status).toBe('unconfigured');
    expect(health.configured).toBe(false);
  });

  it('returns healthy status with dealer & part counts when Supabase responds cleanly', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://spindle-demo.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key-123';
    vi.resetModules();

    const fromMock = vi.fn((table: string) => {
      if (table === 'parts') {
        return {
          select: vi.fn().mockResolvedValue({ count: 28, error: null }),
        };
      }
      if (table === 'dealers') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ count: 3, error: null }),
          }),
        };
      }
      throw new Error(`Unexpected table queried: ${table}`);
    });

    vi.doMock('@supabase/supabase-js', () => ({
      createClient: vi.fn(() => ({ from: fromMock })),
    }));

    const { isSupabaseConfigured, checkSupabaseHealth } = await import('@/lib/supabaseClient');
    expect(isSupabaseConfigured()).toBe(true);

    const health = await checkSupabaseHealth();
    expect(health.status).toBe('healthy');
    expect(health.configured).toBe(true);
    expect(health.catalogPartCount).toBe(28);
    expect(health.verifiedDealerCount).toBe(3);
    expect(typeof health.latencyMs).toBe('number');
    expect(health.latencyMs).toBeGreaterThanOrEqual(1);
    expect(fromMock).toHaveBeenCalledWith('parts');
    expect(fromMock).toHaveBeenCalledWith('dealers');
  });

  it('returns error status safely when Supabase query returns a database error', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://spindle-demo.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key-123';
    vi.resetModules();

    const fromMock = vi.fn((table: string) => {
      if (table === 'parts') {
        return {
          select: vi.fn().mockResolvedValue({
            count: null,
            error: { message: 'relation "public.parts" does not exist' },
          }),
        };
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({ count: 0, error: null }),
        }),
      };
    });

    vi.doMock('@supabase/supabase-js', () => ({
      createClient: vi.fn(() => ({ from: fromMock })),
    }));

    const { checkSupabaseHealth } = await import('@/lib/supabaseClient');
    const health = await checkSupabaseHealth();

    expect(health.status).toBe('error');
    expect(health.configured).toBe(true);
    expect(health.message).toContain('public.parts');
    expect(health.verifiedDealerCount).toBeNull();
    expect(health.catalogPartCount).toBeNull();
  });

  it('supports NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY when ANON_KEY is unset', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://spindle-demo.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = '';
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test_key';
    vi.resetModules();

    const { isSupabaseConfigured, getSupabaseClient } = await import('@/lib/supabaseClient');
    expect(isSupabaseConfigured()).toBe(true);
    expect(getSupabaseClient()).not.toBeNull();
  });
});
