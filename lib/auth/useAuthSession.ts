'use client';

import type { Session, User } from '@supabase/supabase-js';
import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { HingnaZoneId, SupplierType, UserRole, VerificationStatus } from '@/lib/constants';
import { getSupabaseClient } from '@/lib/supabaseClient';

export interface UserProfileRecord {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  is_verified: boolean;
  created_at: string;
}

export interface FactoryProfileRecord {
  id: string;
  owner_user_id: string;
  name: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  contact_person: string;
  phone: string;
  verification_status: VerificationStatus;
  zone: HingnaZoneId | null;
  gst_number: string | null;
  verification_doc_url: string | null;
  rejection_reason: string | null;
  created_at: string;
}

export interface DealerProfileRecord {
  id: string;
  owner_user_id: string;
  business_name: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  gst_number: string | null;
  verification_status: VerificationStatus;
  rating: number;
  supplier_type: SupplierType;
  zone: HingnaZoneId | null;
  phone: string;
  rating_count: number;
  verification_doc_url: string | null;
  rejection_reason: string | null;
  created_at: string;
}

export interface AuthSessionState {
  loading: boolean;
  configured: boolean;
  session: Session | null;
  authUser: User | null;
  profile: UserProfileRecord | null;
  factory: FactoryProfileRecord | null;
  dealer: DealerProfileRecord | null;
  error: string | null;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthSessionContext = createContext<AuthSessionState | null>(null);

async function ensureUserProfile(
  authUser: User
): Promise<{ profile: UserProfileRecord | null; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) return { profile: null, error: 'Supabase is not configured.' };

  const { data: existing, error: fetchError } = await client
    .from('users')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle();

  if (existing && !fetchError) {
    return { profile: existing as UserProfileRecord, error: null };
  }

  if (fetchError) {
    return { profile: null, error: fetchError.message };
  }

  const meta = (authUser.user_metadata ?? {}) as Record<string, unknown>;
  const rawRole = typeof meta.role === 'string' ? meta.role : '';
  const safeRole: UserRole =
    rawRole === 'factory_maintenance' ||
    rawRole === 'factory_procurement' ||
    rawRole === 'dealer' ||
    rawRole === 'workshop'
      ? rawRole
      : 'factory_maintenance';

  const fullName =
    typeof meta.full_name === 'string' && meta.full_name.trim().length > 0
      ? meta.full_name.trim()
      : (authUser.email?.split('@')[0] ?? 'Spindle User');

  const phone =
    typeof meta.phone === 'string' && meta.phone.trim().length > 0 ? meta.phone.trim() : null;

  const { data: inserted, error: insertError } = await client
    .from('users')
    .insert({
      id: authUser.id,
      email: authUser.email ?? '',
      full_name: fullName,
      phone,
      role: safeRole,
      is_verified: false,
    })
    .select('*')
    .single();

  if (insertError) {
    const { data: retry, error: retryError } = await client
      .from('users')
      .select('*')
      .eq('id', authUser.id)
      .maybeSingle();
    if (retry) return { profile: retry as UserProfileRecord, error: null };
    return { profile: null, error: retryError?.message ?? insertError.message };
  }

  return { profile: inserted as UserProfileRecord, error: null };
}

function useAuthSessionInternal(): AuthSessionState {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [factory, setFactory] = useState<FactoryProfileRecord | null>(null);
  const [dealer, setDealer] = useState<DealerProfileRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  const client = getSupabaseClient();
  const configured = Boolean(client);

  const loadState = useCallback(async (showSpinner = false) => {
    if (!client) {
      setLoading(false);
      return;
    }

    if (showSpinner) setLoading(true);
    setError(null);

    try {
      const {
        data: { session: currentSession },
        error: sessionError,
      } = await client.auth.getSession();

      if (sessionError) {
        setError(sessionError.message);
        setSession(null);
        setProfile(null);
        setFactory(null);
        setDealer(null);
        setLoading(false);
        return;
      }

      setSession(currentSession);
      if (!currentSession?.user) {
        setProfile(null);
        setFactory(null);
        setDealer(null);
        setLoading(false);
        return;
      }

      const [profileRes, factoryRes, dealerRes] = await Promise.all([
        ensureUserProfile(currentSession.user),
        client
          .from('factories')
          .select('*')
          .eq('owner_user_id', currentSession.user.id)
          .maybeSingle(),
        client
          .from('dealers')
          .select('*')
          .eq('owner_user_id', currentSession.user.id)
          .maybeSingle(),
      ]);

      setProfile(profileRes.profile);
      setError(profileRes.error);
      setFactory((factoryRes.data as FactoryProfileRecord | null) ?? null);
      setDealer((dealerRes.data as DealerProfileRecord | null) ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load authentication state.');
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    void loadState(true);
    if (!client) return;

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setSession(null);
        setProfile(null);
        setFactory(null);
        setDealer(null);
        setLoading(false);
        return;
      }
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        void loadState(false);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [client, loadState]);

  const signOut = useCallback(async () => {
    if (!client) return;
    await client.auth.signOut();
    setSession(null);
    setProfile(null);
    setFactory(null);
    setDealer(null);
  }, [client]);

  return {
    loading,
    configured,
    session,
    authUser: session?.user ?? null,
    profile,
    factory,
    dealer,
    error,
    refresh: () => loadState(true),
    signOut,
  };
}

export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const value = useAuthSessionInternal();
  return createElement(AuthSessionContext.Provider, { value }, children);
}

/**
 * Shared auth/profile hook — reads from AuthSessionProvider so HeaderNav,
 * AlertsPopover, and ProtectedRoute issue ONE combined Supabase fetch.
 */
export function useAuthSession(): AuthSessionState {
  const ctx = useContext(AuthSessionContext);
  if (!ctx) {
    throw new Error('useAuthSession must be used within AuthSessionProvider.');
  }
  return ctx;
}
