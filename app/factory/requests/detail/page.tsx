'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AppShell } from '@/components/layout/AppShell';
import { RequestDetailView } from '@/components/matching/RequestDetailView';

function RequestDetailContent() {
  const searchParams = useSearchParams();
  const requestId = searchParams.get('id');
  return <RequestDetailView requestId={requestId} />;
}

export default function FactoryRequestDetailPage() {
  return (
    <AppShell>
      <ProtectedRoute allowedRoles={['factory_maintenance', 'factory_procurement']}>
        {() => (
          <Suspense
            fallback={
              <div className="rounded-bento bg-surface-white border border-outline-subtle p-8 text-center text-body-sm text-slate-ink">
                Loading request details...
              </div>
            }
          >
            <RequestDetailContent />
          </Suspense>
        )}
      </ProtectedRoute>
    </AppShell>
  );
}
