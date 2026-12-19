import {
  isEdgeFunctionMarkedUnavailable,
  isEdgeUnavailableError,
  markEdgeFunctionUnavailable,
} from '@/lib/api/inventoryEdge';
import type {
  HingnaZoneId,
  OrderStatus,
  PartCategory,
  PartCondition,
  PaymentMode,
  RequestUrgency,
  SupplierType,
} from '@/lib/constants';
import { getSupabaseClient } from '@/lib/supabaseClient';
import {
  confirmReceiptSchema,
  createOrderSchema,
  createRatingSchema,
  type ConfirmReceiptInput,
  type CreateOrderInput,
  type CreateRatingInput,
} from '@/lib/validators';

export interface OrderRatingRecord {
  id: string;
  order_id: string;
  factory_id: string;
  dealer_id: string;
  stars: number;
  tags: string[] | null;
  comment: string | null;
  created_at: string;
}

export interface OrderRecord {
  id: string;
  request_id: string;
  quote_id: string;
  factory_id: string;
  dealer_id: string;
  total_amount: number;
  status: OrderStatus;
  created_at: string;
  quantity: number;
  payment_mode: PaymentMode;
  handover_otp: string | null;
  receipt_confirmed_at: string | null;
  requests: {
    description: string;
    search_query: string | null;
    category: PartCategory | null;
    urgency: RequestUrgency;
    machine_name: string | null;
    parts: {
      name: string;
      part_number: string | null;
      brand: string | null;
      category: PartCategory;
      weight_kg: number;
    } | null;
  } | null;
  factories: {
    name: string;
    address: string;
    zone: HingnaZoneId | null;
    phone: string;
    contact_person?: string;
    latitude?: number | null;
    longitude?: number | null;
  } | null;
  dealers: {
    business_name: string;
    address: string;
    zone: HingnaZoneId | null;
    phone: string;
    supplier_type: SupplierType;
    latitude?: number | null;
    longitude?: number | null;
  } | null;
  quotes: {
    price: number;
    delivery_fee: number;
    estimated_delivery_time: number;
    condition: PartCondition;
    notes?: string | null;
  } | null;
}

export const PAYMENT_MODE_LABELS: Readonly<Record<PaymentMode, string>> = {
  upi_on_delivery: 'UPI on Delivery',
  cash_on_delivery: 'Cash on Delivery',
  b2b_credit: 'B2B Credit (Invoice)',
};

export const ORDER_STATUS_META: Readonly<
  Record<OrderStatus, { label: string; badgeClass: string }>
> = {
  reserved: {
    label: 'Reserved',
    badgeClass: 'bg-amber-surface text-on-surface border-amber-border',
  },
  in_delivery: {
    label: 'In Delivery',
    badgeClass: 'bg-sand-surface text-on-surface border-amber-border',
  },
  delivered: {
    label: 'Delivered',
    badgeClass: 'bg-mint-surface text-green-ink border-live-green/35',
  },
  receipt_confirmed: {
    label: 'Receipt Confirmed',
    badgeClass: 'bg-mint-surface text-green-ink border-live-green/40',
  },
  cancelled: {
    label: 'Cancelled',
    badgeClass: 'bg-chip-bg text-muted-ink border-outline-subtle',
  },
  disputed: {
    label: 'Disputed',
    badgeClass: 'bg-blush-surface text-crimson-urgent border-blush-border',
  },
};

function normalizeOrder(raw: Record<string, unknown>): OrderRecord {
  const unwrap = <T>(v: unknown): T | null =>
    Array.isArray(v) ? ((v[0] as T | undefined) ?? null) : ((v as T | null) ?? null);
  const reqRaw = unwrap<Record<string, unknown>>(raw.requests);
  const quoteRaw = unwrap<Record<string, unknown>>(raw.quotes);

  return {
    ...(raw as unknown as OrderRecord),
    total_amount: Number(raw.total_amount),
    requests: reqRaw
      ? {
          ...(reqRaw as unknown as NonNullable<OrderRecord['requests']>),
          parts: unwrap<NonNullable<NonNullable<OrderRecord['requests']>['parts']>>(reqRaw.parts),
        }
      : null,
    factories: unwrap<OrderRecord['factories']>(raw.factories),
    dealers: unwrap<OrderRecord['dealers']>(raw.dealers),
    quotes: quoteRaw
      ? {
          ...(quoteRaw as unknown as NonNullable<OrderRecord['quotes']>),
          price: Number(quoteRaw.price),
          delivery_fee: Number(quoteRaw.delivery_fee ?? 0),
        }
      : null,
  };
}

export async function reserveOrder(input: CreateOrderInput): Promise<{ id: string }> {
  const parsed = createOrderSchema.parse(input);
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  if (!isEdgeFunctionMarkedUnavailable('orders')) {
    const { data, error } = await client.functions.invoke('orders', {
      method: 'POST',
      body: { ...parsed },
    });
    if (!error && data?.order?.id) {
      return { id: data.order.id as string };
    }
    if (error && !isEdgeUnavailableError(error)) {
      throw new Error(error.message || 'Unable to reserve order.');
    }
    if (error) markEdgeFunctionUnavailable('orders');
  }

  const { data: rpcOrder, error: rpcError } = await client.rpc('reserve_order_atomic', {
    p_request_id: parsed.request_id,
    p_quote_id: parsed.quote_id,
    p_payment_mode: parsed.payment_mode,
  });

  if (rpcError || !rpcOrder?.id) {
    throw new Error(
      rpcError?.message ||
        'Run supabase/migrations/20261216000007_phase5_quotes_and_orders.sql in Supabase SQL Editor first.'
    );
  }

  return { id: rpcOrder.id as string };
}

export async function listOrders(): Promise<OrderRecord[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  const { data, error } = await client
    .from('orders')
    .select(
      '*, requests(description, search_query, category, urgency, machine_name, parts(name, part_number, brand, category, weight_kg)), factories(name, address, zone, phone), dealers(business_name, address, zone, phone, supplier_type), quotes(price, delivery_fee, estimated_delivery_time, condition)'
    )
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => normalizeOrder(row as Record<string, unknown>));
}

export async function getOrderDetail(orderId: string): Promise<OrderRecord | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data, error } = await client
    .from('orders')
    .select(
      '*, requests(description, search_query, category, urgency, machine_name, parts(name, part_number, brand, category, weight_kg)), factories(name, address, zone, phone, contact_person, latitude, longitude), dealers(business_name, address, zone, phone, supplier_type, latitude, longitude), quotes(price, delivery_fee, estimated_delivery_time, condition, notes)'
    )
    .eq('id', orderId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data ? normalizeOrder(data as Record<string, unknown>) : null;
}

export async function getOrderIdForRequest(requestId: string): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client
    .from('orders')
    .select('id')
    .eq('request_id', requestId)
    .maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

export async function confirmOrderReceipt(
  orderId: string,
  input: ConfirmReceiptInput
): Promise<void> {
  const parsed = confirmReceiptSchema.parse(input);
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  if (!isEdgeFunctionMarkedUnavailable('orders')) {
    const { data, error } = await client.functions.invoke(
      `orders/${encodeURIComponent(orderId)}/confirm-receipt`,
      {
        method: 'PATCH',
        body: { ...parsed },
      }
    );
    if (!error && data?.order) return;
    if (error && !isEdgeUnavailableError(error)) {
      throw new Error(error.message || 'Unable to confirm receipt.');
    }
    if (error) markEdgeFunctionUnavailable('orders');
  }

  const { error: rpcError } = await client.rpc('confirm_order_receipt', {
    p_order_id: orderId,
    p_handover_otp: parsed.handover_otp,
  });

  if (rpcError) {
    throw new Error(rpcError.message || 'Unable to confirm order receipt.');
  }
}

export async function submitOrderRating(
  orderId: string,
  input: CreateRatingInput
): Promise<OrderRatingRecord> {
  const parsed = createRatingSchema.parse(input);
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  if (!isEdgeFunctionMarkedUnavailable('orders')) {
    const { data, error } = await client.functions.invoke(
      `orders/${encodeURIComponent(orderId)}/rating`,
      {
        method: 'POST',
        body: { ...parsed },
      }
    );
    if (!error && data?.rating) {
      return data.rating as OrderRatingRecord;
    }
    if (error && !isEdgeUnavailableError(error)) {
      throw new Error(error.message || 'Unable to submit rating.');
    }
    if (error) markEdgeFunctionUnavailable('orders');
  }

  const { data: rpcRating, error: rpcError } = await client.rpc('submit_order_rating', {
    p_order_id: orderId,
    p_stars: parsed.stars,
    p_tags: parsed.tags ?? null,
    p_comment: parsed.comment ?? null,
  });

  if (rpcError || !rpcRating) {
    throw new Error(rpcError?.message || 'Unable to submit supplier rating.');
  }

  return rpcRating as OrderRatingRecord;
}

export async function getRatingForOrder(orderId: string): Promise<OrderRatingRecord | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data, error } = await client
    .from('ratings')
    .select('*')
    .eq('order_id', orderId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as OrderRatingRecord | null) ?? null;
}
