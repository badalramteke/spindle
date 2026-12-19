import { ArrowLeft, Wrench } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

interface AuthSplitShellProps {
  children: ReactNode;
}

export function AuthSplitShell({ children }: AuthSplitShellProps) {
  return (
    <div className="min-h-dvh bg-surface text-on-surface flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span className="w-8 h-8 rounded-full bg-primary text-on-primary inline-flex items-center justify-center shrink-0">
            <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
          <span className="font-display text-[24px] leading-none tracking-tight text-on-surface">
            Spindle
          </span>
        </Link>

        <Link
          href="/"
          className="h-9 px-3.5 rounded-full bg-surface-white border border-outline-subtle text-on-surface hover:bg-secondary active:scale-[0.98] transition-all duration-press font-label text-label-micro inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Home</span>
        </Link>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Editorial Industrial Visual Panel (Desktop) */}
          <div className="hidden lg:block lg:col-span-5 relative rounded-hero overflow-hidden bg-primary min-h-[560px] shadow-xl">
            <Image
              src="/images/spindle-auth.jpg"
              alt="Curated brass hydraulic valve, steel ball bearing, and rubber V-belt on stone plinths"
              fill
              priority
              sizes="(min-width: 1024px) 42vw, 100vw"
              className="object-cover spindle-ken-burns"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-primary/90 via-primary/25 to-primary/15"
            />
            <div className="absolute top-6 left-6 flex items-center -space-x-2.5 spindle-float-slow">
              {['/images/parts/bearings.jpg', '/images/parts/sensors.jpg', '/images/parts/motors.jpg'].map(
                (src) => (
                  <div
                    key={src}
                    className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-white/80 bg-surface-warm shadow-md"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="" className="w-full h-full object-cover" />
                  </div>
                )
              )}
            </div>
            <div className="absolute bottom-0 left-0 right-0 p-7 flex flex-col gap-2">
              <span className="hero-stagger-1 font-label text-label-sticker uppercase text-coral-vermilion">
                Hingna MIDC • Nagpur
              </span>
              <p className="hero-stagger-2 font-display text-[34px] leading-[1.03] text-cream-display">
                Verified spare parts, ready nearby.
              </p>
            </div>
          </div>

          {/* Clean Auth Form Column */}
          <div className="lg:col-span-7 flex items-center justify-center">{children}</div>
        </div>
      </main>
    </div>
  );
}
