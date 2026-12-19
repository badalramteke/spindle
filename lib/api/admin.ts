import {
  buildOrderAuditTimeline,
  type AuditTimelineEvent,
} from '@/lib/admin/auditTimeline';
import {
  isEdgeFunctionMarkedUnavailable,
  isEdgeUnavailableError,
  markEdgeFunctionUnavailable,
} from '@/lib/api/inventoryEdge';
import { sortRequestsByUrgency, type RequestRecord } from '@/lib/api/requests';
import type {
  DealerProfileRecord,
  FactoryProfileRecord,
} from '@/lib/auth/useAuthSession';
import type { OrderStatus, VerificationStatus } from '@/lib/constants';
import { getSupabaseClient } from '@/lib/supabaseClient';

export interface AdminFactoryVerificationItem extends FactoryProfileRecord {
  users?: { email: string; full_name: string } | null;
}

export interface AdminDealerVerificationItem extends DealerProfileRecord {
  users?: { email: string; full_name: string } | null;
}

export interface AdminRequestMonitorRecord extends RequestRecord {
  factories: { name: string; zone: string | null; phone: string } | null;
  confirmed_quote_count: number;
}

export interface AdminOrderMonitorRecord {
  id: string;
  request_id: string;
  status: OrderStatus;
  total_amount: number;
  quantity: number;
  payment_mode: string;
  created_at: string;
  receipt_confirmed_at: string | null;
  factories: { name: string } | null;
  dealers: { business_name: string } | null;
  requests: {
    description: string;
    created_at: string;
    urgency: string;
    parts: { name: string } | null;
  } | null;
  quotes: { confirmed_at: string | null } | null;
  deliveries: {
    status: string;
    provider_order_id: string | null;
    pickup_time: string | null;
    delivery_time: string | null;
  } | null;
}

export interface AdminAuditOrderItem {
  orderId: string;
  orderRef: string;
  partLabel: string;
  status: OrderStatus;
  factoryName: string;
  dealerName: string;
  timeline: AuditTimelineEvent[];
}

function unwrap<T>(val: unknown): T | null {
  if (Array.isArray(val)) return ((val[0] as T | undefined) ?? null);
  return ((val as T | null) ?? null);
}

export async function listAdminVerifications(
  status: VerificationStatus | 'all' = 'pending'
): Promise<{
  factories: AdminFactoryVerificationItem[];
  dealers: AdminDealerVerificationItem[];
}> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  if (!isEdgeFunctionMarkedUnavailable('admin-verifications')) {
    const { data, error } = await client.functions.invoke(
      `admin-verifications?status=${encodeURIComponent(status)}`,
      { method: 'GET' }
    );
    if (!error && data?.factories && data?.dealers) {
      return {
        factories: data.factories as AdminFactoryVerificationItem[],
        dealers: data.dealers as AdminDealerVerificationItem[],
      };
    }
    if (error && !isEdgeUnavailableError(error)) {
      throw new Error(error.message || 'Unable to load verifications.');
    }
    if (error) markEdgeFunctionUnavailable('admin-verifications');
  }

  let facQuery = client
    .from('factories')
    .select('*, users(email, full_name)')
    .order('created_at', { ascending: false });
  let dealerQuery = client
    .from('dealers')
    .select('*, users(email, full_name)')
    .order('created_at', { ascending: false });

  if (status !== 'all') {
    facQuery = facQuery.eq('verification_status', status);
    dealerQuery = dealerQuery.eq('verification_status', status);
  }

  const [facRes, dealerRes] = await Promise.all([facQuery, dealerQuery]);
  if (facRes.error) throw new Error(facRes.error.message);
  if (dealerRes.error) throw new Error(dealerRes.error.message);

  return {
    factories: (facRes.data ?? []).map((row) => ({
      ...(row as Record<string, unknown>),
      users: unwrap<{ email: string; full_name: string }>(row.users),
    })) as AdminFactoryVerificationItem[],
    dealers: (dealerRes.data ?? []).map((row) => ({
      ...(row as Record<string, unknown>),
      users: unwrap<{ email: string; full_name: string }>(row.users),
    })) as AdminDealerVerificationItem[],
  };
}

export async function reviewAdminVerification(
  entityType: 'factory' | 'dealer',
  entityId: string,
  status: 'verified' | 'rejected',
  rejectionReason?: string
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  if (!isEdgeFunctionMarkedUnavailable('admin-verifications')) {
    const { data, error } = await client.functions.invoke(
      `admin-verifications/${entityType}/${encodeURIComponent(entityId)}`,
      {
        method: 'PATCH',
        body: {
          verification_status: status,
          rejection_reason: rejectionReason?.trim() || undefined,
        },
      }
    );
    if (!error && data?.result) return;
    if (error && !isEdgeUnavailableError(error)) {
      throw new Error(error.message || 'Unable to save verification decision.');
    }
    if (error) markEdgeFunctionUnavailable('admin-verifications');
  }

  const { error: rpcError } = await client.rpc('admin_review_verification', {
    p_entity_type: entityType,
    p_entity_id: entityId,
    p_verification_status: status,
    p_rejection_reason: rejectionReason?.trim() || null,
  });

  if (rpcError) {
    throw new Error(
      rpcError.message ||
        'Run supabase/migrations/20261216000009_phase7_admin_and_disputes.sql in Supabase SQL Editor first.'
    );
  }
}

export async function listAdminRequestsMonitor(): Promise<AdminRequestMonitorRecord[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  const { data, error } = await client
    .from('requests')
    .select('*, parts(*), factories(name, zone, phone), quotes(id, status)')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) throw new Error(error.message);

  const mapped = (data ?? []).map((row) => {
    const quotes = Array.isArray(row.quotes)
      ? (row.quotes as Array<{ status: string }>)
      : [];
    const confirmedQuoteCount = quotes.filter(
      (q) => q.status === 'confirmed' || q.status === 'selected'
    ).length;

    return {
      ...(row as unknown as RequestRecord),
      parts: unwrap<RequestRecord['parts']>(row.parts),
      factories: unwrap<AdminRequestMonitorRecord['factories']>(row.factories),
      confirmed_quote_count: confirmedQuoteCount,
    } as AdminRequestMonitorRecord;
  });

  return sortRequestsByUrgency(mapped);
}

export async function listAdminOrdersMonitor(): Promise<AdminOrderMonitorRecord[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  const { data, error } = await client
    .from('orders')
    .select(
      'id, request_id, status, total_amount, quantity, payment_mode, created_at, receipt_confirmed_at, factories(name), dealers(business_name), requests(description, created_at, urgency, parts(name)), quotes(confirmed_at), deliveries(status, provider_order_id, pickup_time, delivery_time)'
    )
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) throw new Error(error.message);

  const rows = (data ?? []).map((raw) => {
    const req = unwrap<Record<string, unknown>>(raw.requests);
    return {
      id: raw.id as string,
      request_id: raw.request_id as string,
      status: raw.status as OrderStatus,
      total_amount: Number(raw.total_amount),
      quantity: Number(raw.quantity),
      payment_mode: raw.payment_mode as string,
      created_at: raw.created_at as string,
      receipt_confirmed_at: (raw.receipt_confirmed_at as string | null) ?? null,
      factories: unwrap<AdminOrderMonitorRecord['factories']>(raw.factories),
      dealers: unwrap<AdminOrderMonitorRecord['dealers']>(raw.dealers),
      requests: req
        ? {
            description: req.description as string,
            created_at: req.created_at as string,
            urgency: req.urgency as string,
            parts: unwrap<{ name: string }>(req.parts),
          }
        : null,
      quotes: unwrap<AdminOrderMonitorRecord['quotes']>(raw.quotes),
      deliveries: unwrap<AdminOrderMonitorRecord['deliveries']>(raw.deliveries),
    };
  });

  // Pin disputed orders at the very top
  return rows.sort((a, b) => {
    if (a.status === 'disputed' && b.status !== 'disputed') return -1;
    if (a.status !== 'disputed' && b.status === 'disputed') return 1;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}

export async function listAdminAuditBundles(
  orders: AdminOrderMonitorRecord[]
): Promise<AdminAuditOrderItem[]> {
  const client = getSupabaseClient();
  if (!client || orders.length === 0) return [];

  const { data: alerts } = await client
    .from('alerts')
    .select('id, order_id, request_id, type, title, message, created_at')
    .order('created_at', { ascending: false })
    .limit(300);

  const alertRows = (alerts ?? []) as Array<{
    id: string;
    order_id: string | null;
    request_id: string | null;
    type: string;
    title: string;
    message: string;
    created_at: string;
  }>;

  return orders.map((order) => {
    const relatedAlerts = alertRows.filter(
      (a) => a.order_id === order.id || (a.request_id && a.request_id === order.request_id)
    );
    return {
      orderId: order.id,
      orderRef: order.id.slice(0, 8).toUpperCase(),
      partLabel: order.requests?.parts?.name || order.requests?.description || 'Spare Part Order',
      status: order.status,
      factoryName: order.factories?.name ?? 'Factory',
      dealerName: order.dealers?.business_name ?? 'Supplier',
      timeline: buildOrderAuditTimeline({
        orderId: order.id,
        requestCreatedAt: order.requests?.created_at ?? null,
        requestDescription: order.requests?.description ?? null,
        quoteConfirmedAt: order.quotes?.confirmed_at ?? null,
        orderCreatedAt: order.created_at,
        orderStatus: order.status,
        pickupTime: order.deliveries?.pickup_time ?? null,
        deliveryTime: order.deliveries?.delivery_time ?? null,
        receiptConfirmedAt: order.receipt_confirmed_at,
        alerts: relatedAlerts,
      }),
    };
  });
}

export async function flagOrderDispute(orderId: string, reason: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  const { error } = await client.rpc('flag_order_dispute', {
    p_order_id: orderId,
    p_reason: reason.trim() || null,
  });

  if (error) {
    throw new Error(error.message || 'Unable to flag order dispute.');
  }
}

export async function resolveOrderDispute(
  orderId: string,
  resolution: 'receipt_confirmed' | 'cancelled',
  note?: string
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured in .env.local.');

  const { error } = await client.rpc('resolve_order_dispute', {
    p_order_id: orderId,
    p_resolution: resolution,
    p_note: note?.trim() || null,
  });

  if (error) {
    throw new Error(error.message || 'Unable to resolve order dispute.');
  }
}
