'use client';

import { Menu, Wrench } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NAV_ITEMS } from '@/data/phase0PreviewData';
import type { HingnaZonePreset } from '@/lib/constants';
import { AlertsPopover } from './AlertsPopover';
import { RoleZoneControls } from './RoleZoneControls';

interface HeaderNavProps {
  activeZone: HingnaZonePreset;
  activeRoleLabel: string;
  activeRoleBadgeTone: string;
  onCycleZone: () => void;
  onCycleRole: () => void;
}

export function HeaderNav({
  activeZone,
  activeRoleLabel,
  activeRoleBadgeTone,
  onCycleZone,
  onCycleRole,
}: HeaderNavProps) {
  const headerRef = useRef<HTMLElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLUListElement | null>(null);

  const [activeHash, setActiveHash] = useState<string>('#overview');
  const [supportsNativePopover, setSupportsNativePopover] = useState<boolean>(true);
  const [fallbackMenuOpen, setFallbackMenuOpen] = useState<boolean>(false);

  useEffect(() => {
    const hasNativePopover = Object.hasOwn(HTMLElement.prototype, 'popover');
    setSupportsNativePopover(hasNativePopover);

    const headerEl = headerRef.current;
    const innerEl = innerRef.current;
    const menuEl = menuRef.current;
    if (!headerEl || !innerEl || !menuEl) {
      return;
    }

    let lastWideWidth = 0;
    let rafId = 0;

    const measureNavigation = () => {
      const currentlyWide = headerEl.classList.contains('is-wide');
      const currentWidth = headerEl.getBoundingClientRect().width;
      if (!currentlyWide && lastWideWidth > 0 && currentWidth < lastWideWidth - 1) {
        return;
      }

      const wasOpen =
        hasNativePopover &&
        typeof menuEl.matches === 'function' &&
        menuEl.matches(':popover-open');

      headerEl.classList.add('is-measuring', 'is-wide');
      menuEl.removeAttribute('popover');

      if (innerEl.scrollWidth <= innerEl.clientWidth + 1) {
        lastWideWidth = currentWidth;
        setFallbackMenuOpen(false);
      } else {
        headerEl.classList.remove('is-wide');
        menuEl.setAttribute('popover', 'auto');
        if (wasOpen && typeof menuEl.showPopover === 'function') {
          try {
            menuEl.showPopover();
          } catch {
            // Ignore overlapping top-layer transition
          }
        }
      }

      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => headerEl.classList.remove('is-measuring'));
    };

    measureNavigation();
    const observer = new ResizeObserver(measureNavigation);
    observer.observe(headerEl);
    observer.observe(menuEl);

    const syncHash = () => {
      if (window.location.hash) {
        setActiveHash(window.location.hash);
      }
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(rafId);
      window.removeEventListener('hashchange', syncHash);
    };
  }, []);

  const handleNavClick = (href: string) => {
    setActiveHash(href);
    const menuEl = menuRef.current;
    if (menuEl && supportsNativePopover && typeof menuEl.hidePopover === 'function') {
      try {
        if (menuEl.matches(':popover-open')) {
          menuEl.hidePopover();
        }
      } catch {
        // Ignore if already closed
      }
    }
    setFallbackMenuOpen(false);
  };

  return (
    <header ref={headerRef} className="site-header">
      <div ref={innerRef} className="header-inner">
        <a
          href="#overview"
          onClick={() => handleNavClick('#overview')}
          className="inline-flex items-center gap-2.5 rounded-full pr-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span className="w-9 h-9 rounded-full bg-primary text-on-primary inline-flex items-center justify-center shadow-sm shrink-0">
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
            <span className="font-label text-[11px] leading-tight text-slate-ink">
              MIDC Hingna • Phase 0
            </span>
          </span>
        </a>

        <nav className="site-nav" aria-label="Primary">
          <button
            className="menu-button h-10 px-3 rounded-full bg-surface-white border border-outline-subtle text-on-surface font-label text-label-pill inline-flex items-center gap-1.5 hover:bg-secondary active:scale-[0.97] transition-transform duration-press ease-press"
            type="button"
            popoverTarget="site-menu"
            popoverTargetAction="toggle"
            aria-controls="site-menu"
            aria-expanded={supportsNativePopover ? undefined : fallbackMenuOpen}
            onClick={() => {
              if (!supportsNativePopover) {
                setFallbackMenuOpen((prev) => !prev);
              }
            }}
          >
            <Menu className="w-4 h-4" aria-hidden="true" />
            <span>Menu</span>
          </button>

          <ul
            ref={menuRef}
            id="site-menu"
            className={`site-menu${!supportsNativePopover && fallbackMenuOpen ? ' :popover-open' : ''}`}
            popover="auto"
          >
            {NAV_ITEMS.map((item) => (
              <li key={item.id}>
                <a
                  href={item.href}
                  aria-current={activeHash === item.href ? 'page' : undefined}
                  onClick={() => handleNavClick(item.href)}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <RoleZoneControls
            activeZone={activeZone}
            activeRoleLabel={activeRoleLabel}
            activeRoleBadgeTone={activeRoleBadgeTone}
            onCycleZone={onCycleZone}
            onCycleRole={onCycleRole}
          />
          <AlertsPopover />
        </div>
      </div>
    </header>
  );
}
