'use client';

import type { ReactNode } from 'react';
import { DemoRoleSwitcher } from '@/components/auth/DemoRoleSwitcher';
import { AppFooter } from './AppFooter';
import { HeaderNav } from './HeaderNav';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="min-h-dvh flex flex-col bg-surface text-on-surface">
      <HeaderNav />

      <main className="page-enter flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6 pb-20">
        {children}
      </main>

      <DemoRoleSwitcher />

      <AppFooter />
    </div>
  );
}
