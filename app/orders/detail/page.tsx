'use client';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AppShell } from '@/components/layout/AppShell';
import { GatePassSlipView } from '@/components/orders/GatePassSlipView';
import { getDeliveryForOrder, type DeliveryRecord } from '@/lib/api/deliveries';
import {
  getOrderDetail,
  getRatingForOrder,
  type OrderRatingRecord,
  type OrderRecord,
} from '@/lib/api/orders';
import { getRoleHomeRoute } from '@/lib/auth/roleRoutes';
import type { UserRole } from '@/lib/constants';
import { getSupabaseClient } from '@/lib/supabaseClient';

function OrderDetailContent({
  backHref,
  viewerRole,
}: {
  backHref: string;
  viewerRole: UserRole;
}) {
  const searchParams = useSearchParams();
  const orderId = searchParams.get('id');
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [delivery, setDelivery] = useState<DeliveryRecord | null>(null);
  const [rating, setRating] = useState<OrderRatingRecord | null>(null);
  const [loading, setLoading] = useState(Boolean(orderId));
  const [error, setError] = useState<string | null>(null);

  const loadOrderBundle = useCallback(async () => {
    if (!orderId) {
      setLoading(false);
      return;
    }

    setError(null);
    try {
      const [orderRow, deliveryRow, ratingRow] = await Promise.all([
        getOrderDetail(orderId),
        getDeliveryForOrder(orderId),
        getRatingForOrder(orderId),
      ]);
      setOrder(orderRow);
      setDelivery(deliveryRow);
      setRating(ratingRow);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load order.');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    setLoading(Boolean(orderId));
    void loadOrderBundle();
  }, [orderId, loadOrderBundle]);

  // Live Supabase Realtime subscription for delivery status updates
  useEffect(() => {
    if (!orderId) return;
    const client = getSupabaseClient();
    if (!client) return;

    const channel = client
      .channel(`delivery-order-${orderId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'deliveries',
          filter: `order_id=eq.${orderId}`,
        },
        (payload) => {
          if (payload.new && typeof payload.new === 'object' && 'id' in payload.new) {
            setDelivery(payload.new as DeliveryRecord);
            void loadOrderBundle();
          }
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [orderId, loadOrderBundle]);

  if (loading) {
    return (
      <div className="rounded-bento bg-surface-white border border-outline-subtle p-8 text-center text-body-sm text-slate-ink">
        Loading order gate-pass slip...
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="rounded-bento bg-surface-white border border-outline-subtle p-6 flex flex-col items-start gap-3">
        <h1 className="font-headline text-headline-home text-on-surface">
          {error ? 'Unable to load order' : 'Order not found'}
        </h1>
        <p className="font-body text-body-sm text-slate-ink">
          {error ??
            'Only the owning factory, assigned supplier, or an admin can view this order gate pass.'}
        </p>
        <Link
          href={backHref}
          className="h-9 px-4 rounded-full bg-primary text-on-primary font-label text-label-micro inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Workspace</span>
        </Link>
      </div>
    );
  }

  return (
    <GatePassSlipView
      order={order}
      delivery={delivery}
      rating={rating}
      viewerRole={viewerRole}
      backHref={backHref}
      onRefresh={loadOrderBundle}
      onDeliveryChange={setDelivery}
      onRatingChange={setRating}
    />
  );
}

export default function OrderDetailPage() {
  return (
    <AppShell>
      <ProtectedRoute
        allowedRoles={[
          'factory_maintenance',
          'factory_procurement',
          'dealer',
          'workshop',
          'admin',
        ]}
      >
        {(auth) => {
          const viewerRole = auth.profile!.role;
          const backHref = getRoleHomeRoute(viewerRole);
          return (
            <Suspense
              fallback={
                <div className="rounded-bento bg-surface-white border border-outline-subtle p-8 text-center text-body-sm text-slate-ink">
                  Loading order gate-pass slip...
                </div>
              }
            >
              <OrderDetailContent backHref={backHref} viewerRole={viewerRole} />
            </Suspense>
          );
        }}
      </ProtectedRoute>
    </AppShell>
  );
}
