import imageCompression from 'browser-image-compression';
import {
  isEdgeFunctionMarkedUnavailable,
  isEdgeUnavailableError,
  markEdgeFunctionUnavailable,
} from '@/lib/api/inventoryEdge';
import {
  STORAGE_BUCKETS,
  type DeliveryProvider,
  type DeliveryStatus,
  type DeliveryVehicleType,
} from '@/lib/constants';
import { getSupabaseClient } from '@/lib/supabaseClient';
import {
  createDeliverySchema,
  updateDeliveryStatusSchema,
  type CreateDeliveryInput,
  type UpdateDeliveryStatusInput,
} from '@/lib/validators';

export interface DeliveryRecord {
  id: string;
  order_id: string;
  provider: DeliveryProvider;
  provider_order_id: string | null;
  tracking_url: string | null;
  status: DeliveryStatus;
  pickup_time: string | null;
  delivery_time: string | null;
  proof_image_url: string | null;
  vehicle_type: DeliveryVehicleType;
  driver_name: string | null;
  driver_phone: string | null;
  vehicle_number: string | null;
  updated_at: string;
}

const ALLOWED_IMG_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_COMPRESSED_BYTES = 5 * 1024 * 1024;

export async function createOrderDelivery(input: CreateDeliveryInput): Promise<DeliveryRecord> {
  const parsed = createDeliverySchema.parse(input);
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  if (!isEdgeFunctionMarkedUnavailable('deliveries')) {
    const { data, error } = await client.functions.invoke('deliveries', {
      method: 'POST',
      body: { ...parsed },
    });
    if (!error && data?.delivery) {
      return data.delivery as DeliveryRecord;
    }
    if (error && !isEdgeUnavailableError(error)) {
      throw new Error(error.message || 'Unable to book delivery.');
    }
    if (error) markEdgeFunctionUnavailable('deliveries');
  }

  // Fallback directly to SECURITY DEFINER RPC (server computes weight tier + PLT-* pilot ref)
  const { data: rpcDelivery, error: rpcError } = await client.rpc('create_order_delivery', {
    p_order_id: parsed.order_id,
    p_provider: parsed.provider,
    p_provider_order_id: null,
    p_tracking_url: null,
  });

  if (rpcError || !rpcDelivery) {
    throw new Error(
      rpcError?.message ||
        'Run supabase/migrations/20261216000008_phase6_delivery_receipt_ratings.sql in Supabase SQL Editor first.'
    );
  }

  return rpcDelivery as DeliveryRecord;
}

export async function getDeliveryForOrder(orderId: string): Promise<DeliveryRecord | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data, error } = await client
    .from('deliveries')
    .select('*')
    .eq('order_id', orderId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as DeliveryRecord | null) ?? null;
}

export async function updateDeliveryStatus(
  deliveryId: string,
  input: UpdateDeliveryStatusInput
): Promise<DeliveryRecord> {
  const parsed = updateDeliveryStatusSchema.parse(input);
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  if (!isEdgeFunctionMarkedUnavailable('deliveries')) {
    const { data, error } = await client.functions.invoke(
      `deliveries/${encodeURIComponent(deliveryId)}/status`,
      {
        method: 'PATCH',
        body: { ...parsed },
      }
    );
    if (!error && data?.delivery) {
      return data.delivery as DeliveryRecord;
    }
    if (error && !isEdgeUnavailableError(error)) {
      throw new Error(error.message || 'Unable to update delivery status.');
    }
    if (error) markEdgeFunctionUnavailable('deliveries');
  }

  const { data: rpcDelivery, error: rpcError } = await client.rpc('update_delivery_status_pilot', {
    p_delivery_id: deliveryId,
    p_status: parsed.status,
    p_driver_name: parsed.driver_name ?? null,
    p_driver_phone: parsed.driver_phone ?? null,
    p_vehicle_number: parsed.vehicle_number ?? null,
    p_proof_image_url: parsed.proof_image_url ?? null,
  });

  if (rpcError || !rpcDelivery) {
    throw new Error(rpcError?.message || 'Unable to update delivery status.');
  }

  return rpcDelivery as DeliveryRecord;
}

export async function uploadDeliveryProof(orderId: string, file: File): Promise<string> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');
  if (!ALLOWED_IMG_TYPES.has(file.type)) {
    throw new Error('Proof photo must be a JPG, PNG, or WebP image.');
  }

  const compressed = await imageCompression(file, {
    maxSizeMB: 0.45,
    maxWidthOrHeight: 1200,
    useWebWorker: true,
    fileType: file.type,
  });

  if (compressed.size > MAX_COMPRESSED_BYTES) {
    throw new Error('Compressed proof photo exceeds the 5 MB delivery-proof limit.');
  }

  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const filePath = `${orderId}/proof-${Date.now()}.${ext}`;

  const { error } = await client.storage
    .from(STORAGE_BUCKETS.DELIVERY_PROOF)
    .upload(filePath, compressed, {
      contentType: file.type,
      upsert: false,
    });

  if (error) {
    throw new Error(error.message || 'Unable to upload delivery proof image.');
  }

  return filePath;
}

export async function getDeliveryProofSignedUrl(path: string): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client || !path) return null;

  const { data, error } = await client.storage
    .from(STORAGE_BUCKETS.DELIVERY_PROOF)
    .createSignedUrl(path, 3600);

  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}
