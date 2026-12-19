import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { errorResponse } from './errors.ts';

export interface AuthenticatedContext {
  client: SupabaseClient;
  userId: string;
  email: string;
  role: 'factory_maintenance' | 'factory_procurement' | 'dealer' | 'workshop' | 'admin';
  isVerified: boolean;
}

export async function requireAuthenticatedUser(
  req: Request
): Promise<{ ctx: AuthenticatedContext } | { response: Response }> {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

  if (!supabaseUrl || !supabaseAnonKey) {
    return {
      response: errorResponse(500, 'UNAUTHORIZED', 'Supabase Edge Function environment is missing.'),
    };
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) {
    return {
      response: errorResponse(401, 'UNAUTHORIZED', 'Missing Bearer authorization token.'),
    };
  }

  const client = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const {
    data: { user },
    error: authError,
  } = await client.auth.getUser();

  if (authError || !user) {
    return {
      response: errorResponse(401, 'UNAUTHORIZED', 'Invalid or expired authentication token.'),
    };
  }

  const { data: profile, error: profileError } = await client
    .from('users')
    .select('id, email, role, is_verified')
    .eq('id', user.id)
    .single();

  if (profileError || !profile) {
    return {
      response: errorResponse(403, 'FORBIDDEN', 'User profile record not found.'),
    };
  }

  return {
    ctx: {
      client,
      userId: profile.id,
      email: profile.email,
      role: profile.role,
      isVerified: Boolean(profile.is_verified),
    },
  };
}
