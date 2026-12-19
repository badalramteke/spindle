'use client';

import { Building2, Package, Plus, Store, Wrench } from 'lucide-react';
import Link from 'next/link';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { VerificationBanner } from '@/components/auth/VerificationBanner';
import { AppShell } from '@/components/layout/AppShell';
import { DealerOnboardingForm } from '@/components/onboarding/DealerOnboardingForm';
import { ProfileSummaryCard } from '@/components/onboarding/ProfileSummaryCard';
import { OrdersListCard } from '@/components/orders/OrdersListCard';
import { FactoryRequestsBoard } from '@/components/requests/FactoryRequestsBoard';
import { VisualGuideTourButton } from '@/components/ui/VisualGuideTourButton';
import { VisualWorkflowStrip } from '@/components/ui/VisualWorkflowStrip';
import { ROLE_LABELS } from '@/lib/auth/roleRoutes';

export default function FactoryWorkspacePage() {
  return (
    <AppShell>
      <ProtectedRoute allowedRoles={['factory_maintenance', 'factory_procurement']}>
        {(auth) => {
          const profile = auth.profile!;
          const factory = auth.factory;
          const surplusDealer = auth.dealer;

          return (
            <div className="flex flex-col gap-6">
              {/* Stitch Bento Header Banner */}
              <div className="rounded-hero bg-primary text-on-primary p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-5 shadow-md">
                <div className="flex flex-col gap-1.5">
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/12 border border-white/15 font-label text-[11px] uppercase tracking-wider text-coral-vermilion self-start">
                    {ROLE_LABELS[profile.role]}
                  </span>
                  <h1 className="font-display text-[38px] sm:text-[46px] leading-[1.02] tracking-tight text-cream-display mt-1">
                    {factory ? factory.name : `Welcome, ${profile.full_name}`}
                  </h1>
                  <p className="font-body text-body-sm text-secondary max-w-lg">
                    Raise urgent spare-part requests, track breakdown replacements, and browse verified Hingna MIDC suppliers.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-end shrink-0">
                  {factory ? (
                    <Link
                      data-tour="factory-cta"
                      href="/factory/request/new"
                      className="btn-press h-11 px-5 rounded-full bg-coral-vermilion text-primary hover:opacity-95 font-label text-label-pill inline-flex items-center gap-2 shadow-sm"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>Raise Urgent Request</span>
                    </Link>
                  ) : (
                    <Link
                      href="/onboarding"
                      className="btn-press h-11 px-5 rounded-full bg-coral-vermilion text-primary font-label text-label-pill inline-flex items-center gap-2"
                    >
                      <Building2 className="w-4 h-4" aria-hidden="true" />
                      <span>Complete Factory Onboarding</span>
                    </Link>
                  )}
                  <Link
                    href="/suppliers"
                    className="btn-press h-11 px-4 rounded-full bg-white/12 border border-white/20 text-cream-display hover:bg-white/20 font-label text-label-pill inline-flex items-center gap-2"
                  >
                    <Store className="w-4 h-4" aria-hidden="true" />
                    <span>Suppliers</span>
                  </Link>
                  <VisualGuideTourButton tourId="factory" tone="dark" />
                </div>
              </div>

              <VisualWorkflowStrip variant="factory" />

              {/* Factory Requests & Reserved Orders (Primary Bento Sections) */}
              {factory ? (
                <>
                  <OrdersListCard roleView="factory" />
                  <FactoryRequestsBoard factoryId={factory.id} />
                </>
              ) : (
                <div className="rounded-bento bg-amber-soft border border-amber-border p-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="font-title text-title-card-sm text-on-surface">
                      Factory profile not submitted yet
                    </p>
                    <p className="font-body text-body-sm text-slate-ink">
                      Pin your Hingna MIDC factory gate on the map and submit your GST/Udyam details.
                    </p>
                  </div>
                  <Link
                    href="/onboarding"
                    className="h-9 px-4 rounded-full bg-primary text-on-primary font-label text-label-micro inline-flex items-center shrink-0"
                  >
                    Start Onboarding
                  </Link>
                </div>
              )}

              {/* Account Verification & Profile Summary */}
              {factory && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                  <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                    <VerificationBanner
                      entityLabel="Factory"
                      status={factory.verification_status}
                      rejectionReason={factory.rejection_reason}
                    />
                    {surplusDealer && (
                      <div className="rounded-bento bg-surface-white border border-outline-subtle p-5 flex flex-col justify-between gap-3 shadow-sm flex-1">
                        <div>
                          <span className="font-label text-label-micro text-slate-ink">
                            Surplus Storefront ({surplusDealer.verification_status})
                          </span>
                          <h2 className="font-title text-title-card text-on-surface mt-0.5">
                            {surplusDealer.business_name}
                          </h2>
                        </div>
                        <Link
                          href="/supplier/inventory"
                          className="h-10 px-4 rounded-full bg-primary text-on-primary font-label text-label-micro inline-flex items-center gap-1.5 self-start"
                        >
                          <Package className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Manage Surplus Stock</span>
                        </Link>
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-7">
                    <ProfileSummaryCard
                      title={factory.name}
                      subtitle={`Factory Profile • Contact: ${factory.contact_person}`}
                      address={factory.address}
                      zone={factory.zone}
                      phone={factory.phone}
                      gstNumber={factory.gst_number}
                      latitude={factory.latitude}
                      longitude={factory.longitude}
                      verificationDocUrl={factory.verification_doc_url}
                    />
                  </div>
                </div>
              )}

              {profile.role === 'factory_procurement' && factory && !surplusDealer && (
                <div className="rounded-bento bg-surface-white border border-outline-subtle p-6 flex flex-col gap-4">
                  <div className="flex items-start gap-2.5">
                    <Wrench className="w-5 h-5 text-on-surface shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <h2 className="font-title text-title-card text-on-surface">
                        Optional: Share Surplus / Dead-Stock Spares
                      </h2>
                      <p className="font-body text-body-sm text-slate-ink">
                        Procurement teams can opt in as a <code className="font-mono">factory_surplus</code> supplier.
                      </p>
                    </div>
                  </div>
                  <DealerOnboardingForm
                    userId={profile.id}
                    supplierType="factory_surplus"
                    defaultPhone={factory.phone}
                    onSuccess={auth.refresh}
                  />
                </div>
              )}
            </div>
          );
        }}
      </ProtectedRoute>
    </AppShell>
  );
}
