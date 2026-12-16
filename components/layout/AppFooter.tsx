interface AppFooterProps {
  activeZoneLabel: string;
}

export function AppFooter({ activeZoneLabel }: AppFooterProps) {
  return (
    <footer className="border-t border-outline-subtle bg-surface-warm">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-body-sm text-slate-ink">
        <p>
          <strong className="text-on-surface">Spindle</strong> • Hingna MIDC Industrial Spare-Parts Network (Nagpur)
        </p>
        <p className="tabular-nums">
          Phase 0 Skeleton • Static Export Ready (<code className="font-mono">output: &apos;export&apos;</code>) • Zone: {activeZoneLabel}
        </p>
      </div>
    </footer>
  );
}
