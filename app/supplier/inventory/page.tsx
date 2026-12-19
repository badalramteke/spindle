'use client';

import { ArrowLeft, Store } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { VerificationBanner } from '@/components/auth/VerificationBanner';
import { AddEditPartModal } from '@/components/inventory/AddEditPartModal';
import { CsvImportModal } from '@/components/inventory/CsvImportModal';
import { InventoryItemCard } from '@/components/inventory/InventoryItemCard';
import { InventoryToolbar } from '@/components/inventory/InventoryToolbar';
import { AppShell } from '@/components/layout/AppShell';
import { InventoryShelfIllustration } from '@/components/ui/IndustrialIllustrations';
import { ShimmerCardGrid } from '@/components/ui/MotionPrimitives';
import { VisualGuideTourButton } from '@/components/ui/VisualGuideTourButton';
import { VisualWorkflowStrip } from '@/components/ui/VisualWorkflowStrip';
import {
  confirmInventoryItem,
  deleteInventoryItem,
  listCatalogParts,
  listOwnInventory,
  updateInventoryItem,
  type InventoryItemRecord,
  type PartRecord,
} from '@/lib/api/inventory';
import type { StockStatus } from '@/lib/constants';

export default function SupplierInventoryPage() {
  return (
    <AppShell>
      <ProtectedRoute allowedRoles={['dealer', 'workshop', 'factory_procurement']}>
        {(auth) => {
          const profile = auth.profile!;
          const dealer = auth.dealer;

          if (!dealer) {
            return (
              <div className="rounded-bento bg-amber-soft border border-amber-border p-6 flex flex-col items-start gap-3">
                <span className="inline-flex items-center gap-1.5 font-label text-label-micro text-on-surface">
                  <Store className="w-4 h-4" aria-hidden="true" />
                  <span>Supplier Profile Required</span>
                </span>
                <p className="font-body text-body-sm text-slate-ink">
                  Complete your supplier or factory surplus profile before managing inventory.
                </p>
                <Link
                  href={profile.role === 'factory_procurement' ? '/factory' : '/onboarding'}
                  className="h-9 px-4 rounded-full bg-primary text-on-primary font-label text-label-micro inline-flex items-center"
                >
                  Go to Profile Setup
                </Link>
              </div>
            );
          }

          return (
            <InventoryManagerView
              userId={profile.id}
              dealerId={dealer.id}
              businessName={dealer.business_name}
              verificationStatus={dealer.verification_status}
              rejectionReason={dealer.rejection_reason}
              backHref={profile.role === 'factory_procurement' ? '/factory' : '/supplier'}
            />
          );
        }}
      </ProtectedRoute>
    </AppShell>
  );
}

interface InventoryManagerViewProps {
  userId: string;
  dealerId: string;
  businessName: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  rejectionReason: string | null;
  backHref: string;
}

function InventoryManagerView({
  userId,
  dealerId,
  businessName,
  verificationStatus,
  rejectionReason,
  backHref,
}: InventoryManagerViewProps) {
  const [items, setItems] = useState<InventoryItemRecord[]>([]);
  const [catalogParts, setCatalogParts] = useState<PartRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | StockStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItemRecord | null>(null);
  const [csvOpen, setCsvOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ownItems, parts] = await Promise.all([
        listOwnInventory(dealerId),
        listCatalogParts(),
      ]);
      setItems(ownItems);
      setCatalogParts(parts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load inventory.');
    } finally {
      setLoading(false);
    }
  }, [dealerId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'all' && item.stock_status !== statusFilter) return false;
      if (!q) return true;
      const hay = [
        item.parts.name,
        item.parts.part_number,
        item.parts.brand,
        item.parts.category,
        item.parts.compatible_codes,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [items, searchQuery, statusFilter]);

  const runAction = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    setError(null);
    try {
      await fn();
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <InventoryShelfIllustration className="hidden sm:block w-24 h-20 shrink-0" />
          <div className="min-w-0">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 font-label text-label-micro text-slate-ink hover:text-on-surface"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to Workspace</span>
            </Link>
            <h1 className="font-headline text-headline-home text-on-surface mt-1 truncate">
              {businessName} — Inventory
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {verificationStatus === 'verified' && (
            <Link
              href={`/suppliers/profile?id=${encodeURIComponent(dealerId)}`}
              className="btn-press h-9 px-4 rounded-full bg-surface-white border border-outline-subtle hover:bg-secondary font-label text-label-micro inline-flex items-center gap-1.5"
            >
              <Store className="w-3.5 h-3.5 text-live-green" aria-hidden="true" />
              <span>Storefront</span>
            </Link>
          )}
          <VisualGuideTourButton tourId="inventory" tone="light" />
        </div>
      </div>

      <VisualWorkflowStrip variant="inventory" />

      <VerificationBanner
        entityLabel="Supplier"
        status={verificationStatus}
        rejectionReason={rejectionReason}
      />

      <div data-tour="inv-toolbar">
        <InventoryToolbar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          totalCount={filteredItems.length}
          onOpenAdd={() => {
            setEditingItem(null);
            setModalOpen(true);
          }}
          onOpenImport={() => setCsvOpen(true)}
        />
      </div>

      {error && (
        <p className="rounded-xl bg-blush-surface border border-blush-border px-4 py-2.5 text-body-sm text-crimson-urgent">
          {error}
        </p>
      )}

      {loading ? (
        <ShimmerCardGrid count={4} columnsClass="grid-cols-1 md:grid-cols-2" />
      ) : filteredItems.length === 0 ? (
        <div className="rounded-bento bg-surface-warm border border-outline-subtle p-10 text-center flex flex-col items-center gap-2.5">
          <InventoryShelfIllustration className="w-28 h-24" />
          <p className="font-title text-title-card text-on-surface">No matching inventory items</p>
          <p className="font-body text-body-sm text-slate-ink">
            Add your first spare part or upload a CSV sheet.
          </p>
        </div>
      ) : (
        <div data-tour="inv-list" className="stagger-grid grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredItems.map((item) => (
            <InventoryItemCard
              key={item.id}
              item={item}
              busy={busyId === item.id}
              onQuickQtyChange={(it, delta) =>
                void runAction(it.id, async () => {
                  await updateInventoryItem(dealerId, it, { quantity: it.quantity + delta });
                })
              }
              onVerifyToday={(it) =>
                void runAction(it.id, async () => {
                  await confirmInventoryItem(dealerId, it);
                })
              }
              onToggleUnavailable={(it) =>
                void runAction(it.id, async () => {
                  const markingUnavailable = it.stock_status !== 'out_of_stock';
                  await updateInventoryItem(dealerId, it, {
                    stock_status: markingUnavailable ? 'out_of_stock' : 'in_stock',
                    ...(markingUnavailable ? {} : it.quantity === 0 ? { quantity: 1 } : {}),
                  });
                })
              }
              onEdit={(it) => {
                setEditingItem(it);
                setModalOpen(true);
              }}
              onDelete={(it) =>
                void runAction(it.id, async () => {
                  await deleteInventoryItem(dealerId, it.id);
                })
              }
            />
          ))}
        </div>
      )}

      <AddEditPartModal
        open={modalOpen}
        userId={userId}
        dealerId={dealerId}
        catalogParts={catalogParts}
        editingItem={editingItem}
        onClose={() => setModalOpen(false)}
        onSaved={loadData}
      />

      <CsvImportModal
        open={csvOpen}
        dealerId={dealerId}
        onClose={() => setCsvOpen(false)}
        onImported={loadData}
      />
    </div>
  );
}
