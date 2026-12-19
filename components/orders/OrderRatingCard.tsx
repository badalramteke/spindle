'use client';

import { Star } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { submitOrderRating, type OrderRatingRecord } from '@/lib/api/orders';
import { RATING_QUICK_TAGS } from '@/lib/delivery/porterMeta';

interface OrderRatingCardProps {
  orderId: string;
  dealerName: string;
  existingRating: OrderRatingRecord | null;
  canRate: boolean;
  onRated: (rating: OrderRatingRecord) => void;
}

export function OrderRatingCard({
  orderId,
  dealerName,
  existingRating,
  canRate,
  onRated,
}: OrderRatingCardProps) {
  const [stars, setStars] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>(['Fast Response']);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (existingRating) {
    return (
      <section className="rounded-bento bg-surface-white border border-outline-subtle p-5 sm:p-6 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-headline-home text-on-surface">
            Supplier Rating Submitted
          </h2>
          <div className="flex items-center gap-0.5" aria-label={`${existingRating.stars} out of 5 stars`}>
            {[1, 2, 3, 4, 5].map((value) => (
              <Star
                key={value}
                className={`w-4 h-4 ${
                  value <= existingRating.stars
                    ? 'fill-amber-400 text-amber-500'
                    : 'text-outline-subtle'
                }`}
                aria-hidden="true"
              />
            ))}
          </div>
        </div>

        {existingRating.tags && existingRating.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {existingRating.tags.map((tag) => (
              <span
                key={tag}
                className="px-2.5 py-0.5 rounded-full bg-mint-surface text-green-ink font-label text-[11px]"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {existingRating.comment && (
          <p className="font-body text-body-sm text-slate-ink">“{existingRating.comment}”</p>
        )}
      </section>
    );
  }

  if (!canRate) return null;

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const saved = await submitOrderRating(orderId, {
        stars,
        tags: selectedTags,
        comment: comment.trim() || undefined,
      });
      onRated(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit rating.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-bento bg-surface-white border border-outline-subtle p-5 sm:p-6 shadow-sm flex flex-col gap-4 print:hidden">
      <div>
        <h2 className="font-headline text-headline-home text-on-surface">
          Rate {dealerName}
        </h2>
        <p className="font-body text-body-sm text-slate-ink">
          Help Hingna MIDC factories identify the fastest, most reliable suppliers.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Star rating">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={stars === value}
              aria-label={`${value} star${value > 1 ? 's' : ''}`}
              onClick={() => setStars(value)}
              className="p-1 rounded-full hover:bg-surface-warm transition-colors"
            >
              <Star
                className={`w-7 h-7 ${
                  value <= stars ? 'fill-amber-400 text-amber-500' : 'text-outline-subtle'
                }`}
                aria-hidden="true"
              />
            </button>
          ))}
          <span className="font-label text-label-micro text-slate-ink ml-2 tabular-nums">
            {stars} / 5
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {RATING_QUICK_TAGS.map((tag) => {
            const active = selectedTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={active}
                onClick={() => toggleTag(tag)}
                className={`h-8 px-3 rounded-full font-label text-[11px] border transition-colors ${
                  active
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-surface-warm text-on-surface border-outline-subtle hover:bg-secondary'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>

        <textarea
          rows={2}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Optional feedback on response speed, packaging, or accuracy..."
          className="p-3 rounded-xl border border-outline-subtle bg-surface-warm text-body-sm"
        />

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-blush-surface border border-blush-border px-4 py-2.5 text-body-sm text-crimson-urgent"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="h-10 px-5 rounded-full bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-60 font-label text-label-micro self-start"
        >
          {submitting ? 'Submitting...' : 'Submit Supplier Rating'}
        </button>
      </form>
    </section>
  );
}
