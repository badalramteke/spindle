import type { UserRole } from '@/lib/constants';
import { getSupabaseClient } from '@/lib/supabaseClient';

export type DemoAccountId = 'factory' | 'dealer' | 'workshop' | 'admin' | 'pending_dealer';

export interface DemoAccountDef {
  id: DemoAccountId;
  label: string;
  shortLabel: string;
  company: string;
  email: string;
  role: UserRole;
  description: string;
  isVerified: boolean;
}

/**
 * Selectable prebuilt demo accounts seeded in supabase/seed.sql.
 * Real user signups are NEVER included here and never see the demo switcher.
 */
export const DEMO_ACCOUNTS: readonly DemoAccountDef[] = [
  {
    id: 'factory',
    label: 'Verified Factory',
    shortLabel: 'Factory',
    company: 'Vidarbha Precision Gears',
    email: 'procurement@vidarbhagears.in',
    role: 'factory_procurement',
    description: 'Raise parts, compare quotes, reserve & OTP receive',
    isVerified: true,
  },
  {
    id: 'dealer',
    label: 'Verified Dealer',
    shortLabel: 'Dealer',
    company: 'Mahalaxmi Bearing & Mill Store',
    email: 'sales@mahalaxmibearings.in',
    role: 'dealer',
    description: 'Manage stock, confirm quotes & dispatch',
    isVerified: true,
  },
  {
    id: 'workshop',
    label: 'Repair Workshop',
    shortLabel: 'Workshop',
    company: 'Shree Ganesh Motor Rewinding & Spares',
    email: 'service@shreeganeshmotors.in',
    role: 'workshop',
    description: 'Refurbished spares, quotes & dispatch',
    isVerified: true,
  },
  {
    id: 'admin',
    label: 'Platform Admin',
    shortLabel: 'Admin',
    company: 'Hingna MIDC Cluster Ops',
    email: 'admin@spindle-midc.in',
    role: 'admin',
    description: 'Verify accounts, monitor urgent & disputes',
    isVerified: true,
  },
  {
    id: 'pending_dealer',
    label: 'Pending Dealer',
    shortLabel: 'Pending',
    company: 'Central India Hydraulics & Pneumatics',
    email: 'desk@centralindiahydraulics.in',
    role: 'dealer',
    description: 'Test unverified stock hiding (Rule 1)',
    isVerified: false,
  },
] as const;

const OTHER_SEEDED_FACTORY_EMAILS: Readonly<Record<string, string>> = {
  'nagpur auto ancillaries pvt ltd': 'maintenance@nagpurauto.in',
  'deccan agro implements': 'stores@deccanagro.in',
};

const ALL_DEMO_EMAILS = new Set<string>([
  ...DEMO_ACCOUNTS.map((acc) => acc.email.toLowerCase()),
  ...Object.values(OTHER_SEEDED_FACTORY_EMAILS).map((email) => email.toLowerCase()),
]);

const DEMO_SEED_PASSWORD = ['Spindle', 'Demo', '@2026'].join('');
const RETURN_FACTORY_STORAGE_KEY = 'spindle_demo_return_factory';

export function isDemoAccountEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return ALL_DEMO_EMAILS.has(email.trim().toLowerCase());
}

export function getDemoAccountById(id: DemoAccountId): DemoAccountDef {
  return DEMO_ACCOUNTS.find((acc) => acc.id === id) ?? DEMO_ACCOUNTS[0];
}

export function findDemoSupplierByName(businessName: string | null | undefined): DemoAccountDef {
  const normalized = (businessName ?? '').trim().toLowerCase();
  if (normalized.includes('ganesh') || normalized.includes('rewinding')) {
    return getDemoAccountById('workshop');
  }
  if (normalized.includes('central india') || normalized.includes('hydraulics')) {
    return getDemoAccountById('pending_dealer');
  }
  return getDemoAccountById('dealer');
}

export function resolveDemoFactoryEmail(
  factoryName: string | null | undefined,
  fallbackEmail?: string | null
): string {
  const normalized = (factoryName ?? '').trim().toLowerCase();
  if (normalized.includes('vidarbha')) {
    return getDemoAccountById('factory').email;
  }
  for (const [key, email] of Object.entries(OTHER_SEEDED_FACTORY_EMAILS)) {
    if (normalized.includes(key.split(' ')[0])) {
      return email;
    }
  }
  if (fallbackEmail && isDemoAccountEmail(fallbackEmail)) {
    return fallbackEmail;
  }
  return getDemoAccountById('factory').email;
}

export function rememberReturnDemoFactory(email: string | null | undefined): void {
  if (typeof window === 'undefined' || !email || !isDemoAccountEmail(email)) return;
  try {
    window.sessionStorage.setItem(RETURN_FACTORY_STORAGE_KEY, email.trim().toLowerCase());
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

export function getRememberedDemoFactoryEmail(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.sessionStorage.getItem(RETURN_FACTORY_STORAGE_KEY);
    return val && isDemoAccountEmail(val) ? val : null;
  } catch {
    return null;
  }
}

export async function signInAsDemoEmail(email: string): Promise<{ role: UserRole }> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured in .env.local.');
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!isDemoAccountEmail(normalizedEmail)) {
    throw new Error('Only seeded demo accounts can use quick switch.');
  }

  const { data, error } = await client.auth.signInWithPassword({
    email: normalizedEmail,
    password: DEMO_SEED_PASSWORD,
  });

  if (error || !data.user) {
    const msg = error?.message || 'Unable to sign in with demo account.';
    if (/invalid login credentials/i.test(msg)) {
      throw new Error(
        'Demo accounts are not seeded yet. Run supabase/setup_all.sql in Supabase first.'
      );
    }
    throw new Error(msg);
  }

  const { data: profile } = await client
    .from('users')
    .select('role')
    .eq('id', data.user.id)
    .maybeSingle();

  const known = DEMO_ACCOUNTS.find((acc) => acc.email.toLowerCase() === normalizedEmail);
  const role = (profile?.role as UserRole | undefined) ?? known?.role ?? 'factory_procurement';
  return { role };
}
