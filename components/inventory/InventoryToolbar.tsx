'use client';

import { Plus, Search, Upload } from 'lucide-react';
import type { StockStatus } from '@/lib/constants';

interface InventoryToolbarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: 'all' | StockStatus;
  onStatusFilterChange: (value: 'all' | StockStatus) => void;
  totalCount: number;
  onOpenAdd: () => void;
  onOpenImport: () => void;
}

const FILTER_OPTIONS: ReadonlyArray<{ id: 'all' | StockStatus; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'in_stock', label: 'In Stock' },
  { id: 'low_stock', label: 'Low Stock' },
  { id: 'out_of_stock', label: 'Unavailable' },
];

export function InventoryToolbar({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  totalCount,
  onOpenAdd,
  onOpenImport,
}: InventoryToolbarProps) {
  return (
    <div className="rounded-bento bg-surface-white border border-outline-subtle p-4 flex flex-col gap-3 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-muted-ink absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search part name, code, brand, or equiv..."
            className="w-full h-10 pl-10 pr-4 rounded-full border border-outline-subtle bg-surface text-body-sm focus:outline-none focus:border-primary"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenImport}
            className="h-10 px-4 rounded-full bg-secondary text-on-secondary hover:bg-secondary-hover font-label text-label-micro inline-flex items-center gap-1.5"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Import CSV</span>
          </button>
          <button
            type="button"
            onClick={onOpenAdd}
            className="h-10 px-4 rounded-full bg-primary text-on-primary hover:bg-primary-hover font-label text-label-micro inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Part</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={statusFilter === opt.id}
              onClick={() => onStatusFilterChange(opt.id)}
              className={`h-8 px-3 rounded-full font-label text-label-micro transition-colors ${
                statusFilter === opt.id
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface border border-outline-subtle text-slate-ink hover:text-on-surface'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <span className="font-label text-label-micro text-muted-ink tabular-nums">
          {totalCount} {totalCount === 1 ? 'listing' : 'listings'}
        </span>
      </div>
    </div>
  );
}
