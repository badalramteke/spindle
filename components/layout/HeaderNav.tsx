'use client';

import { LogIn, LogOut, Menu, UserPlus, Wrench, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { getRoleHomeRoute, ROLE_LABELS } from '@/lib/auth/roleRoutes';
import { useAuthSession } from '@/lib/auth/useAuthSession';
import { AlertsPopover } from './AlertsPopover';

interface NavLinkItem {
  href: string;
  label: string;
  exact?: boolean;
}

export function HeaderNav() {
  const pathname = usePathname();
  const { loading, session, profile, signOut } = useAuthSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuWrapRef = useRef<HTMLDivElement | null>(null);
  const navBarRef = useRef<HTMLElement | null>(null);
  const navItemRefs = useRef<Map<string, HTMLAnchorElement>>(new Map());
  const [pillRect, setPillRect] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const isSignedIn = !loading && Boolean(session) && Boolean(profile);

  const navLinks = useMemo<NavLinkItem[]>(() => {
    if (!isSignedIn || !profile) {
      return [
        { href: '/', label: 'Home', exact: true },
        { href: '/suppliers', label: 'Suppliers' },
      ];
    }

    if (profile.role === 'factory_maintenance' || profile.role === 'factory_procurement') {
      return [
        { href: '/factory', label: 'Dashboard', exact: true },
        { href: '/factory/request/new', label: 'New Request' },
        { href: '/suppliers', label: 'Suppliers' },
      ];
    }

    if (profile.role === 'dealer' || profile.role === 'workshop') {
      return [
        { href: '/supplier', label: 'Dashboard', exact: true },
        { href: '/supplier/inventory', label: 'Inventory' },
        { href: '/suppliers', label: 'Directory' },
      ];
    }

    return [
      { href: '/admin', label: 'Console', exact: true },
      { href: '/suppliers', label: 'Suppliers' },
    ];
  }, [isSignedIn, profile]);

  const isLinkActive = (item: NavLinkItem): boolean => {
    if (!pathname) return false;
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const activeHref = navLinks.find((item) => isLinkActive(item))?.href ?? null;

  useLayoutEffect(() => {
    const measurePill = () => {
      if (!activeHref) {
        setPillRect((prev) => ({ ...prev, ready: false }));
        return;
      }
      const el = navItemRefs.current.get(activeHref);
      if (!el) return;
      setPillRect({ left: el.offsetLeft, width: el.offsetWidth, ready: true });
    };
    measurePill();
    const navEl = navBarRef.current;
    if (!navEl || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measurePill);
    ro.observe(navEl);
    return () => ro.disconnect();
  }, [activeHref, navLinks]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(event.target as Node)) {
        setMobileOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-40 bg-surface/85 backdrop-blur-xl border-b border-outline-subtle/80">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Left: Minimal Brand Mark */}
        <Link
          href={isSignedIn && profile ? getRoleHomeRoute(profile.role) : '/'}
          className="inline-flex items-center gap-2.5 rounded-full pr-2 shrink-0 group"
        >
          <span className="w-9 h-9 rounded-full bg-primary text-on-primary inline-flex items-center justify-center shadow-sm transition-transform duration-200 group-hover:scale-105">
            <Wrench className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="flex items-center gap-1.5">
              <span className="font-display text-[24px] leading-none tracking-tight text-on-surface">
                Spindle
              </span>
              <span className="relative flex h-2 w-2 items-center justify-center" aria-hidden="true">
                <span className="spindle-pulse-ring absolute inline-flex h-full w-full rounded-full bg-live-green opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-live-green" />
              </span>
            </span>
            <span className="font-label text-[11px] leading-tight text-muted-ink">
              Hingna MIDC
            </span>
          </span>
        </Link>

        {/* Center: Clean Role-Aware Sliding Pill Navigation (Desktop) */}
        <nav
          ref={navBarRef}
          aria-label="Primary navigation"
          className="relative hidden md:flex items-center gap-0.5 rounded-full bg-surface-white/95 border border-outline-subtle p-1 shadow-sm"
        >
          {pillRect.ready && (
            <span
              aria-hidden="true"
              className="sliding-pill-thumb absolute top-1 bottom-1 left-0 rounded-full bg-primary shadow-sm pointer-events-none"
              style={{
                width: `${pillRect.width}px`,
                transform: `translateX(${pillRect.left}px)`,
              }}
            />
          )}
          {navLinks.map((item) => {
            const active = isLinkActive(item);
            return (
              <Link
                key={item.href}
                ref={(el) => {
                  if (el) navItemRefs.current.set(item.href, el);
                  else navItemRefs.current.delete(item.href);
                }}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`relative z-10 h-8 px-4 rounded-full font-label text-label-micro inline-flex items-center whitespace-nowrap transition-colors duration-200 ${
                  active
                    ? 'text-on-primary'
                    : 'text-slate-ink hover:text-on-surface'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Actions + Mobile Drawer Toggle */}
        <div ref={menuWrapRef} className="relative flex items-center gap-2 shrink-0">
          <AlertsPopover />

          {isSignedIn && profile ? (
            <div className="hidden sm:flex items-center gap-2">
              <span className="hidden lg:inline-flex items-center h-9 px-3 rounded-full bg-mint-surface border border-live-green/25 font-label text-[11px] text-green-ink whitespace-nowrap">
                {ROLE_LABELS[profile.role]}
              </span>
              <button
                type="button"
                onClick={() => void signOut()}
                className="btn-press h-9 px-3.5 rounded-full bg-surface-white border border-outline-subtle text-on-surface hover:bg-secondary font-label text-label-micro inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                href="/login"
                className="btn-press h-9 px-3.5 rounded-full bg-surface-white border border-outline-subtle text-on-surface hover:bg-secondary font-label text-label-micro inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign In</span>
              </Link>
              <Link
                href="/register"
                className="btn-press h-9 px-4 rounded-full bg-primary text-on-primary hover:bg-primary-hover font-label text-label-micro inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Get Started</span>
              </Link>
            </div>
          )}

          {/* Mobile Menu Button */}
          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-menu"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="btn-press md:hidden w-10 h-10 rounded-full bg-surface-white border border-outline-subtle text-on-surface inline-flex items-center justify-center hover:bg-secondary"
          >
            {mobileOpen ? (
              <X className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Menu className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          {/* Animated Mobile Menu Dropdown */}
          {mobileOpen && (
            <div
              id="mobile-nav-menu"
              role="navigation"
              aria-label="Mobile navigation"
              className="popover-panel md:hidden absolute right-0 top-12 w-60 rounded-bento bg-surface-white border border-outline-subtle shadow-xl p-2 flex flex-col gap-1 z-50"
            >
              {navLinks.map((item) => {
                const active = isLinkActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={`btn-press h-10 px-3.5 rounded-xl font-label text-label-pill inline-flex items-center ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'text-slate-ink hover:text-on-surface hover:bg-surface'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}

              <div className="my-1 border-t border-outline-subtle" />

              {isSignedIn && profile ? (
                <>
                  <span className="px-3.5 py-1.5 font-label text-[11px] text-green-ink">
                    {ROLE_LABELS[profile.role]}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      void signOut();
                    }}
                    className="btn-press h-10 px-3.5 rounded-xl text-left text-crimson-urgent hover:bg-blush-surface font-label text-label-pill inline-flex items-center gap-2"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="btn-press h-10 px-3.5 rounded-xl text-on-surface hover:bg-surface font-label text-label-pill inline-flex items-center gap-2"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>Sign In</span>
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileOpen(false)}
                    className="btn-press h-10 px-3.5 rounded-xl bg-primary text-on-primary font-label text-label-pill inline-flex items-center gap-2"
                  >
                    <UserPlus className="w-4 h-4" aria-hidden="true" />
                    <span>Get Started</span>
                  </Link>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
