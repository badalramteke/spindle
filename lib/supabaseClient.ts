import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseHealthResult {
  status: 'unconfigured' | 'healthy' | 'error';
  configured: boolean;
  message: string;
  latencyMs: number | null;
  verifiedDealerCount: number | null;
  catalogPartCount: number | null;
  checkedAt: string;
}

let cachedClient: SupabaseClient | null = null;
let cachedConfigSignature = '';

function readSupabaseEnv(): { url: string; publicKey: string } {
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();
  const publishableKey = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '').trim();

  return {
    url: (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').trim(),
    publicKey: anonKey || publishableKey,
  };
}

function isValidHttpUrl(rawUrl: string): boolean {
  if (!/^https?:\/\//i.test(rawUrl)) {
    return false;
  }
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSupabaseConfigured(): boolean {
  const { url, publicKey } = readSupabaseEnv();
  return Boolean(publicKey) && isValidHttpUrl(url);
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const { url, publicKey } = readSupabaseEnv();
  const signature = `${url}::${publicKey}`;

  if (cachedClient && cachedConfigSignature === signature) {
    return cachedClient;
  }

  cachedClient = createClient(url, publicKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
  cachedConfigSignature = signature;

  return cachedClient;
}

export async function checkSupabaseHealth(): Promise<SupabaseHealthResult> {
  const checkedAt = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    return {
      status: 'unconfigured',
      configured: false,
      message:
        'Supabase credentials are not configured yet. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) in .env.local to run live queries.',
      latencyMs: null,
      verifiedDealerCount: null,
      catalogPartCount: null,
      checkedAt,
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    return {
      status: 'unconfigured',
      configured: false,
      message: 'Supabase client could not be initialized.',
      latencyMs: null,
      verifiedDealerCount: null,
      catalogPartCount: null,
      checkedAt,
    };
  }

  const startedAt = Date.now();

  try {
    const [partsResult, dealersResult] = await Promise.all([
      client.from('parts').select('id', { count: 'exact', head: true }),
      client
        .from('dealers')
        .select('id', { count: 'exact', head: true })
        .eq('verification_status', 'verified'),
    ]);

    const latencyMs = Math.max(1, Date.now() - startedAt);
    const firstError = partsResult.error ?? dealersResult.error;

    if (firstError) {
      return {
        status: 'error',
        configured: true,
        message: firstError.message || 'Supabase query failed. Check migrations and RLS baseline.',
        latencyMs,
        verifiedDealerCount: null,
        catalogPartCount: null,
        checkedAt,
      };
    }

    return {
      status: 'healthy',
      configured: true,
      message: 'Connected to Supabase PostgreSQL with RLS baseline active.',
      latencyMs,
      verifiedDealerCount: dealersResult.count ?? 0,
      catalogPartCount: partsResult.count ?? 0,
      checkedAt,
    };
  } catch (err) {
    const latencyMs = Math.max(1, Date.now() - startedAt);
    return {
      status: 'error',
      configured: true,
      message: err instanceof Error ? err.message : 'Unexpected network error reaching Supabase.',
      latencyMs,
      verifiedDealerCount: null,
      catalogPartCount: null,
      checkedAt,
    };
  }
}
