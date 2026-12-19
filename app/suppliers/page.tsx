'use client';

import { Store } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { SupplierDirectoryCard } from '@/components/supplier/SupplierDirectoryCard';
import { ShimmerCardGrid } from '@/components/ui/MotionPrimitives';
import { listVerifiedSuppliers, type PublicSupplierRecord } from '@/lib/api/inventory';

export default function SuppliersDirectoryPage() {
  const [loading, setLoading] = useState(true);
  const [suppliers, setSuppliers] = useState<PublicSupplierRecord[]>([]);

  useEffect(() => {
    let active = true;
    void listVerifiedSuppliers().then((rows) => {
      if (!active) return;
      setSuppliers(rows);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <AppShell>
      <div className="flex flex-col gap-5">
        <div className="rounded-hero bg-surface-warm spindle-dot-grid border border-outline-subtle p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 font-label text-label-micro text-green-ink bg-mint-surface border border-live-green/25 px-3 py-1 rounded-full">
              <Store className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Verified Network</span>
            </span>
            <h1 className="font-display text-[38px] sm:text-[46px] leading-[1.02] text-on-surface mt-2">
              Suppliers &amp; Workshops
            </h1>
            <p className="font-body text-body-sm text-slate-ink mt-1">
              Trusted dealers, repair workshops, and surplus factories in Hingna MIDC.
            </p>
          </div>
          <div className="hidden sm:flex items-center -space-x-2.5">
            {['/images/parts/bearings.jpg', '/images/parts/belts.jpg', '/images/parts/motors.jpg', '/images/parts/valves.jpg'].map(
              (src) => (
                <div
                  key={src}
                  className="w-12 h-12 rounded-2xl overflow-hidden ring-2 ring-surface-warm bg-surface-white shadow-sm"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" className="w-full h-full object-cover" />
                </div>
              )
            )}
          </div>
        </div>

        {loading ? (
          <ShimmerCardGrid count={3} columnsClass="grid-cols-1 md:grid-cols-2 lg:grid-cols-3" />
        ) : suppliers.length === 0 ? (
          <div className="rounded-bento bg-surface-white border border-outline-subtle p-8 text-center text-body-sm text-slate-ink">
            No verified suppliers listed yet.
          </div>
        ) : (
          <div className="stagger-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {suppliers.map((supplier) => (
              <SupplierDirectoryCard key={supplier.id} supplier={supplier} />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
