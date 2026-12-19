'use client';

import { ArrowLeft, Building2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AppShell } from '@/components/layout/AppShell';
import { CreateRequestForm } from '@/components/requests/CreateRequestForm';
import { LiveStageTracker } from '@/components/ui/LiveStageTracker';
import { computeLifecycleStage } from '@/lib/workflow/stageTracker';

export default function NewFactoryRequestPage() {
  const router = useRouter();

  return (
    <AppShell>
      <ProtectedRoute allowedRoles={['factory_maintenance', 'factory_procurement']}>
        {(auth) => {
          const profile = auth.profile!;
          const factory = auth.factory;

          if (!factory) {
            return (
              <div className="rounded-bento bg-amber-soft border border-amber-border p-6 flex flex-col items-start gap-3">
                <span className="inline-flex items-center gap-1.5 font-label text-label-micro text-on-surface">
                  <Building2 className="w-4 h-4" aria-hidden="true" />
                  <span>Factory Onboarding Required</span>
                </span>
                <p className="font-body text-body-sm text-slate-ink">
                  Complete your factory gate profile before raising a spare-part request.
                </p>
                <Link
                  href="/onboarding"
                  className="h-9 px-4 rounded-full bg-primary text-on-primary font-label text-label-micro inline-flex items-center"
                >
                  Complete Onboarding
                </Link>
              </div>
            );
          }

          return (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-1">
                <Link
                  href="/factory"
                  className="inline-flex items-center gap-1.5 font-label text-label-micro text-slate-ink hover:text-on-surface self-start"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Back to Factory Dashboard</span>
                </Link>
                <h1 className="font-display text-[36px] sm:text-[42px] leading-tight tracking-tight text-on-surface mt-1">
                  Raise a spare-part request
                </h1>
                <p className="font-body text-body-sm text-slate-ink">
                  Pick a part or attach a photo — nearby verified suppliers are alerted instantly.
                </p>
              </div>

              <LiveStageTracker
                compact
                snapshot={computeLifecycleStage({})}
              />

              <CreateRequestForm
                userId={profile.id}
                factoryId={factory.id}
                onCreated={(requestId) =>
                  router.replace(`/factory/requests/detail?id=${encodeURIComponent(requestId)}`)
                }
              />
            </div>
          );
        }}
      </ProtectedRoute>
    </AppShell>
  );
}
