'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { SupplierPublicProfile } from '@/components/supplier/SupplierPublicProfile';

function SupplierProfileContent() {
  const searchParams = useSearchParams();
  const dealerId = searchParams.get('id');
  return <SupplierPublicProfile dealerId={dealerId} />;
}

export default function SupplierProfilePage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="rounded-bento bg-surface-white border border-outline-subtle p-8 text-center text-body-sm text-slate-ink">
            Loading supplier profile...
          </div>
        }
      >
        <SupplierProfileContent />
      </Suspense>
    </AppShell>
  );
}
