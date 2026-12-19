'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AnimatedCounter,
  ShimmerCardGrid,
  SlidingPillTabs,
} from '@/components/ui/MotionPrimitives';
import {
  cancelFactoryRequest,
  listFactoryRequests,
  type RequestRecord,
} from '@/lib/api/requests';
import { RequestCard } from './RequestCard';
import { REQUEST_TABS, type RequestTabId } from './requestMeta';

interface FactoryRequestsBoardProps {
  factoryId: string;
}

export function FactoryRequestsBoard({ factoryId }: FactoryRequestsBoardProps) {
  const [requests, setRequests] = useState<RequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<RequestTabId>('open');
  const [error, setError] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listFactoryRequests(factoryId);
      setRequests(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load requests.');
    } finally {
      setLoading(false);
    }
  }, [factoryId]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const counts = useMemo(() => {
    const open = requests.filter((r) => r.status === 'open' || r.status === 'quotes_received').length;
    const critical = requests.filter(
      (r) => r.urgency === 'critical' && (r.status === 'open' || r.status === 'quotes_received')
    ).length;
    const completed = requests.filter((r) => r.status === 'completed').length;
    return { open, critical, completed };
  }, [requests]);

  const activeTabDef = REQUEST_TABS.find((t) => t.id === activeTab) ?? REQUEST_TABS[0];
  const visibleRequests = useMemo(
    () => requests.filter((r) => activeTabDef.statuses.includes(r.status)),
    [requests, activeTabDef]
  );

  const handleCancel = async (request: RequestRecord) => {
    setBusyId(request.id);
    setError(null);
    try {
      await cancelFactoryRequest(factoryId, request);
      await loadRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel request.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="flex flex-col gap-4">
      {/* Structured KPI Row */}
      <div data-tour="factory-kpis" className="stagger-grid grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="card-smooth rounded-bento bg-surface-white border border-outline-subtle p-3.5 sm:p-4 shadow-sm flex flex-col justify-between">
          <span className="font-label text-label-micro text-slate-ink">Open</span>
          <p className="font-display text-[36px] sm:text-[42px] leading-tight text-on-surface mt-1">
            <AnimatedCounter value={counts.open} />
          </p>
        </div>
        <div className="card-smooth rounded-bento bg-blush-surface border border-blush-border p-3.5 sm:p-4 flex flex-col justify-between">
          <span className="font-label text-label-micro text-crimson-urgent">Critical</span>
          <p className="font-display text-[36px] sm:text-[42px] leading-tight text-crimson-urgent mt-1">
            <AnimatedCounter value={counts.critical} />
          </p>
        </div>
        <div className="card-smooth rounded-bento bg-mint-surface border border-live-green/25 p-3.5 sm:p-4 flex flex-col justify-between">
          <span className="font-label text-label-micro text-green-ink">Completed</span>
          <p className="font-display text-[36px] sm:text-[42px] leading-tight text-green-ink mt-1">
            <AnimatedCounter value={counts.completed} />
          </p>
        </div>
      </div>

      {/* Gliding Capsule Tabs */}
      <div data-tour="factory-tabs">
        <SlidingPillTabs
          role="group"
          ariaLabel="Filter requests"
          value={activeTab}
          onChange={setActiveTab}
          options={REQUEST_TABS.map((tab) => ({
            id: tab.id,
            label: `${tab.label} (${requests.filter((r) => tab.statuses.includes(r.status)).length})`,
          }))}
        />
      </div>

      {error && (
        <p className="rounded-xl bg-blush-surface border border-blush-border px-4 py-2.5 text-body-sm text-crimson-urgent">
          {error}
        </p>
      )}

      {loading ? (
        <ShimmerCardGrid count={3} columnsClass="grid-cols-1 md:grid-cols-2 lg:grid-cols-3" />
      ) : visibleRequests.length === 0 ? (
        <div className="rounded-bento bg-surface-warm border border-outline-subtle p-8 text-center flex flex-col items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/illustrations/empty-requests.jpg"
            alt=""
            className="w-28 h-28 object-cover rounded-2xl mix-blend-multiply"
          />
          <div>
            <p className="font-title text-title-card text-on-surface">
              No {activeTabDef.label.toLowerCase()} requests
            </p>
            <p className="font-body text-body-sm text-slate-ink mt-0.5">
              Need a bearing, sensor, belt, valve, or motor? Raise a request in seconds.
            </p>
          </div>
          <Link
            href="/factory/request/new"
            className="btn-press h-10 px-5 rounded-full bg-coral-vermilion text-primary font-label text-label-pill inline-flex items-center gap-1.5"
          >
            <span>+ Raise Spare-Part Request</span>
          </Link>
        </div>
      ) : (
        <div className="stagger-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleRequests.map((req) => (
            <RequestCard
              key={req.id}
              request={req}
              busy={busyId === req.id}
              onCancel={(it) => void handleCancel(it)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
