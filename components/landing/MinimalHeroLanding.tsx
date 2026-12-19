'use client';

import { ArrowRight, Pause, Play, Store, Wrench } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import {
  DeliveryRouteIllustration,
  VerifiedShieldIllustration,
} from '@/components/ui/IndustrialIllustrations';
import { RevealOnScroll } from '@/components/ui/MotionPrimitives';
import { getRoleHomeRoute, ROLE_LABELS } from '@/lib/auth/roleRoutes';
import { useAuthSession } from '@/lib/auth/useAuthSession';

const SHOWCASE_CATEGORIES = [
  { name: 'Bearings', img: '/images/parts/bearings.jpg' },
  { name: 'Belts', img: '/images/parts/belts.jpg' },
  { name: 'Sensors', img: '/images/parts/sensors.jpg' },
  { name: 'Valves', img: '/images/parts/valves.jpg' },
  { name: 'Hydraulics', img: '/images/parts/hydraulics.jpg' },
  { name: 'Motors', img: '/images/parts/motors.jpg' },
  { name: 'Fasteners', img: '/images/parts/fasteners.jpg' },
  { name: 'Electricals', img: '/images/parts/electricals.jpg' },
] as const;

const STORY_STEPS = [
  {
    num: '01',
    title: 'Raise Part',
    sub: 'Search code or pick category',
    img: '/images/parts/bearings.jpg',
  },
  {
    num: '02',
    title: 'Confirm Stock',
    sub: 'Live qty, ETA & price',
    img: '/images/parts/valves.jpg',
  },
  {
    num: '03',
    title: 'Porter Dispatch',
    sub: 'Route map & 4-digit OTP',
    img: '/images/parts/motors.jpg',
  },
] as const;

export function MinimalHeroLanding() {
  const { loading, session, profile, signOut } = useAuthSession();
  const [marqueePlaying, setMarqueePlaying] = useState(true);
  const isSignedIn = !loading && Boolean(session) && Boolean(profile);
  const workspaceHref = profile ? getRoleHomeRoute(profile.role) : '/login';

  return (
    <div className="min-h-dvh bg-surface text-on-surface flex flex-col">
      {/* Minimal Glass Top Bar */}
      <header className="sticky top-0 z-40 bg-surface/80 backdrop-blur-xl border-b border-outline-subtle/70">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-full group"
          >
            <span className="w-9 h-9 rounded-full bg-primary text-on-primary inline-flex items-center justify-center shadow-sm transition-transform duration-300 group-hover:scale-105">
              <Wrench className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="flex items-center gap-1.5">
              <span className="font-display text-[26px] leading-none tracking-tight text-on-surface">
                Spindle
              </span>
              <span className="relative flex h-2 w-2 items-center justify-center" aria-hidden="true">
                <span className="spindle-pulse-ring absolute inline-flex h-full w-full rounded-full bg-live-green opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-live-green" />
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              href="/suppliers"
              className="hidden sm:inline-flex btn-press h-10 px-4 rounded-full text-slate-ink hover:text-on-surface hover:bg-surface-white/80 font-label text-label-pill items-center gap-1.5"
            >
              <Store className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Suppliers</span>
            </Link>

            {isSignedIn && profile ? (
              <>
                <Link
                  href={workspaceHref}
                  className="btn-press h-10 px-4 rounded-full bg-primary text-on-primary hover:bg-primary-hover font-label text-label-pill inline-flex items-center gap-1.5"
                >
                  <span>{ROLE_LABELS[profile.role]}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="btn-press h-10 px-4 rounded-full bg-surface-white border border-outline-subtle text-on-surface hover:bg-secondary font-label text-label-pill"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="btn-press h-10 px-4 rounded-full bg-surface-white border border-outline-subtle text-on-surface hover:bg-secondary font-label text-label-pill inline-flex items-center"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="btn-press hidden sm:inline-flex h-10 px-5 rounded-full bg-primary text-on-primary hover:bg-primary-hover font-label text-label-pill items-center gap-1.5"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-12 sm:gap-16">
        {/* 1. Ambient Editorial Hero Showcase */}
        <section
          aria-labelledby="spindle-hero-title"
          className="relative w-full min-h-[500px] sm:min-h-[580px] lg:h-[calc(100dvh-10rem)] lg:max-h-[680px] rounded-hero overflow-hidden bg-primary shadow-xl flex flex-col justify-between p-6 sm:p-10 lg:p-14"
        >
          <Image
            src="/images/spindle-hero.jpg"
            alt="Precision steel ball bearings, CNC gears, and industrial sensor housing on matte dark slate"
            fill
            priority
            sizes="(max-width: 1152px) 100vw, 1152px"
            className="object-cover object-right sm:object-center spindle-ken-burns"
          />

          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-primary/95 via-primary/50 to-primary/20 lg:bg-gradient-to-r lg:from-primary/92 lg:via-primary/48 lg:to-transparent"
          />

          {/* Top Floating Tag */}
          <div className="relative z-10 flex items-center justify-between gap-3">
            <span className="hero-stagger-1 inline-flex items-center px-3.5 py-1.5 rounded-full bg-coral-vermilion text-primary -rotate-2 shadow-md font-label text-label-sticker uppercase">
              HINGNA MIDC • NAGPUR
            </span>
          </div>

          {/* Bottom Content + Floating Glass Thumb Cluster */}
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-8 pt-20 sm:pt-0">
            <div className="max-w-xl flex flex-col gap-4 sm:gap-5">
              <h1
                id="spindle-hero-title"
                className="hero-stagger-1 font-display text-[58px] sm:text-[74px] lg:text-[88px] leading-[0.92] tracking-[-0.03em] text-cream-display"
              >
                Spindle
              </h1>

              <p className="hero-stagger-2 font-body text-[16px] sm:text-[18px] leading-relaxed text-secondary/95 max-w-md text-pretty">
                Spare parts from verified nearby factories, dealers, and workshops—dispatched in minutes.
              </p>

              <div className="hero-stagger-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                {isSignedIn ? (
                  <Link
                    href={workspaceHref}
                    className="btn-press h-12 px-7 rounded-full bg-cream-display text-primary hover:bg-surface-white font-label text-label-action inline-flex items-center justify-center gap-2 shadow-md"
                  >
                    <span>Open Workspace</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/register"
                      className="btn-press h-12 px-7 rounded-full bg-cream-display text-primary hover:bg-surface-white font-label text-label-action inline-flex items-center justify-center gap-2 shadow-md"
                    >
                      <span>Get Started</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/login#demo"
                      className="btn-press h-12 px-7 rounded-full spindle-glass-dark text-cream-display hover:bg-white/20 font-label text-label-action-secondary inline-flex items-center justify-center"
                    >
                      Try 1-Click Demo
                    </Link>
                  </>
                )}
              </div>
            </div>

            {/* Subtle Floating Studio Part Cluster (Desktop) */}
            <Link
              href="/suppliers"
              className="hero-stagger-4 spindle-float-slow hidden lg:flex items-center gap-3 rounded-full spindle-glass-dark px-4 py-2.5 hover:bg-white/15 transition-colors self-end"
            >
              <div className="flex -space-x-3">
                {SHOWCASE_CATEGORIES.slice(0, 4).map((cat) => (
                  <div
                    key={cat.name}
                    className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-primary bg-surface-warm shrink-0"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={cat.img}
                      alt={cat.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
              <div className="pr-1">
                <span className="font-title text-[13px] text-cream-display block leading-tight">
                  8 Live Categories
                </span>
                <span className="font-label text-[11px] text-secondary/85 block leading-tight">
                  Browse verified stock
                </span>
              </div>
            </Link>
          </div>
        </section>

        {/* 2. Smooth Studio Spare-Part Photo Marquee */}
        <RevealOnScroll className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-[30px] sm:text-[36px] leading-none text-on-surface">
              Ready Nearby
            </h2>
            <button
              type="button"
              onClick={() => setMarqueePlaying((prev) => !prev)}
              className="btn-press h-8 px-3 rounded-full bg-surface-white border border-outline-subtle text-slate-ink hover:text-on-surface font-label text-[11px] inline-flex items-center gap-1.5"
            >
              {marqueePlaying ? (
                <>
                  <Pause className="w-3 h-3" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3" aria-hidden="true" />
                  <span>Play</span>
                </>
              )}
            </button>
          </div>

          <div className="spindle-marquee-viewport overflow-hidden rounded-hero py-2 -mx-1 px-1">
            <div className={`spindle-marquee-track ${marqueePlaying ? 'is-playing' : ''}`}>
              {[...SHOWCASE_CATEGORIES, ...SHOWCASE_CATEGORIES].map((cat, idx) => (
                <Link
                  key={`${cat.name}-${idx}`}
                  href="/suppliers"
                  className="group card-smooth relative w-44 sm:w-52 aspect-square rounded-bento overflow-hidden bg-surface-warm border border-outline-subtle shrink-0 shadow-sm"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={cat.img}
                    alt={cat.name}
                    className="w-full h-full object-cover spindle-img-zoom"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-primary/80 via-primary/20 to-transparent"
                  />
                  <span className="absolute bottom-3 left-3.5 font-title text-[14px] text-cream-display">
                    {cat.name}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </RevealOnScroll>

        {/* 3. Visual 3-Step Story Cards (Zero Text Walls) */}
        <RevealOnScroll className="flex flex-col gap-5">
          <h2 className="font-display text-[30px] sm:text-[36px] leading-none text-on-surface">
            Three Moves. Zero Downtime.
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {STORY_STEPS.map((step) => (
              <div
                key={step.num}
                className="group card-smooth relative h-72 sm:h-80 rounded-hero overflow-hidden bg-primary shadow-md"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={step.img}
                  alt={step.title}
                  loading="lazy"
                  className="w-full h-full object-cover spindle-img-zoom opacity-90"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-primary/95 via-primary/35 to-transparent"
                />
                <span className="absolute top-4 left-4 w-9 h-9 rounded-full spindle-glass-dark font-label text-[12px] text-cream-display inline-flex items-center justify-center tabular-nums">
                  {step.num}
                </span>
                <div className="absolute bottom-5 left-5 right-5 flex flex-col gap-1">
                  <h3 className="font-display text-[34px] leading-none text-cream-display">
                    {step.title}
                  </h3>
                  <p className="font-body text-body-sm text-secondary/90">{step.sub}</p>
                </div>
              </div>
            ))}
          </div>
        </RevealOnScroll>

        {/* 4. Asymmetric Visual Bento Finale */}
        <RevealOnScroll className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Link
            href="/suppliers"
            className="group card-smooth lg:col-span-7 relative rounded-hero overflow-hidden bg-primary min-h-[260px] p-7 sm:p-9 flex flex-col justify-between shadow-lg"
          >
            <Image
              src="/images/spindle-auth.jpg"
              alt="Industrial brass valve, bearing, and rubber belt"
              fill
              sizes="(max-width: 1024px) 100vw, 58vw"
              className="object-cover opacity-55 spindle-img-zoom"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-primary/90 via-primary/65 to-primary/30"
            />
            <div className="relative z-10 flex items-center justify-between gap-2">
              <VerifiedShieldIllustration className="w-16 h-16" />
              <span className="w-10 h-10 rounded-full spindle-glass-dark text-cream-display inline-flex items-center justify-center transition-transform duration-300 group-hover:translate-x-1">
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <div className="relative z-10 mt-6">
              <span className="font-label text-label-sticker uppercase text-coral-vermilion">
                Trusted Cluster
              </span>
              <h3 className="font-display text-[38px] sm:text-[44px] leading-[0.98] text-cream-display mt-1">
                Explore Verified Suppliers
              </h3>
            </div>
          </Link>

          <Link
            href={isSignedIn ? workspaceHref : '/register'}
            className="group card-smooth lg:col-span-5 rounded-hero bg-surface-warm spindle-dot-grid border border-outline-subtle min-h-[260px] p-7 sm:p-9 flex flex-col justify-between shadow-sm"
          >
            <DeliveryRouteIllustration className="w-full max-w-[240px] h-24 self-center" />
            <div className="flex items-end justify-between gap-4">
              <div>
                <span className="font-label text-label-sticker uppercase text-green-ink">
                  Hingna MIDC
                </span>
                <h3 className="font-display text-[34px] leading-[0.98] text-on-surface mt-1">
                  {isSignedIn ? 'Go to Dashboard' : 'Join the Network'}
                </h3>
              </div>
              <span className="w-10 h-10 rounded-full bg-primary text-on-primary inline-flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:translate-x-1">
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
          </Link>
        </RevealOnScroll>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 border-t border-outline-subtle/70 flex flex-wrap items-center justify-between gap-2 text-body-sm text-muted-ink">
        <span>
          <strong className="text-on-surface">Spindle</strong> • Hingna MIDC, Nagpur
        </span>
        <span>Bearings • Sensors • Belts • Valves • Motors</span>
      </footer>
    </div>
  );
}
