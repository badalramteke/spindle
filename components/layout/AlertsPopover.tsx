'use client';

import { Bell, CheckCircle2, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import {
  listUserAlerts,
  markAlertRead,
  subscribeToUserAlerts,
  type AlertRecord,
} from '@/lib/api/alerts';
import { useAuthSession } from '@/lib/auth/useAuthSession';
import { formatRelativeVerifiedTime } from '@/lib/inventory/freshness';

export function AlertsPopover() {
  const { session, profile } = useAuthSession();
  const userId = session?.user?.id ?? null;

  const alertsRef = useRef<HTMLDivElement | null>(null);
  const [alertsOpen, setAlertsOpen] = useState<boolean>(false);
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);

  useEffect(() => {
    if (!userId) {
      setAlerts([]);
      return;
    }

    let active = true;
    void listUserAlerts(userId)
      .then((rows) => {
        if (active) setAlerts(rows);
      })
      .catch(() => {
        if (active) setAlerts([]);
      });

    const unsubscribe = subscribeToUserAlerts(userId, (newAlert) => {
      setAlerts((prev) => [newAlert, ...prev.filter((a) => a.id !== newAlert.id)].slice(0, 30));
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [userId]);

  useEffect(() => {
    if (!alertsOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (alertsRef.current && !alertsRef.current.contains(event.target as Node)) {
        setAlertsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAlertsOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [alertsOpen]);

  const unreadAlerts = alerts.filter((a) => !a.is_read);
  const unreadCount = unreadAlerts.length;

  const handleMarkOneRead = async (alertId: string) => {
    if (!userId) return;
    setAlerts((prev) => prev.map((a) => (a.id === alertId ? { ...a, is_read: true } : a)));
    try {
      await markAlertRead(userId, alertId);
    } catch {
      // Ignore transient error
    }
  };

  const handleMarkAllRead = async () => {
    if (!userId) return;
    const ids = unreadAlerts.map((a) => a.id);
    setAlerts((prev) => prev.map((a) => ({ ...a, is_read: true })));
    await Promise.allSettled(ids.map((id) => markAlertRead(userId, id)));
  };

  const resolveAlertHref = (alert: AlertRecord): string | null => {
    if (alert.type === 'urgent_request') {
      return '/supplier';
    }
    if (alert.request_id && (profile?.role === 'factory_maintenance' || profile?.role === 'factory_procurement')) {
      return `/factory/requests/detail?id=${encodeURIComponent(alert.request_id)}`;
    }
    return null;
  };

  return (
    <div ref={alertsRef} className="relative">
      <button
        type="button"
        aria-label={`Alerts (${unreadCount} unread)`}
        aria-expanded={alertsOpen}
        onClick={() => setAlertsOpen((prev) => !prev)}
        className="relative w-10 h-10 rounded-full bg-surface-white border border-outline-subtle text-on-surface inline-flex items-center justify-center hover:bg-secondary active:scale-[0.96] transition-transform duration-press"
      >
        <Bell className="w-4 h-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-crimson-urgent ring-2 ring-surface-white"
            aria-hidden="true"
          />
        )}
      </button>

      {alertsOpen && (
        <div
          role="dialog"
          aria-label="Cluster alerts"
          className="popover-panel fixed sm:absolute right-4 sm:right-0 top-16 sm:top-12 w-[min(90dvw,22rem)] rounded-bento bg-surface-white border border-outline-subtle shadow-xl p-4 z-50 flex flex-col gap-3 whitespace-normal"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-title text-title-card-sm text-on-surface">Live Alerts</p>
              <p className="font-body text-body-sm text-slate-ink">
                {userId ? 'Realtime cluster notifications' : 'Sign in to receive live alerts'}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close alerts panel"
              onClick={() => setAlertsOpen(false)}
              className="w-8 h-8 rounded-full hover:bg-surface flex items-center justify-center text-muted-ink"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {alerts.length === 0 ? (
            <p className="rounded-lg bg-surface-warm border border-outline-subtle p-3 text-body-sm text-slate-ink">
              {userId ? 'All caught up—no alerts yet.' : 'No alerts available while signed out.'}
            </p>
          ) : (
            <div className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-0.5">
              {alerts.map((alert) => {
                const href = resolveAlertHref(alert);
                const inner = (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-title text-title-card-sm text-on-surface">
                        {alert.title}
                      </span>
                      <span className="font-label text-[11px] text-muted-ink shrink-0 tabular-nums">
                        {formatRelativeVerifiedTime(alert.created_at)}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-slate-ink">{alert.message}</p>
                  </>
                );

                return (
                  <div
                    key={alert.id}
                    className={`rounded-lg border p-3 flex flex-col gap-1 ${
                      alert.is_read
                        ? 'bg-surface-warm border-outline-subtle opacity-80'
                        : 'bg-mint-surface/50 border-live-green/30'
                    }`}
                  >
                    {href ? (
                      <Link
                        href={href}
                        onClick={() => {
                          setAlertsOpen(false);
                          if (!alert.is_read) void handleMarkOneRead(alert.id);
                        }}
                        className="flex flex-col gap-1"
                      >
                        {inner}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (!alert.is_read) void handleMarkOneRead(alert.id);
                        }}
                        className="text-left flex flex-col gap-1"
                      >
                        {inner}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void handleMarkAllRead()}
              className="h-9 px-3 rounded-full bg-secondary text-on-secondary hover:bg-secondary-hover font-label text-label-micro inline-flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mark all read ({unreadCount})</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
