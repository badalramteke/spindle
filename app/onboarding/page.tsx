'use client';

import { useRouter } from 'next/navigation';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AppShell } from '@/components/layout/AppShell';
import { DealerOnboardingForm } from '@/components/onboarding/DealerOnboardingForm';
import { FactoryOnboardingForm } from '@/components/onboarding/FactoryOnboardingForm';
import {
  FactoryFloorIllustration,
  SupplierShopIllustration,
} from '@/components/ui/IndustrialIllustrations';
import { VisualWorkflowStrip } from '@/components/ui/VisualWorkflowStrip';
import { getRoleHomeRoute, isFactoryRole } from '@/lib/auth/roleRoutes';

export default function OnboardingPage() {
  const router = useRouter();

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
          const role = auth.profile!.role;

          if (role === 'admin') {
            router.replace('/admin');
            return null;
          }

          const factoryAccount = isFactoryRole(role);
          const alreadyOnboarded = factoryAccount ? Boolean(auth.factory) : Boolean(auth.dealer);

          if (alreadyOnboarded) {
            return (
              <div className="rounded-bento bg-surface-white border border-outline-subtle p-6 flex flex-col items-start gap-3">
                <h1 className="font-headline text-headline-home text-on-surface">
                  Business Profile Already Submitted
                </h1>
                <p className="font-body text-body-sm text-slate-ink">
                  Your Hingna MIDC onboarding profile is saved and linked to your account.
                </p>
                <button
                  type="button"
                  onClick={() => router.replace(getRoleHomeRoute(role))}
                  className="h-10 px-4 rounded-full bg-primary text-on-primary font-label text-label-pill"
                >
                  Open Workspace
                </button>
              </div>
            );
          }

          return (
            <div className="rounded-bento bg-surface-white border border-outline-subtle p-6 sm:p-8 shadow-sm flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  {factoryAccount ? (
                    <FactoryFloorIllustration className="hidden sm:block w-24 h-20 shrink-0" />
                  ) : (
                    <SupplierShopIllustration className="hidden sm:block w-24 h-20 shrink-0" />
                  )}
                  <div>
                    <span className="font-label text-label-micro text-green-ink bg-mint-surface px-3 py-1 rounded-full">
                      Quick Setup
                    </span>
                    <h1 className="font-headline text-headline-home text-on-surface mt-2">
                      {factoryAccount
                        ? 'Complete Your Factory Profile'
                        : 'Complete Your Supplier Profile'}
                    </h1>
                  </div>
                </div>
              </div>

              <VisualWorkflowStrip variant="onboarding" />

              {factoryAccount ? (
                <FactoryOnboardingForm
                  userId={auth.profile!.id}
                  defaultContactName={auth.profile!.full_name}
                  defaultPhone={auth.profile!.phone}
                  onSuccess={async () => {
                    await auth.refresh();
                    router.replace('/factory');
                  }}
                />
              ) : (
                <DealerOnboardingForm
                  userId={auth.profile!.id}
                  supplierType={role === 'workshop' ? 'workshop' : 'dealer'}
                  defaultPhone={auth.profile!.phone}
                  onSuccess={async () => {
                    await auth.refresh();
                    router.replace('/supplier');
                  }}
                />
              )}
            </div>
          );
        }}
      </ProtectedRoute>
    </AppShell>
  );
}
