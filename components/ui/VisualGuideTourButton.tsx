'use client';

import 'driver.js/dist/driver.css';
import { HelpCircle } from 'lucide-react';
import { useCallback } from 'react';

export type TourId = 'factory' | 'supplier' | 'inventory' | 'admin';

interface TourStep {
  element: string;
  popover: {
    title: string;
    description: string;
  };
}

const TOURS: Readonly<Record<TourId, readonly TourStep[]>> = {
  factory: [
    {
      element: '[data-tour="factory-cta"]',
      popover: {
        title: '1. Raise Urgent Request',
        description: 'Pick a part or type specs to alert verified nearby suppliers.',
      },
    },
    {
      element: '[data-tour="factory-kpis"]',
      popover: {
        title: '2. Track Status Instantly',
        description: 'See open, critical, and completed requests at a glance.',
      },
    },
    {
      element: '[data-tour="factory-tabs"]',
      popover: {
        title: '3. Filter & Compare',
        description: 'Tap any open request to view the radar map and confirmed quotes.',
      },
    },
  ],
  supplier: [
    {
      element: '[data-tour="supplier-inventory"]',
      popover: {
        title: '1. Keep Stock Fresh',
        description: 'Add parts, upload CSV sheets, and verify shelf stock with one tap.',
      },
    },
    {
      element: '[data-tour="supplier-feed"]',
      popover: {
        title: '2. Confirm Incoming Requests',
        description: 'Critical nearby requests appear here live. Confirm qty & ETA to quote.',
      },
    },
    {
      element: '[data-tour="supplier-storefront"]',
      popover: {
        title: '3. Public Verified Storefront',
        description: 'Share your verified catalog page with Hingna MIDC factories.',
      },
    },
  ],
  inventory: [
    {
      element: '[data-tour="inv-toolbar"]',
      popover: {
        title: 'Add or Import CSV',
        description: 'Upload messy Excel/CSV sheets or add individual spare parts quickly.',
      },
    },
    {
      element: '[data-tour="inv-list"]',
      popover: {
        title: 'Freshness Badges',
        description: 'Keep items green with one-click Verify Today so buyers rank you first.',
      },
    },
  ],
  admin: [
    {
      element: '[data-tour="admin-kpis"]',
      popover: {
        title: 'Cluster Health Snapshot',
        description: 'Track pending approvals, stuck critical requests, and disputes.',
      },
    },
    {
      element: '[data-tour="admin-tabs"]',
      popover: {
        title: 'Review & Resolve',
        description: 'Approve docs, monitor urgent timers, and audit order timelines.',
      },
    },
  ],
};

interface VisualGuideTourButtonProps {
  tourId: TourId;
  tone?: 'dark' | 'light';
}

/**
 * Powered by Driver.js (MIT, ~5 KB gzipped, zero deps).
 * Runs client-side only for Next.js static export compatibility.
 */
export function VisualGuideTourButton({
  tourId,
  tone = 'dark',
}: VisualGuideTourButtonProps) {
  const startTour = useCallback(async () => {
    const { driver } = await import('driver.js');
    const availableSteps = TOURS[tourId].filter((step) =>
      Boolean(document.querySelector(step.element))
    );

    if (availableSteps.length === 0) return;

    const tour = driver({
      showProgress: true,
      animate: true,
      popoverClass: 'spindle-driver-popover',
      nextBtnText: 'Next',
      prevBtnText: 'Back',
      doneBtnText: 'Got it',
      steps: [...availableSteps],
    });

    tour.drive();
  }, [tourId]);

  const styleClass =
    tone === 'dark'
      ? 'bg-white/12 border-white/25 text-cream-display hover:bg-white/22'
      : 'bg-surface-white border-outline-subtle text-on-surface hover:bg-secondary';

  return (
    <button
      type="button"
      onClick={() => void startTour()}
      className={`btn-press h-9 px-3.5 rounded-full border font-label text-label-micro inline-flex items-center gap-1.5 whitespace-nowrap ${styleClass}`}
    >
      <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Quick Tour</span>
    </button>
  );
}
