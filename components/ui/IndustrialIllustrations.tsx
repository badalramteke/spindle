'use client';

/**
 * High-craft Swiss industrial vector illustrations matching Spindle's palette
 * (#F6F6F4 warm stone, #111111 carbon ink, #E5E9F0 steel, #FF5A5F coral, #16A34A green).
 * Zero external network requests, razor-sharp at every DPI.
 */

export function EmptyOrdersIllustration({ className = 'w-28 h-28' }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 140" fill="none" aria-hidden="true" className={className}>
      <circle cx="70" cy="72" r="50" fill="#F6F6F4" />
      <rect x="26" y="48" width="76" height="58" rx="10" fill="#FFFFFF" stroke="#111111" strokeWidth="2.5" />
      <path d="M26 66H102" stroke="#111111" strokeWidth="2" />
      <rect x="56" y="48" width="16" height="28" rx="2" fill="#FF5A5F" />
      <line x1="38" y1="80" x2="66" y2="80" stroke="#D1D5DB" strokeWidth="3" strokeLinecap="round" />
      <line x1="38" y1="90" x2="54" y2="90" stroke="#D1D5DB" strokeWidth="3" strokeLinecap="round" />
      <g transform="translate(88 76)">
        <circle cx="18" cy="18" r="18" fill="#E5E9F0" stroke="#111111" strokeWidth="2.5" />
        <circle cx="18" cy="18" r="7" fill="#FFFFFF" stroke="#111111" strokeWidth="2.5" />
        <path d="M18 0V6M18 30V36M0 18H6M30 18H36" stroke="#111111" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <circle cx="106" cy="36" r="8" fill="#16A34A" />
      <path d="M102.5 36L105 38.5L109.5 33.5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function VerifiedShieldIllustration({ className = 'w-28 h-28' }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 140" fill="none" aria-hidden="true" className={className}>
      <circle cx="70" cy="70" r="52" fill="#F6F6F4" />
      <path
        d="M70 22L106 36V66C106 90 90 109 70 118C50 109 34 90 34 66V36L70 22Z"
        fill="#FFFFFF"
        stroke="#111111"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <circle cx="70" cy="68" r="20" fill="#E5E9F0" stroke="#111111" strokeWidth="2" />
      <circle cx="70" cy="68" r="11" fill="#16A34A" />
      <path
        d="M64.5 68L68.3 71.8L76 64"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="34" cy="36" r="3" fill="#FF5A5F" />
      <circle cx="106" cy="36" r="3" fill="#111111" />
    </svg>
  );
}

export function DeliveryRouteIllustration({ className = 'w-44 h-24' }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 110" fill="none" aria-hidden="true" className={className}>
      <rect x="6" y="6" width="228" height="98" rx="20" fill="#F6F6F4" />
      <path
        d="M36 74C68 30 148 92 204 38"
        stroke="#FF5A5F"
        strokeWidth="3"
        strokeDasharray="6 6"
        strokeLinecap="round"
      />
      <circle cx="36" cy="74" r="9" fill="#FF5A5F" stroke="#111111" strokeWidth="2.5" />
      <circle cx="36" cy="74" r="3" fill="#FFFFFF" />
      <circle cx="204" cy="38" r="9" fill="#16A34A" stroke="#111111" strokeWidth="2.5" />
      <circle cx="204" cy="38" r="3" fill="#FFFFFF" />
      <g transform="translate(106 38)">
        <rect x="0" y="0" width="28" height="22" rx="6" fill="#111111" />
        <rect x="10" y="0" width="8" height="10" fill="#FF5A5F" />
        <circle cx="7" cy="28" r="4" fill="#FFFFFF" stroke="#111111" strokeWidth="2" />
        <circle cx="21" cy="28" r="4" fill="#FFFFFF" stroke="#111111" strokeWidth="2" />
      </g>
    </svg>
  );
}

export function SupplierShopIllustration({ className = 'w-24 h-24' }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 120" fill="none" aria-hidden="true" className={className}>
      <rect x="10" y="10" width="120" height="100" rx="22" fill="#F6F6F4" />
      <rect x="28" y="48" width="84" height="48" rx="8" fill="#FFFFFF" stroke="#111111" strokeWidth="2.5" />
      <path
        d="M22 48L30 28H110L118 48H22Z"
        fill="#111111"
        stroke="#111111"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <rect x="44" y="28" width="16" height="20" fill="#FF5A5F" />
      <rect x="80" y="28" width="16" height="20" fill="#FF5A5F" />
      <rect x="42" y="64" width="24" height="32" rx="4" fill="#E5E9F0" stroke="#111111" strokeWidth="2" />
      <rect x="76" y="64" width="22" height="18" rx="4" fill="#E5E9F0" stroke="#111111" strokeWidth="2" />
      <circle cx="110" cy="28" r="7" fill="#16A34A" stroke="#FFFFFF" strokeWidth="2" />
    </svg>
  );
}

export function WorkshopToolsIllustration({ className = 'w-24 h-24' }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 120" fill="none" aria-hidden="true" className={className}>
      <rect x="10" y="10" width="120" height="100" rx="22" fill="#F6F6F4" />
      {/* Induction motor cylinder */}
      <rect x="30" y="40" width="66" height="44" rx="10" fill="#E5E9F0" stroke="#111111" strokeWidth="2.5" />
      <line x1="46" y1="40" x2="46" y2="84" stroke="#111111" strokeWidth="2" />
      <line x1="58" y1="40" x2="58" y2="84" stroke="#111111" strokeWidth="2" />
      <line x1="70" y1="40" x2="70" y2="84" stroke="#111111" strokeWidth="2" />
      <rect x="96" y="54" width="16" height="16" rx="3" fill="#111111" />
      <rect x="40" y="84" width="46" height="8" rx="3" fill="#111111" />
      {/* Wrench accent */}
      <circle cx="96" cy="36" r="14" fill="#FFFFFF" stroke="#111111" strokeWidth="2.5" />
      <circle cx="96" cy="36" r="5" fill="#FF5A5F" />
    </svg>
  );
}

export function FactorySurplusIllustration({ className = 'w-24 h-24' }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 120" fill="none" aria-hidden="true" className={className}>
      <rect x="10" y="10" width="120" height="100" rx="22" fill="#F6F6F4" />
      <rect x="30" y="58" width="42" height="34" rx="6" fill="#FFFFFF" stroke="#111111" strokeWidth="2.5" />
      <rect x="68" y="58" width="42" height="34" rx="6" fill="#E5E9F0" stroke="#111111" strokeWidth="2.5" />
      <rect x="48" y="30" width="44" height="32" rx="6" fill="#FFFFFF" stroke="#111111" strokeWidth="2.5" />
      <rect x="64" y="30" width="12" height="14" fill="#FF5A5F" />
      <circle cx="98" cy="38" r="10" fill="#16A34A" stroke="#FFFFFF" strokeWidth="2" />
      <path d="M94.5 38L97 40.5L101.5 35.5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function InventoryShelfIllustration({ className = 'w-28 h-24' }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 120" fill="none" aria-hidden="true" className={className}>
      <rect x="8" y="8" width="124" height="104" rx="22" fill="#F6F6F4" />
      <path d="M26 26V96M114 26V96M26 50H114M26 78H114" stroke="#111111" strokeWidth="2.5" strokeLinecap="round" />
      {/* Top shelf items */}
      <circle cx="48" cy="40" r="9" fill="#E5E9F0" stroke="#111111" strokeWidth="2" />
      <circle cx="48" cy="40" r="3" fill="#FFFFFF" stroke="#111111" strokeWidth="1.5" />
      <rect x="66" y="30" width="20" height="19" rx="3" fill="#FFFFFF" stroke="#111111" strokeWidth="2" />
      <rect x="92" y="34" width="14" height="15" rx="3" fill="#FF5A5F" />
      {/* Bottom shelf items */}
      <rect x="36" y="58" width="28" height="19" rx="4" fill="#FFFFFF" stroke="#111111" strokeWidth="2" />
      <rect x="72" y="60" width="32" height="17" rx="4" fill="#111111" />
      <circle cx="106" cy="24" r="6" fill="#16A34A" />
    </svg>
  );
}

export function FactoryFloorIllustration({ className = 'w-28 h-24' }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 120" fill="none" aria-hidden="true" className={className}>
      <rect x="8" y="8" width="124" height="104" rx="22" fill="#F6F6F4" />
      <path
        d="M24 92V48L50 62V48L76 62V48L102 62V32H116V92H24Z"
        fill="#FFFFFF"
        stroke="#111111"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <rect x="36" y="72" width="12" height="12" rx="2" fill="#E5E9F0" />
      <rect x="56" y="72" width="12" height="12" rx="2" fill="#E5E9F0" />
      <rect x="76" y="72" width="12" height="12" rx="2" fill="#E5E9F0" />
      <circle cx="109" cy="26" r="6" fill="#FF5A5F" />
    </svg>
  );
}
