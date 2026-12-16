'use client';

import { Bell, CheckCircle2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PHASE_0_ALERTS } from '@/data/phase0PreviewData';

export function AlertsPopover() {
  const alertsRef = useRef<HTMLDivElement | null>(null);
  const [alertsOpen, setAlertsOpen] = useState<boolean>(false);
  const [unreadCount, setUnreadCount] = useState<number>(PHASE_0_ALERTS.length);

  useEffect(() => {
    if (!alertsOpen) {
      return;
    }
    const handlePointerDown = (event: MouseEvent) => {
      if (alertsRef.current && !alertsRef.current.contains(event.target as Node)) {
        setAlertsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAlertsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [alertsOpen]);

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
          aria-label="Phase 0 alerts preview"
          className="fixed sm:absolute right-4 sm:right-0 top-16 sm:top-12 w-[min(90dvw,20rem)] rounded-bento bg-surface-white border border-outline-subtle shadow-xl p-4 z-50 flex flex-col gap-3 whitespace-normal"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-title text-title-card-sm text-on-surface">
                Cluster Alerts Preview
              </p>
              <p className="font-body text-body-sm text-slate-ink">
                Supabase Realtime channel (Phase 4)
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

          <div className="flex flex-col gap-2">
            {PHASE_0_ALERTS.map((alert) => (
              <div
                key={alert.id}
                className="rounded-lg bg-surface-warm border border-outline-subtle p-3 flex flex-col gap-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-title text-title-card-sm text-on-surface">
                    {alert.title}
                  </span>
                  <span className="font-label text-label-micro text-green-ink bg-mint-surface px-2 py-0.5 rounded-full">
                    {alert.time}
                  </span>
                </div>
                <p className="font-body text-body-sm text-slate-ink">{alert.detail}</p>
              </div>
            ))}
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => setUnreadCount(0)}
              className="h-9 px-3 rounded-full bg-secondary text-on-secondary hover:bg-secondary-hover font-label text-label-micro inline-flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mark preview alerts read</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
