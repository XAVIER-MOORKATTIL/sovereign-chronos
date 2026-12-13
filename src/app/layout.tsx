import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SOVEREIGN-CHRONOS — Universal Coherence Time & Planetary RF Control Plane',
  description:
    '60 FPS Mission Control for Universal Coherence Time (T_UC): Mumbai (bom1) equatorial ionospheric augmentation, zero-click /.well-known discovery, hardware-agnostic quartz oscillator discipline (on-device Silicon Quartz PLL), SGP4 orbital teleport mesh, adaptive RF DSP and HLC spectrum ledger.',
  keywords: ['SOVEREIGN-CHRONOS', 'Universal Coherence Time', 'Mumbai bom1', 'EIA ionosphere', 'well-known discovery', 'silicon quartz PLL', 'Allan deviation', 'SGP4', 'Roughtime', 'NTRIP'],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#030712] text-slate-100 antialiased">{children}</body>
    </html>
  );
}
