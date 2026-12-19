'use client';

import { Package, Store } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { VerificationBanner } from '@/components/auth/VerificationBanner';
import { AppShell } from '@/components/layout/AppShell';
import { DealerRequestsFeed } from '@/components/matching/DealerRequestsFeed';
import { ProfileSummaryCard } from '@/components/onboarding/ProfileSummaryCard';
import { OrdersListCard } from '@/components/orders/OrdersListCard';
import { SupplierShopIllustration } from '@/components/ui/IndustrialIllustrations';
import { VisualGuideTourButton } from '@/components/ui/VisualGuideTourButton';
import { VisualWorkflowStrip } from '@/components/ui/VisualWorkflowStrip';
import { ROLE_LABELS } from '@/lib/auth/roleRoutes';

export default function SupplierWorkspacePage() {
  return (
    <AppShell>
      <ProtectedRoute allowedRoles={['dealer', 'workshop']}>
        {(auth) => {
          const profile = auth.profile!;
          const dealer = auth.dealer;

          return (
            <div className="flex flex-col gap-5">
              {/* Editorial Supplier Hero Banner */}
              <div className="rounded-hero bg-primary text-on-primary p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5 shadow-md">
                <div className="flex items-center gap-4 min-w-0">
                  <SupplierShopIllustration className="hidden sm:block w-24 h-20 shrink-0" />
                  <div className="min-w-0">
                    <span className="inline-flex items-center px-3 py-0.5 rounded-full bg-white/12 border border-white/15 font-label text-[11px] uppercase tracking-wider text-coral-vermilion">
                      {ROLE_LABELS[profile.role]}
                    </span>
                    <h1 className="font-display text-[36px] sm:text-[44px] leading-[1.04] tracking-tight text-cream-display mt-1 truncate">
                      {dealer ? dealer.business_name : `Welcome, ${profile.full_name}`}
                    </h1>
                    <p className="font-body text-body-sm text-secondary mt-1">
                      Keep stock verified, respond fast, and dispatch with Porter.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {dealer ? (
                    <>
                      <Link
                        data-tour="supplier-inventory"
                        href="/supplier/inventory"
                        className="btn-press h-10 px-4 rounded-full bg-coral-vermilion text-primary font-label text-label-pill inline-flex items-center gap-2"
                      >
                        <Package className="w-4 h-4" aria-hidden="true" />
                        <span>Manage Inventory</span>
                      </Link>
                      {dealer.verification_status === 'verified' && (
                        <Link
                          data-tour="supplier-storefront"
                          href={`/suppliers/profile?id=${encodeURIComponent(dealer.id)}`}
                          className="btn-press h-10 px-4 rounded-full bg-white/12 border border-white/25 text-cream-display font-label text-label-pill inline-flex items-center gap-2"
                        >
                          <Store className="w-4 h-4" aria-hidden="true" />
                          <span>Storefront</span>
                        </Link>
                      )}
                    </>
                  ) : (
                    <Link
                      href="/onboarding"
                      className="btn-press h-10 px-4 rounded-full bg-coral-vermilion text-primary font-label text-label-pill inline-flex items-center gap-2"
                    >
                      <Store className="w-4 h-4" aria-hidden="true" />
                      <span>Complete Setup</span>
                    </Link>
                  )}
                  <VisualGuideTourButton tourId="supplier" tone="dark" />
                </div>
              </div>

              <VisualWorkflowStrip variant="supplier" />

              {dealer ? (
                <>
                  <VerificationBanner
                    entityLabel="Supplier"
                    status={dealer.verification_status}
                    rejectionReason={dealer.rejection_reason}
                  />
                  <OrdersListCard roleView="supplier" />
                  <div data-tour="supplier-feed">
                    <Suspense
                      fallback={
                        <div className="rounded-bento bg-surface-white border border-outline-subtle p-6 text-center text-body-sm text-slate-ink">
                          Loading incoming factory requests...
                        </div>
                      }
                    >
                      <DealerRequestsFeed
                        userId={profile.id}
                        dealerId={dealer.id}
                        isVerified={dealer.verification_status === 'verified'}
                      />
                    </Suspense>
                  </div>
                  <ProfileSummaryCard
                    title={dealer.business_name}
                    subtitle={`${dealer.supplier_type.replace('_', ' ')} • ★ ${Number(dealer.rating).toFixed(2)} (${dealer.rating_count})`}
                    address={dealer.address}
                    zone={dealer.zone}
                    phone={dealer.phone}
                    gstNumber={dealer.gst_number}
                    latitude={dealer.latitude}
                    longitude={dealer.longitude}
                    verificationDocUrl={dealer.verification_doc_url}
                  />
                </>
              ) : (
                <div className="rounded-bento bg-amber-soft border border-amber-border p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <SupplierShopIllustration className="w-20 h-16 shrink-0" />
                    <div>
                      <p className="font-title text-title-card-sm text-on-surface">
                        Finish your shop profile
                      </p>
                      <p className="font-body text-body-sm text-slate-ink">
                        Pin your location on the map and attach GST or Shop Act proof.
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/onboarding"
                    className="btn-press h-9 px-4 rounded-full bg-primary text-on-primary font-label text-label-micro inline-flex items-center shrink-0"
                  >
                    Start Setup
                  </Link>
                </div>
              )}
            </div>
          );
        }}
      </ProtectedRoute>
    </AppShell>
  );
}
