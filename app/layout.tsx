import type { Metadata } from 'next';
import { Instrument_Serif, Plus_Jakarta_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-display',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Spindle — Hingna MIDC Spare-Parts Rescue & Cluster Network',
  description:
    'Phase 0 industrial foundation for Hingna MIDC (Nagpur) factories, spare-part dealers, repair workshops, and Porter hyperlocal dispatch.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${instrumentSerif.variable} ${plusJakartaSans.variable}`}
    >
      <body className="bg-surface text-on-surface font-body antialiased selection:bg-coral-vermilion selection:text-primary">
        {children}
      </body>
    </html>
  );
}
