import { CheckCircle2, MapPin, Star } from 'lucide-react';
import Link from 'next/link';
import {
  FactorySurplusIllustration,
  SupplierShopIllustration,
  WorkshopToolsIllustration,
} from '@/components/ui/IndustrialIllustrations';
import type { PublicSupplierRecord } from '@/lib/api/inventory';
import { HINGNA_ZONE_MAP } from '@/lib/constants';

interface SupplierDirectoryCardProps {
  supplier: PublicSupplierRecord;
}

const SUPPLIER_TYPE_LABELS: Readonly<Record<PublicSupplierRecord['supplier_type'], string>> = {
  dealer: 'Dealer',
  workshop: 'Repair Workshop',
  factory_surplus: 'Factory Surplus',
};

export function SupplierDirectoryCard({ supplier }: SupplierDirectoryCardProps) {
  const zoneLabel = supplier.zone ? HINGNA_ZONE_MAP[supplier.zone]?.shortLabel : 'MIDC Hingna';

  return (
    <Link
      href={`/suppliers/profile?id=${encodeURIComponent(supplier.id)}`}
      className="card-smooth rounded-bento bg-surface-white border border-outline-subtle hover:border-primary overflow-hidden shadow-sm flex flex-col justify-between"
    >
      {/* Visual Type Header Band */}
      <div className="bg-surface-warm border-b border-outline-subtle px-5 py-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-mint-surface text-green-ink border border-live-green/25 font-label text-[11px]">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{SUPPLIER_TYPE_LABELS[supplier.supplier_type]}</span>
          </span>
        </div>

        <div className="w-16 h-14 shrink-0">
          {supplier.supplier_type === 'workshop' ? (
            <WorkshopToolsIllustration className="w-full h-full" />
          ) : supplier.supplier_type === 'factory_surplus' ? (
            <FactorySurplusIllustration className="w-full h-full" />
          ) : (
            <SupplierShopIllustration className="w-full h-full" />
          )}
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-3">
        <div>
          <h2 className="font-title text-title-card text-on-surface">{supplier.business_name}</h2>
          <p className="font-body text-body-sm text-slate-ink mt-0.5 line-clamp-2">
            {supplier.address}
          </p>
        </div>

        <div className="pt-2.5 border-t border-outline-subtle flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-label text-label-micro text-muted-ink">
            <MapPin className="w-3.5 h-3.5 text-live-green" aria-hidden="true" />
            <span>{zoneLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1 font-label text-label-micro text-on-surface tabular-nums">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
            <span>{Number(supplier.rating).toFixed(1)}</span>
            <span className="text-muted-ink">({supplier.rating_count})</span>
          </span>
        </div>
      </div>
    </Link>
  );
}
