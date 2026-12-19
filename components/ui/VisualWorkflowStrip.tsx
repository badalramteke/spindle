'use client';

import {
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  KeyRound,
  MapPin,
  Package,
  Scale,
  ShieldCheck,
  Truck,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export type WorkflowVariant = 'factory' | 'supplier' | 'onboarding' | 'admin' | 'inventory';

interface StepDef {
  label: string;
  Icon: LucideIcon;
  accent?: boolean;
}

const WORKFLOW_STEPS: Readonly<Record<WorkflowVariant, readonly StepDef[]>> = {
  factory: [
    { label: 'Raise Part', Icon: Zap, accent: true },
    { label: 'Compare Quotes', Icon: Scale },
    { label: 'Reserve Order', Icon: CheckCircle2 },
    { label: 'OTP Receive', Icon: KeyRound },
  ],
  supplier: [
    { label: 'Stock Fresh', Icon: Package },
    { label: 'Confirm Qty', Icon: BellRing, accent: true },
    { label: 'Handover', Icon: Truck },
    { label: 'Get Rated', Icon: ShieldCheck },
  ],
  onboarding: [
    { label: 'Pin Gate', Icon: MapPin, accent: true },
    { label: 'Quick Review', Icon: ClipboardCheck },
    { label: 'Go Live', Icon: CheckCircle2 },
  ],
  admin: [
    { label: 'Verify Docs', Icon: ShieldCheck, accent: true },
    { label: 'Monitor Urgent', Icon: BellRing },
    { label: 'Resolve Disputes', Icon: Scale },
    { label: 'Audit Trail', Icon: ClipboardCheck },
  ],
  inventory: [
    { label: 'Add / CSV', Icon: Package, accent: true },
    { label: 'Verify Today', Icon: CheckCircle2 },
    { label: 'Appear Nearby', Icon: MapPin },
  ],
};

interface VisualWorkflowStripProps {
  variant: WorkflowVariant;
  className?: string;
}

/**
 * Icon-first horizontal process strip so users understand the flow at a glance
 * without reading paragraphs of instructions.
 */
export function VisualWorkflowStrip({ variant, className = '' }: VisualWorkflowStripProps) {
  const steps = WORKFLOW_STEPS[variant];

  return (
    <ol
      aria-label="Workflow steps"
      className={`flex flex-wrap items-center gap-2 ${className}`}
    >
      {steps.map((step, idx) => {
        const Icon = step.Icon;
        return (
          <li key={step.label} className="inline-flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full border font-label text-[11px] whitespace-nowrap ${
                step.accent
                  ? 'bg-primary text-on-primary border-primary'
                  : 'bg-surface-white text-on-surface border-outline-subtle'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full inline-flex items-center justify-center text-[10px] font-bold ${
                  step.accent ? 'bg-coral-vermilion text-primary' : 'bg-surface text-slate-ink'
                }`}
              >
                {idx + 1}
              </span>
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{step.label}</span>
            </span>
            {idx < steps.length - 1 && (
              <span aria-hidden="true" className="hidden sm:inline-block w-3 h-px bg-outline-subtle" />
            )}
          </li>
        );
      })}
    </ol>
  );
}
