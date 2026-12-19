import imageCompression from 'browser-image-compression';
import {
  STORAGE_BUCKETS,
  type HingnaZoneId,
  type PartCategory,
  type PartCondition,
  type StockStatus,
  type SupplierType,
} from '@/lib/constants';
import type { ParsedImportItem } from '@/lib/inventory/csvParser';
import { computeStockStatus } from '@/lib/inventory/freshness';
import { callInventoryEdge } from '@/lib/api/inventoryEdge';
import { getSupabaseClient } from '@/lib/supabaseClient';
import {
  bulkInventoryImportSchema,
  confirmInventorySchema,
  createInventorySchema,
  type ConfirmInventoryInput,
  type CreateInventoryInput,
} from '@/lib/validators';

export interface PartRecord {
  id: string;
  part_number: string | null;
  name: string;
  brand: string | null;
  category: PartCategory;
  description: string | null;
  compatible_machine: string | null;
  compatible_codes: string | null;
  weight_kg: number;
}

export interface InventoryItemRecord {
  id: string;
  dealer_id: string;
  part_id: string;
  quantity: number;
  minimum_quantity: number;
  condition: PartCondition;
  price: number;
  image_url: string | null;
  stock_status: StockStatus;
  last_verified_at: string;
  reserved_quantity: number;
  updated_at: string;
  parts: PartRecord;
}

export interface PublicSupplierRecord {
  id: string;
  business_name: string;
  supplier_type: SupplierType;
  zone: HingnaZoneId | null;
  address: string;
  phone: string;
  gst_number: string | null;
  verification_status: 'verified';
  rating: number;
  rating_count: number;
}

export interface UpdateInventoryFields {
  quantity?: number;
  minimum_quantity?: number;
  condition?: PartCondition;
  price?: number;
  image_url?: string | null;
  stock_status?: StockStatus;
}

const ALLOWED_IMG_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_COMPRESSED_BYTES = 5 * 1024 * 1024;

export async function uploadPartPhoto(userId: string, file: File): Promise<string> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');
  if (!ALLOWED_IMG_TYPES.has(file.type)) {
    throw new Error('Part photo must be a JPG, PNG, or WebP image.');
  }

  const compressed = await imageCompression(file, {
    maxSizeMB: 0.45,
    maxWidthOrHeight: 1200,
    useWebWorker: true,
    fileType: file.type,
  });

  if (compressed.size > MAX_COMPRESSED_BYTES) {
    throw new Error('Compressed photo exceeds the 5 MB part-photos limit.');
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${userId}/${Date.now()}-${safeName}`;

  const { error } = await client.storage
    .from(STORAGE_BUCKETS.PART_PHOTOS)
    .upload(storagePath, compressed, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });

  if (error) throw new Error(error.message || 'Failed to upload part photo.');
  return storagePath;
}

export async function getPartPhotoSignedUrl(storagePath: string | null): Promise<string | null> {
  if (!storagePath) return null;
  if (/^https?:\/\//i.test(storagePath)) return storagePath;
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client.storage
    .from(STORAGE_BUCKETS.PART_PHOTOS)
    .createSignedUrl(storagePath, 3600);
  return data?.signedUrl ?? null;
}

export async function listOwnInventory(dealerId: string): Promise<InventoryItemRecord[]> {
  const edgeRes = await callInventoryEdge<{ inventory: InventoryItemRecord[] }>('', 'GET');
  if (edgeRes.ok) return edgeRes.data.inventory;
  if (!edgeRes.fallback) throw new Error(edgeRes.message);

  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  const { data, error } = await client
    .from('inventory')
    .select('*, parts(*)')
    .eq('dealer_id', dealerId)
    .order('updated_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as InventoryItemRecord[];
}

export async function listCatalogParts(): Promise<PartRecord[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  const { data } = await client.from('parts').select('*').order('name', { ascending: true });
  return (data ?? []) as PartRecord[];
}

export async function createInventoryItem(
  dealerId: string,
  input: CreateInventoryInput
): Promise<InventoryItemRecord> {
  const parsed = createInventorySchema.parse(input);
  const edgeRes = await callInventoryEdge<{ item: InventoryItemRecord }>('', 'POST', parsed);
  if (edgeRes.ok) return edgeRes.data.item;
  if (!edgeRes.fallback) throw new Error(edgeRes.message);

  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  let partId = parsed.part_id ?? null;
  if (!partId && parsed.part) {
    const { data: createdPart, error: partErr } = await client
      .from('parts')
      .insert({
        part_number: parsed.part.part_number || null,
        name: parsed.part.name,
        brand: parsed.part.brand || null,
        category: parsed.part.category,
        description: parsed.part.description || null,
        compatible_codes: parsed.part.compatible_codes || null,
        weight_kg: parsed.part.weight_kg,
      })
      .select('id')
      .single();

    if (partErr || !createdPart) {
      throw new Error(partErr?.message || 'Unable to create part listing.');
    }
    partId = createdPart.id as string;
  }

  const minQty = parsed.minimum_quantity ?? 1;
  const now = new Date().toISOString();
  const { data, error } = await client
    .from('inventory')
    .insert({
      dealer_id: dealerId,
      part_id: partId,
      quantity: parsed.quantity,
      minimum_quantity: minQty,
      condition: parsed.condition,
      price: parsed.price,
      image_url: parsed.image_url ?? null,
      stock_status: computeStockStatus(parsed.quantity, minQty),
      last_verified_at: now,
      updated_at: now,
    })
    .select('*, parts(*)')
    .single();

  if (error || !data) throw new Error(error?.message || 'Unable to save inventory item.');
  return data as InventoryItemRecord;
}

export async function updateInventoryItem(
  dealerId: string,
  item: InventoryItemRecord,
  patch: UpdateInventoryFields
): Promise<InventoryItemRecord> {
  const edgeRes = await callInventoryEdge<{ item: InventoryItemRecord }>(
    item.id,
    'PATCH',
    { ...patch }
  );
  if (edgeRes.ok) return edgeRes.data.item;
  if (!edgeRes.fallback) throw new Error(edgeRes.message);

  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  const nextQty = patch.quantity ?? item.quantity;
  const nextMin = patch.minimum_quantity ?? item.minimum_quantity;
  if (nextQty < 0) throw new Error('Quantity cannot be negative.');
  if (nextQty < item.reserved_quantity) {
    throw new Error(`Quantity cannot be below reserved units (${item.reserved_quantity}).`);
  }

  const nextStatus: StockStatus =
    patch.stock_status === 'out_of_stock'
      ? 'out_of_stock'
      : computeStockStatus(nextQty, nextMin);

  const { data, error } = await client
    .from('inventory')
    .update({
      ...(patch.quantity !== undefined ? { quantity: nextQty } : {}),
      ...(patch.minimum_quantity !== undefined ? { minimum_quantity: nextMin } : {}),
      ...(patch.condition !== undefined ? { condition: patch.condition } : {}),
      ...(patch.price !== undefined ? { price: patch.price } : {}),
      ...(patch.image_url !== undefined ? { image_url: patch.image_url } : {}),
      stock_status: nextStatus,
      updated_at: new Date().toISOString(),
    })
    .eq('id', item.id)
    .eq('dealer_id', dealerId)
    .select('*, parts(*)')
    .single();

  if (error || !data) throw new Error(error?.message || 'Unable to update inventory item.');
  return data as InventoryItemRecord;
}

export async function confirmInventoryItem(
  dealerId: string,
  item: InventoryItemRecord,
  input: ConfirmInventoryInput = {}
): Promise<InventoryItemRecord> {
  const parsed = confirmInventorySchema.parse(input);
  const edgeRes = await callInventoryEdge<{ item: InventoryItemRecord }>(
    `${item.id}/confirm`,
    'PATCH',
    parsed
  );
  if (edgeRes.ok) return edgeRes.data.item;
  if (!edgeRes.fallback) throw new Error(edgeRes.message);

  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  const nextQty = parsed.quantity ?? item.quantity;
  if (nextQty < item.reserved_quantity) {
    throw new Error(`Quantity cannot be below reserved units (${item.reserved_quantity}).`);
  }
  const now = new Date().toISOString();

  const { data, error } = await client
    .from('inventory')
    .update({
      quantity: nextQty,
      price: parsed.price ?? item.price,
      stock_status: computeStockStatus(nextQty, item.minimum_quantity),
      last_verified_at: now,
      updated_at: now,
    })
    .eq('id', item.id)
    .eq('dealer_id', dealerId)
    .select('*, parts(*)')
    .single();

  if (error || !data) throw new Error(error?.message || 'Unable to verify inventory item.');
  return data as InventoryItemRecord;
}

export async function deleteInventoryItem(dealerId: string, itemId: string): Promise<void> {
  const edgeRes = await callInventoryEdge<{ deleted: boolean }>(itemId, 'DELETE');
  if (edgeRes.ok) return;
  if (!edgeRes.fallback) throw new Error(edgeRes.message);

  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');
  const { error } = await client
    .from('inventory')
    .delete()
    .eq('id', itemId)
    .eq('dealer_id', dealerId);
  if (error) throw new Error(error.message);
}

export async function bulkImportInventory(
  dealerId: string,
  items: ParsedImportItem[]
): Promise<{ imported_count: number; skipped: Array<{ row: number; reason: string }> }> {
  const parsed = bulkInventoryImportSchema.parse({ items });
  const edgeRes = await callInventoryEdge<{
    imported_count: number;
    skipped: Array<{ row: number; reason: string }>;
  }>('import', 'POST', parsed);
  if (edgeRes.ok) return edgeRes.data;
  if (!edgeRes.fallback) throw new Error(edgeRes.message);

  let importedCount = 0;
  const skipped: Array<{ row: number; reason: string }> = [];

  for (let i = 0; i < parsed.items.length; i += 1) {
    const row = parsed.items[i];
    try {
      await createInventoryItem(dealerId, {
        part: {
          name: row.part_name,
          part_number: row.part_number,
          brand: row.brand,
          category: row.category,
          weight_kg: 1.0,
        },
        quantity: row.quantity,
        minimum_quantity: 1,
        condition: row.condition,
        price: row.price,
      });
      importedCount += 1;
    } catch (err) {
      skipped.push({
        row: i + 1,
        reason: err instanceof Error ? err.message : 'Failed to import row',
      });
    }
  }

  return { imported_count: importedCount, skipped };
}

export async function listVerifiedSuppliers(): Promise<PublicSupplierRecord[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  const { data } = await client
    .from('dealers')
    .select(
      'id, business_name, supplier_type, zone, address, phone, gst_number, verification_status, rating, rating_count'
    )
    .eq('verification_status', 'verified')
    .order('rating', { ascending: false });
  return (data ?? []) as PublicSupplierRecord[];
}

export async function getVerifiedSupplierWithStock(dealerId: string): Promise<{
  supplier: PublicSupplierRecord | null;
  inventory: InventoryItemRecord[];
}> {
  const client = getSupabaseClient();
  if (!client) return { supplier: null, inventory: [] };

  const { data: supplier } = await client
    .from('dealers')
    .select(
      'id, business_name, supplier_type, zone, address, phone, gst_number, verification_status, rating, rating_count'
    )
    .eq('id', dealerId)
    .eq('verification_status', 'verified')
    .maybeSingle();

  if (!supplier) return { supplier: null, inventory: [] };

  const { data: inventory } = await client
    .from('inventory')
    .select('*, parts(*)')
    .eq('dealer_id', dealerId)
    .neq('stock_status', 'out_of_stock')
    .order('last_verified_at', { ascending: false });

  return {
    supplier: supplier as PublicSupplierRecord,
    inventory: (inventory ?? []) as InventoryItemRecord[],
  };
}
