'use client';

import { Check, Search, X } from 'lucide-react';
import { useMemo } from 'react';
import type { PartRecord } from '@/lib/api/inventory';
import { PART_CATEGORIES, type PartCategory } from '@/lib/constants';
import { getCategoryPartImage } from '@/lib/parts/partImages';

interface PartVisualPickerProps {
  catalogParts: PartRecord[];
  selectedPart: PartRecord | null;
  category: PartCategory;
  searchQuery: string;
  onSelectCategory: (category: PartCategory) => void;
  onSearchChange: (value: string) => void;
  onSelectPart: (part: PartRecord | null) => void;
}

export function PartVisualPicker({
  catalogParts,
  selectedPart,
  category,
  searchQuery,
  onSelectCategory,
  onSearchChange,
  onSelectPart,
}: PartVisualPickerProps) {
  const suggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogParts
      .filter((part) => {
        if (!q) return part.category === category;
        const hay = [part.name, part.part_number, part.brand, part.compatible_codes, part.description]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 6);
  }, [catalogParts, category, searchQuery]);

  return (
    <div className="flex flex-col gap-3">
      {/* Visual Category Pills */}
      <div className="flex flex-col gap-1.5">
        <span className="font-label text-label-micro text-on-surface">Part Category</span>
        <div className="flex flex-wrap gap-2">
          {PART_CATEGORIES.map((cat) => {
            const active = cat === category;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectCategory(cat)}
                className={`shrink-0 h-10 pl-1.5 pr-3.5 rounded-full border inline-flex items-center gap-2 font-label text-label-micro transition-all duration-press ${
                  active
                    ? 'bg-primary text-on-primary border-primary shadow-sm'
                    : 'bg-surface-white text-on-surface border-outline-subtle hover:bg-secondary'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getCategoryPartImage(cat)}
                  alt=""
                  className="w-7 h-7 rounded-full object-cover bg-surface-warm"
                />
                <span>{cat}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Part Search / Autocomplete */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="part-search" className="font-label text-label-micro text-on-surface">
          Find Part Number, Brand, or Specs (optional link)
        </label>
        <div className="relative">
          <Search
            className="w-4 h-4 text-muted-ink absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            id="part-search"
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="e.g. SKF 6205-2RS, 24V PNP sensor, B52 V-belt..."
            className="w-full h-11 pl-10 pr-4 rounded-xl border border-outline-subtle bg-surface-warm text-body-sm focus:outline-none focus:border-primary focus:bg-surface-white"
          />
        </div>
      </div>

      {selectedPart && (
        <div className="rounded-2xl bg-mint-surface border border-live-green/35 p-3 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={getCategoryPartImage(selectedPart.category)}
            alt={selectedPart.name}
            className="w-12 h-12 rounded-xl object-cover shrink-0 bg-surface-white"
          />
          <div className="flex-1 min-w-0">
            <span className="inline-flex items-center gap-1 font-label text-[11px] text-green-ink">
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Linked Catalog Part</span>
            </span>
            <p className="font-title text-title-card-sm text-on-surface truncate">
              {selectedPart.name}
            </p>
            <p className="font-mono text-[11px] text-slate-ink truncate">
              {[selectedPart.brand, selectedPart.part_number].filter(Boolean).join(' • ')}
            </p>
          </div>
          <button
            type="button"
            aria-label="Unlink selected catalog part"
            onClick={() => onSelectPart(null)}
            className="w-8 h-8 rounded-full bg-surface-white border border-outline-subtle inline-flex items-center justify-center shrink-0 hover:bg-secondary"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Visual Suggestion Strip */}
      {suggestions.length > 0 && !selectedPart && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {suggestions.map((part) => (
            <button
              key={part.id}
              type="button"
              onClick={() => onSelectPart(part)}
              className="rounded-2xl bg-surface-warm border border-outline-subtle hover:border-primary hover:bg-surface-white p-2 flex items-center gap-2.5 text-left transition-colors"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getCategoryPartImage(part.category)}
                alt={part.name}
                loading="lazy"
                className="w-11 h-11 rounded-xl object-cover shrink-0 bg-surface-white"
              />
              <span className="flex-1 min-w-0">
                <span className="block font-title text-[13px] text-on-surface truncate">
                  {part.name}
                </span>
                <span className="block font-mono text-[11px] text-slate-ink truncate">
                  {[part.brand, part.part_number].filter(Boolean).join(' • ')}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
