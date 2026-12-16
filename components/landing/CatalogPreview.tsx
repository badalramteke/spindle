'use client';

import { useState } from 'react';
import { SAMPLE_PARTS_PREVIEW } from '@/data/phase0PreviewData';
import { PART_CATEGORIES, type PartCategory } from '@/lib/constants';
import { PartPreviewCard } from './PartPreviewCard';

export function CatalogPreview() {
  const [selectedCategory, setSelectedCategory] = useState<'All' | PartCategory>('All');

  const visibleParts =
    selectedCategory === 'All'
      ? SAMPLE_PARTS_PREVIEW
      : SAMPLE_PARTS_PREVIEW.filter((part) => part.category === selectedCategory);

  return (
    <section
      id="catalog-preview"
      aria-labelledby="catalog-preview-heading"
      className="flex flex-col gap-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 id="catalog-preview-heading" className="font-headline text-headline-home text-on-surface">
            Hingna MIDC Spare-Part Seed Preview
          </h2>
          <p className="font-body text-body-sm text-slate-ink">
            Read-only Phase 0 preview of seeded categories, cross-reference codes, and verified supplier types.
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            aria-pressed={selectedCategory === 'All'}
            onClick={() => setSelectedCategory('All')}
            className={`h-9 px-3.5 rounded-full font-label text-label-pill whitespace-nowrap transition-colors duration-press ${
              selectedCategory === 'All'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-white border border-outline-subtle text-on-surface hover:bg-secondary'
            }`}
          >
            All ({SAMPLE_PARTS_PREVIEW.length})
          </button>
          {PART_CATEGORIES.slice(0, 5).map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={selectedCategory === cat}
              onClick={() => setSelectedCategory(cat)}
              className={`h-9 px-3.5 rounded-full font-label text-label-pill whitespace-nowrap transition-colors duration-press ${
                selectedCategory === cat
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-white border border-outline-subtle text-on-surface hover:bg-secondary'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {visibleParts.map((part) => (
          <PartPreviewCard key={part.partNumber} part={part} />
        ))}
      </div>
    </section>
  );
}
