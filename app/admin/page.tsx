'use client';

import { RefreshCw, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AuditTimelineTab } from '@/components/admin/AuditTimelineTab';
import { DisputesAndOrdersTab } from '@/components/admin/DisputesAndOrdersTab';
import { RequestMonitorTab } from '@/components/admin/RequestMonitorTab';
import { VerificationQueueTab } from '@/components/admin/VerificationQueueTab';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AppShell } from '@/components/layout/AppShell';
import {
  AnimatedCounter,
  ShimmerCardGrid,
  SlidingPillTabs,
} from '@/components/ui/MotionPrimitives';
import { VisualGuideTourButton } from '@/components/ui/VisualGuideTourButton';
import { VisualWorkflowStrip } from '@/components/ui/VisualWorkflowStrip';
import {
  listAdminAuditBundles,
  listAdminOrdersMonitor,
  listAdminRequestsMonitor,
  listAdminVerifications,
  type AdminAuditOrderItem,
  type AdminDealerVerificationItem,
  type AdminFactoryVerificationItem,
  type AdminOrderMonitorRecord,
  type AdminRequestMonitorRecord,
} from '@/lib/api/admin';
import type { VerificationStatus } from '@/lib/constants';

type AdminTab = 'verifications' | 'requests' | 'orders' | 'audit';

function AdminDashboardContent({ fullName }: { fullName: string }) {
  const [activeTab, setActiveTab] = useState<AdminTab>('verifications');
  const [statusFilter, setStatusFilter] = useState<VerificationStatus | 'all'>('pending');
  const [factories, setFactories] = useState<AdminFactoryVerificationItem[]>([]);
  const [dealers, setDealers] = useState<AdminDealerVerificationItem[]>([]);
  const [requests, setRequests] = useState<AdminRequestMonitorRecord[]>([]);
  const [orders, setOrders] = useState<AdminOrderMonitorRecord[]>([]);
  const [auditItems, setAuditItems] = useState<AdminAuditOrderItem[]>([]);
  const [pendingTotal, setPendingTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [verifRes, pendingRes, reqRows, orderRows] = await Promise.all([
        listAdminVerifications(statusFilter),
        statusFilter === 'pending'
          ? Promise.resolve(null)
          : listAdminVerifications('pending'),
        listAdminRequestsMonitor(),
        listAdminOrdersMonitor(),
      ]);

      setFactories(verifRes.factories);
      setDealers(verifRes.dealers);
      setPendingTotal(
        pendingRes
          ? pendingRes.factories.length + pendingRes.dealers.length
          : verifRes.factories.length + verifRes.dealers.length
      );
      setRequests(reqRows);
      setOrders(orderRows);

      const timelineRows = await listAdminAuditBundles(orderRows);
      setAuditItems(timelineRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin operations data.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const criticalOpenCount = requests.filter(
    (r) => r.urgency === 'critical' && (r.status === 'open' || r.status === 'quotes_received')
  ).length;
  const disputedCount = orders.filter((o) => o.status === 'disputed').length;

  return (
    <div className="flex flex-col gap-5">
      {/* Header Banner */}
      <div className="rounded-hero bg-primary text-on-primary p-6 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4 shadow-md">
        <div>
          <span className="inline-flex items-center gap-1.5 font-label text-[11px] uppercase tracking-wider text-live-green">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Platform Operations</span>
          </span>
          <h1 className="font-display text-[36px] sm:text-[42px] leading-tight text-cream-display mt-1">
            Admin Console
          </h1>
          <p className="font-body text-body-sm text-secondary">
            Signed in as {fullName} • Hingna MIDC Verification, Monitoring &amp; Dispute Resolution
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-end">
          <VisualGuideTourButton tourId="admin" tone="dark" />
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadAll()}
            className="btn-press h-9 px-4 rounded-full bg-white/15 border border-white/25 text-cream-display hover:bg-white/25 font-label text-label-micro inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      <VisualWorkflowStrip variant="admin" />

      {/* KPI Bento Row */}
      <div data-tour="admin-kpis" className="stagger-grid grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="card-smooth rounded-bento bg-amber-soft border border-amber-border p-4">
          <span className="font-label text-[11px] uppercase text-muted-ink">Pending Verifications</span>
          <p className="font-display text-[40px] leading-tight text-on-surface mt-1">
            <AnimatedCounter value={pendingTotal} />
          </p>
        </div>
        <div className="card-smooth rounded-bento bg-blush-surface border border-blush-border p-4">
          <span className="font-label text-[11px] uppercase text-crimson-urgent">Critical Open</span>
          <p className="font-display text-[40px] leading-tight text-crimson-urgent mt-1">
            <AnimatedCounter value={criticalOpenCount} />
          </p>
        </div>
        <div className="card-smooth rounded-bento bg-surface-white border border-outline-subtle p-4 shadow-sm">
          <span className="font-label text-[11px] uppercase text-muted-ink">Disputed Orders</span>
          <p className="font-display text-[40px] leading-tight text-on-surface mt-1">
            <AnimatedCounter value={disputedCount} />
          </p>
        </div>
        <div className="card-smooth rounded-bento bg-mint-surface border border-live-green/35 p-4">
          <span className="font-label text-[11px] uppercase text-green-ink">Total Orders</span>
          <p className="font-display text-[40px] leading-tight text-green-ink mt-1">
            <AnimatedCounter value={orders.length} />
          </p>
        </div>
      </div>

      {/* Gliding Capsule Navigation Tabs */}
      <div data-tour="admin-tabs">
        <SlidingPillTabs<AdminTab>
          ariaLabel="Admin sections"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { id: 'verifications', label: `Verifications (${pendingTotal})` },
            { id: 'requests', label: `Requests (${requests.length})` },
            { id: 'orders', label: `Disputes & Orders (${orders.length})` },
            { id: 'audit', label: 'Audit Trail' },
          ]}
        />
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-blush-surface border border-blush-border px-4 py-2.5 text-body-sm text-crimson-urgent"
        >
          {error}
        </p>
      )}

      {loading ? (
        <ShimmerCardGrid count={4} columnsClass="grid-cols-1 md:grid-cols-2" />
      ) : activeTab === 'verifications' ? (
        <VerificationQueueTab
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          factories={factories}
          dealers={dealers}
          onReviewed={loadAll}
        />
      ) : activeTab === 'requests' ? (
        <RequestMonitorTab requests={requests} />
      ) : activeTab === 'orders' ? (
        <DisputesAndOrdersTab orders={orders} onResolved={loadAll} />
      ) : (
        <AuditTimelineTab items={auditItems} />
      )}
    </div>
  );
}

export default function AdminWorkspacePage() {
  return (
    <AppShell>
      <ProtectedRoute allowedRoles={['admin']}>
        {(auth) => <AdminDashboardContent fullName={auth.profile!.full_name} />}
      </ProtectedRoute>
    </AppShell>
  );
}
