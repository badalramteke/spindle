import { STORAGE_BUCKETS } from '@/lib/constants';
import { getSupabaseClient } from '@/lib/supabaseClient';
import {
  dealerOnboardingSchema,
  factoryOnboardingSchema,
  type DealerOnboardingInput,
  type FactoryOnboardingInput,
} from '@/lib/validators';

const ALLOWED_DOC_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const MAX_DOC_BYTES = 10 * 1024 * 1024; // Matches verification-docs 10 MB bucket limit

function isEdgeFunctionUnavailable(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { name?: string; message?: string; context?: { status?: number } };
  if (record.name === 'FunctionsFetchError' || record.name === 'FunctionsRelayError') {
    return true;
  }
  if (record.context?.status === 404) {
    return true;
  }
  const msg = (record.message ?? '').toLowerCase();
  return msg.includes('failed to send a request to the edge function') || msg.includes('not found');
}

function extractFunctionErrorMessage(err: unknown): string {
  if (!err || typeof err !== 'object') return 'Request failed.';
  const record = err as { message?: string };
  return record.message || 'Request failed.';
}

export async function uploadVerificationDocument(userId: string, file: File): Promise<string> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured in .env.local.');
  }
  if (!ALLOWED_DOC_MIME_TYPES.has(file.type)) {
    throw new Error('Verification document must be a PDF, JPG, PNG, or WebP file.');
  }
  if (file.size > MAX_DOC_BYTES) {
    throw new Error('Verification document must be 10 MB or smaller.');
  }

  const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${userId}/${Date.now()}-${sanitizedName}`;

  const { error } = await client.storage
    .from(STORAGE_BUCKETS.VERIFICATION_DOCS)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });

  if (error) {
    throw new Error(error.message || 'Failed to upload verification document.');
  }

  return storagePath;
}

export async function getVerificationDocSignedUrl(storagePath: string): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client || !storagePath) return null;

  const { data, error } = await client.storage
    .from(STORAGE_BUCKETS.VERIFICATION_DOCS)
    .createSignedUrl(storagePath, 300);

  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function submitFactoryOnboarding(
  userId: string,
  input: FactoryOnboardingInput
): Promise<{ mode: 'edge_function' | 'rls_fallback'; id: string }> {
  const parsed = factoryOnboardingSchema.parse(input);
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured in .env.local.');
  }

  const { data: fnData, error: fnError } = await client.functions.invoke('factories', {
    body: parsed,
  });

  if (!fnError && fnData?.factory?.id) {
    return { mode: 'edge_function', id: fnData.factory.id as string };
  }

  if (fnError && !isEdgeFunctionUnavailable(fnError)) {
    throw new Error(extractFunctionErrorMessage(fnError));
  }

  // Fallback when Edge Functions are not yet deployed: strict RLS-protected insert
  const { data: existing } = await client
    .from('factories')
    .select('id')
    .eq('owner_user_id', userId)
    .maybeSingle();

  if (existing) {
    throw new Error('Factory profile already exists for this account.');
  }

  const { data, error } = await client
    .from('factories')
    .insert({
      owner_user_id: userId,
      name: parsed.name,
      address: parsed.address,
      zone: parsed.zone,
      latitude: parsed.latitude,
      longitude: parsed.longitude,
      contact_person: parsed.contact_person,
      phone: parsed.phone,
      gst_number: parsed.gst_number ?? null,
      verification_doc_url: parsed.verification_doc_url ?? null,
      verification_status: 'pending',
    })
    .select('id')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Unable to save factory profile.');
  }

  return { mode: 'rls_fallback', id: data.id as string };
}

export async function submitDealerOnboarding(
  userId: string,
  input: DealerOnboardingInput
): Promise<{ mode: 'edge_function' | 'rls_fallback'; id: string }> {
  const parsed = dealerOnboardingSchema.parse(input);
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured in .env.local.');
  }

  const { data: fnData, error: fnError } = await client.functions.invoke('dealers', {
    body: parsed,
  });

  if (!fnError && fnData?.dealer?.id) {
    return { mode: 'edge_function', id: fnData.dealer.id as string };
  }

  if (fnError && !isEdgeFunctionUnavailable(fnError)) {
    throw new Error(extractFunctionErrorMessage(fnError));
  }

  const { data: existing } = await client
    .from('dealers')
    .select('id')
    .eq('owner_user_id', userId)
    .maybeSingle();

  if (existing) {
    throw new Error('Supplier profile already exists for this account.');
  }

  const { data, error } = await client
    .from('dealers')
    .insert({
      owner_user_id: userId,
      business_name: parsed.business_name,
      supplier_type: parsed.supplier_type,
      address: parsed.address,
      zone: parsed.zone,
      latitude: parsed.latitude,
      longitude: parsed.longitude,
      phone: parsed.phone,
      gst_number: parsed.gst_number ?? null,
      verification_doc_url: parsed.verification_doc_url ?? null,
      verification_status: 'pending',
    })
    .select('id')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Unable to save supplier profile.');
  }

  return { mode: 'rls_fallback', id: data.id as string };
}
