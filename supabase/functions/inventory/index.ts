import { z } from 'npm:zod@3.24.4';
import { handleCorsPreflight } from '../_shared/cors.ts';
import { errorResponse, jsonResponse } from '../_shared/errors.ts';
import { requireAuthenticatedUser } from '../_shared/supabase.ts';

const PART_CATEGORIES = [
  'Bearings',
  'Belts',
  'Sensors',
  'Valves',
  'Hydraulics',
  'Motors',
  'Fasteners',
  'Electricals',
  'Other',
] as const;

const PART_CONDITIONS = [
  'new_oem',
  'new_aftermarket',
  'surplus_unused',
  'refurbished',
] as const;

const partPayloadSchema = z.object({
  part_number: z.string().trim().optional(),
  name: z.string().trim().min(1),
  brand: z.string().trim().optional(),
  category: z.enum(PART_CATEGORIES),
  description: z.string().trim().optional(),
  compatible_machine: z.string().trim().optional(),
  compatible_codes: z.string().trim().optional(),
  weight_kg: z.number().finite().nonnegative().default(1.0),
});

const createInventorySchema = z
  .object({
    part_id: z.string().uuid().nullable().optional(),
    part: partPayloadSchema.optional(),
    quantity: z.number().int().nonnegative(),
    minimum_quantity: z.number().int().nonnegative().default(1),
    condition: z.enum(PART_CONDITIONS),
    price: z.number().finite().nonnegative(),
    image_url: z.string().trim().min(1).optional(),
  })
  .refine((d) => Boolean(d.part_id) || Boolean(d.part), {
    message: 'Either part_id or part details must be provided.',
  });

const updateInventorySchema = z.object({
  quantity: z.number().int().nonnegative().optional(),
  minimum_quantity: z.number().int().nonnegative().optional(),
  condition: z.enum(PART_CONDITIONS).optional(),
  price: z.number().finite().nonnegative().optional(),
  image_url: z.string().trim().min(1).nullable().optional(),
  stock_status: z.enum(['in_stock', 'low_stock', 'out_of_stock']).optional(),
});

const confirmInventorySchema = z.object({
  quantity: z.number().int().nonnegative().optional(),
  price: z.number().finite().nonnegative().optional(),
});

const bulkImportSchema = z.object({
  items: z
    .array(
      z.object({
        part_name: z.string().trim().min(1),
        part_number: z.string().trim().optional(),
        brand: z.string().trim().optional(),
        category: z.enum(PART_CATEGORIES),
        quantity: z.number().int().nonnegative(),
        price: z.number().finite().nonnegative(),
        condition: z.enum(PART_CONDITIONS),
      })
    )
    .min(1),
});

function computeStockStatus(quantity: number, minQty: number): 'in_stock' | 'low_stock' | 'out_of_stock' {
  if (quantity <= 0) return 'out_of_stock';
  if (quantity <= minQty) return 'low_stock';
  return 'in_stock';
}

function getSubPath(pathname: string): string[] {
  const marker = '/inventory';
  const idx = pathname.indexOf(marker);
  const rest = idx >= 0 ? pathname.slice(idx + marker.length) : '';
  return rest.split('/').filter(Boolean);
}

Deno.serve(async (req: Request) => {
  const preflight = handleCorsPreflight(req);
  if (preflight) return preflight;

  const auth = await requireAuthenticatedUser(req);
  if ('response' in auth) return auth.response;
  const { ctx } = auth;

  const allowedRoles = ['dealer', 'workshop', 'factory_procurement'];
  if (!allowedRoles.includes(ctx.role)) {
    return errorResponse(403, 'FORBIDDEN', 'Role cannot access supplier inventory endpoints.');
  }

  const { data: dealer } = await ctx.client
    .from('dealers')
    .select('id, verification_status')
    .eq('owner_user_id', ctx.userId)
    .maybeSingle();

  if (!dealer) {
    return errorResponse(403, 'FORBIDDEN', 'Complete supplier onboarding before managing inventory.');
  }

  const url = new URL(req.url);
  const segments = getSubPath(url.pathname);

  // GET /api/inventory
  if (req.method === 'GET' && segments.length === 0) {
    const { data, error } = await ctx.client
      .from('inventory')
      .select('*, parts(*)')
      .eq('dealer_id', dealer.id)
      .order('updated_at', { ascending: false });

    if (error) return errorResponse(400, 'VALIDATION_ERROR', error.message);
    return jsonResponse({ inventory: data ?? [] });
  }

  // POST /api/inventory/import
  if (req.method === 'POST' && segments.length === 1 && segments[0] === 'import') {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return errorResponse(400, 'VALIDATION_ERROR', 'Invalid JSON body.');
    }
    const parsed = bulkImportSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(400, 'VALIDATION_ERROR', 'Invalid import batch.', {
        issues: parsed.error.flatten(),
      });
    }

    let importedCount = 0;
    const skipped: Array<{ row: number; reason: string }> = [];

    for (let i = 0; i < parsed.data.items.length; i += 1) {
      const row = parsed.data.items[i];
      const { data: createdPart, error: partErr } = await ctx.client
        .from('parts')
        .insert({
          name: row.part_name,
          part_number: row.part_number || null,
          brand: row.brand || null,
          category: row.category,
        })
        .select('id')
        .single();

      if (partErr || !createdPart) {
        skipped.push({ row: i + 1, reason: partErr?.message || 'Failed to create part' });
        continue;
      }

      const { error: invErr } = await ctx.client.from('inventory').insert({
        dealer_id: dealer.id,
        part_id: createdPart.id,
        quantity: row.quantity,
        minimum_quantity: 1,
        condition: row.condition,
        price: row.price,
        stock_status: computeStockStatus(row.quantity, 1),
        last_verified_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

      if (invErr) {
        skipped.push({ row: i + 1, reason: invErr.message });
      } else {
        importedCount += 1;
      }
    }

    return jsonResponse({ imported_count: importedCount, skipped });
  }

  // POST /api/inventory
  if (req.method === 'POST' && segments.length === 0) {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return errorResponse(400, 'VALIDATION_ERROR', 'Invalid JSON body.');
    }
    const parsed = createInventorySchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(400, 'VALIDATION_ERROR', 'Invalid inventory item payload.', {
        issues: parsed.error.flatten(),
      });
    }

    let partId = parsed.data.part_id ?? null;
    if (!partId && parsed.data.part) {
      const { data: newPart, error: partError } = await ctx.client
        .from('parts')
        .insert({
          part_number: parsed.data.part.part_number || null,
          name: parsed.data.part.name,
          brand: parsed.data.part.brand || null,
          category: parsed.data.part.category,
          description: parsed.data.part.description || null,
          compatible_machine: parsed.data.part.compatible_machine || null,
          compatible_codes: parsed.data.part.compatible_codes || null,
          weight_kg: parsed.data.part.weight_kg,
        })
        .select('id')
        .single();

      if (partError || !newPart) {
        return errorResponse(400, 'VALIDATION_ERROR', partError?.message || 'Unable to save part.');
      }
      partId = newPart.id;
    }

    const now = new Date().toISOString();
    const { data, error } = await ctx.client
      .from('inventory')
      .insert({
        dealer_id: dealer.id,
        part_id: partId,
        quantity: parsed.data.quantity,
        minimum_quantity: parsed.data.minimum_quantity,
        condition: parsed.data.condition,
        price: parsed.data.price,
        image_url: parsed.data.image_url ?? null,
        stock_status: computeStockStatus(parsed.data.quantity, parsed.data.minimum_quantity),
        last_verified_at: now,
        updated_at: now,
      })
      .select('*, parts(*)')
      .single();

    if (error) return errorResponse(400, 'VALIDATION_ERROR', error.message);
    return jsonResponse({ item: data }, 201);
  }

  // PATCH /api/inventory/{id}/confirm
  if (req.method === 'PATCH' && segments.length === 2 && segments[1] === 'confirm') {
    const id = segments[0];
    let body: unknown = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }
    const parsed = confirmInventorySchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(400, 'VALIDATION_ERROR', 'Invalid confirm payload.');
    }

    const { data: current } = await ctx.client
      .from('inventory')
      .select('quantity, minimum_quantity, price, reserved_quantity')
      .eq('id', id)
      .eq('dealer_id', dealer.id)
      .maybeSingle();

    if (!current) return errorResponse(404, 'NOT_FOUND', 'Inventory item not found.');

    const nextQty = parsed.data.quantity ?? current.quantity;
    if (nextQty < current.reserved_quantity) {
      return errorResponse(409, 'CONFLICT', 'Quantity cannot be less than reserved_quantity.');
    }

    const now = new Date().toISOString();
    const { data, error } = await ctx.client
      .from('inventory')
      .update({
        quantity: nextQty,
        price: parsed.data.price ?? current.price,
        stock_status: computeStockStatus(nextQty, current.minimum_quantity),
        last_verified_at: now,
        updated_at: now,
      })
      .eq('id', id)
      .eq('dealer_id', dealer.id)
      .select('*, parts(*)')
      .single();

    if (error) return errorResponse(400, 'VALIDATION_ERROR', error.message);
    return jsonResponse({ item: data });
  }

  // PATCH /api/inventory/{id}
  if (req.method === 'PATCH' && segments.length === 1) {
    const id = segments[0];
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return errorResponse(400, 'VALIDATION_ERROR', 'Invalid JSON body.');
    }
    const parsed = updateInventorySchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(400, 'VALIDATION_ERROR', 'Invalid update payload.');
    }

    const { data: current } = await ctx.client
      .from('inventory')
      .select('quantity, minimum_quantity, reserved_quantity')
      .eq('id', id)
      .eq('dealer_id', dealer.id)
      .maybeSingle();

    if (!current) return errorResponse(404, 'NOT_FOUND', 'Inventory item not found.');

    const nextQty = parsed.data.quantity ?? current.quantity;
    const nextMin = parsed.data.minimum_quantity ?? current.minimum_quantity;
    if (nextQty < current.reserved_quantity) {
      return errorResponse(409, 'CONFLICT', 'Quantity cannot be less than reserved_quantity.');
    }

    const nextStatus =
      parsed.data.stock_status === 'out_of_stock'
        ? 'out_of_stock'
        : computeStockStatus(nextQty, nextMin);

    const { data, error } = await ctx.client
      .from('inventory')
      .update({
        ...(parsed.data.quantity !== undefined ? { quantity: nextQty } : {}),
        ...(parsed.data.minimum_quantity !== undefined ? { minimum_quantity: nextMin } : {}),
        ...(parsed.data.condition !== undefined ? { condition: parsed.data.condition } : {}),
        ...(parsed.data.price !== undefined ? { price: parsed.data.price } : {}),
        ...(parsed.data.image_url !== undefined ? { image_url: parsed.data.image_url } : {}),
        stock_status: nextStatus,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('dealer_id', dealer.id)
      .select('*, parts(*)')
      .single();

    if (error) return errorResponse(400, 'VALIDATION_ERROR', error.message);
    return jsonResponse({ item: data });
  }

  // DELETE /api/inventory/{id}
  if (req.method === 'DELETE' && segments.length === 1) {
    const id = segments[0];
    const { error } = await ctx.client
      .from('inventory')
      .delete()
      .eq('id', id)
      .eq('dealer_id', dealer.id);

    if (error) return errorResponse(400, 'VALIDATION_ERROR', error.message);
    return jsonResponse({ deleted: true, id });
  }

  return errorResponse(404, 'NOT_FOUND', 'Inventory endpoint route not found.');
});
