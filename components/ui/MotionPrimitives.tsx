'use client';

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export interface SlidingTabOption<T extends string> {
  id: T;
  label: string;
}

interface SlidingPillTabsProps<T extends string> {
  options: ReadonlyArray<SlidingTabOption<T>>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel?: string;
  role?: 'tablist' | 'group';
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Spring-gliding capsule tab bar (Linear / Apple-inspired) built with zero extra deps.
 * Smoothly translates and resizes the dark active thumb between tabs via ResizeObserver.
 */
export function SlidingPillTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  role = 'tablist',
  size = 'md',
  className = '',
}: SlidingPillTabsProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Map<T, HTMLButtonElement>>(new Map());
  const [thumb, setThumb] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const updateThumb = () => {
      const container = containerRef.current;
      const activeBtn = buttonRefs.current.get(value);
      if (!container || !activeBtn) return;

      setThumb({
        left: activeBtn.offsetLeft,
        width: activeBtn.offsetWidth,
        ready: true,
      });
    };

    updateThumb();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateThumb);
    ro.observe(container);
    return () => ro.disconnect();
  }, [value, options]);

  const padClass = size === 'sm' ? 'h-8 px-3 text-[11px]' : 'h-9 px-4 text-label-micro';

  return (
    <div
      ref={containerRef}
      role={role}
      aria-label={ariaLabel}
      className={`relative inline-flex flex-wrap items-center gap-0.5 rounded-full bg-surface-white border border-outline-subtle p-1 shadow-sm ${className}`}
    >
      {thumb.ready && (
        <span
          aria-hidden="true"
          className="sliding-pill-thumb absolute top-1 bottom-1 left-0 rounded-full bg-primary shadow-sm pointer-events-none"
          style={{
            width: `${thumb.width}px`,
            transform: `translateX(${thumb.left}px)`,
          }}
        />
      )}

      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            ref={(el) => {
              if (el) buttonRefs.current.set(option.id, el);
              else buttonRefs.current.delete(option.id);
            }}
            type="button"
            role={role === 'tablist' ? 'tab' : undefined}
            aria-selected={role === 'tablist' ? active : undefined}
            aria-pressed={role === 'group' ? active : undefined}
            onClick={() => onChange(option.id)}
            className={`relative z-10 rounded-full font-label whitespace-nowrap transition-colors duration-200 ${padClass} ${
              active ? 'text-on-primary' : 'text-slate-ink hover:text-on-surface'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Smooth IntersectionObserver scroll reveal (compositor-only opacity + transform).
 */
export function RevealOnScroll({
  children,
  delayMs = 0,
  className = '',
}: {
  children: ReactNode;
  delayMs?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -24px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: delayMs ? `${delayMs}ms` : undefined }}
      className={`spindle-reveal ${visible ? 'is-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Smooth eased integer counter for KPI tiles.
 */
export function AnimatedCounter({ value }: { value: number }) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const start = prevRef.current;
    const end = value;
    prevRef.current = value;

    if (
      start === end ||
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setDisplay(end);
      return;
    }

    let rafId = 0;
    const duration = 420;
    const startTime = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(start + (end - start) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  return <span className="tabular-nums">{display}</span>;
}

/**
 * Tactile warm-stone skeleton grid replacing plain "Loading..." text states.
 */
export function ShimmerCardGrid({
  count = 4,
  columnsClass = 'grid-cols-1 md:grid-cols-2',
}: {
  count?: number;
  columnsClass?: string;
}) {
  return (
    <div
      role="status"
      aria-label="Loading content"
      className={`grid ${columnsClass} gap-4`}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-bento bg-surface-white border border-outline-subtle p-4 flex flex-col gap-3 overflow-hidden"
        >
          <div className="h-32 w-full rounded-2xl spindle-shimmer" />
          <div className="h-4 w-2/3 rounded-full spindle-shimmer" />
          <div className="h-3 w-full rounded-full spindle-shimmer" />
          <div className="flex justify-between gap-3 pt-2">
            <div className="h-8 w-24 rounded-full spindle-shimmer" />
            <div className="h-8 w-20 rounded-full spindle-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}
