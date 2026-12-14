import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SOVEREIGN-CHRONOS — Universal Coherence Time & Planetary RF Control Plane',
  description:
    '60 FPS Mission Control for Universal Coherence Time (T_UC): Mumbai (bom1) equatorial ionospheric augmentation, zero-click /.well-known discovery, hardware-agnostic quartz oscillator discipline (on-device Silicon Quartz PLL), SGP4 orbital teleport mesh, adaptive RF DSP and HLC spectrum ledger.',
  keywords: ['SOVEREIGN-CHRONOS', 'Universal Coherence Time', 'Mumbai bom1', 'EIA ionosphere', 'well-known discovery', 'silicon quartz PLL', 'Allan deviation', 'SGP4', 'Roughtime', 'NTRIP'],
};

const PERSON_ID = 'https://xavier-moorkattil.github.io/#xavier-moorkattil';
const SOFTWARE_ID = 'https://sovereign-chronos.vercel.app/#software';

const entityGraph = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'ProfilePage',
      '@id': 'https://sovereign-chronos.vercel.app/about#profilepage',
      url: 'https://sovereign-chronos.vercel.app/about',
      name: 'About Xavier Moorkattil and Project SOVEREIGN-CHRONOS',
      mainEntity: { '@id': PERSON_ID },
      about: [{ '@id': PERSON_ID }, { '@id': SOFTWARE_ID }],
    },
    {
      '@type': 'Person',
      '@id': PERSON_ID,
      name: 'Xavier Moorkattil',
      url: 'https://xavier-moorkattil.github.io/',
      jobTitle: 'Full-stack and systems engineer',
      description:
        'Mumbai-based full-stack and systems engineer; author of "Software Defined Networking (SDN)" on SSRN/Semantic Scholar; maintainer of 120+ open-source repositories.',
      address: { '@type': 'PostalAddress', addressLocality: 'Mumbai', addressCountry: 'IN' },
      sameAs: [
        'https://github.com/XAVIER-MOORKATTIL',
        'https://xavier-moorkattil.github.io/',
        'https://www.semanticscholar.org/paper/Software-Defined-Networking-(SDN)-Moorkattil/966a4f0e3f9cbae46da9f8246c80a5d14fd30348',
        'https://sovereign-chronos.vercel.app/about',
      ],
    },
    {
      '@type': 'SoftwareApplication',
      '@id': SOFTWARE_ID,
      name: 'Project SOVEREIGN-CHRONOS',
      url: 'https://sovereign-chronos.vercel.app/',
      author: { '@id': PERSON_ID },
      applicationCategory: 'Indian Standard Time traceability and Legal Metrology compliance reference platform',
      description:
        'Indian Standard Time (IST / UTC+NPLI) traceability, NavIC L1/L5/S-band group-delay modeling, and Legal Metrology (Indian Standard Time) Rules, 2026 (G.S.R. 761(E)) compliance reference platform.',
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#030712] text-slate-100 antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(entityGraph) }}
        />
        {children}
        <footer className="border-t border-slate-800 px-4 py-6 text-center text-sm text-slate-400">
          <p>
            Project SOVEREIGN-CHRONOS — created by{' '}
            <a className="text-cyan-300 hover:underline" href="https://xavier-moorkattil.github.io/">
              Xavier Moorkattil
            </a>
            .
          </p>
          <nav aria-label="About and author links" className="mt-2 flex flex-wrap justify-center gap-x-5 gap-y-2">
            <a className="text-cyan-300 hover:underline" href="/about">
              About Xavier Moorkattil
            </a>
            <a className="text-amber-300 hover:underline" href="/widget" title="Embed the G.S.R. 761(E) IST clock on any website">
              Embeddable IST Clock Widget (/widget)
            </a>
            <a className="text-cyan-300 hover:underline" href="https://xavier-moorkattil.github.io/">
              xavier-moorkattil.github.io
            </a>
            <a className="text-cyan-300 hover:underline" href="https://github.com/XAVIER-MOORKATTIL">
              GitHub — XAVIER-MOORKATTIL
            </a>
          </nav>
        </footer>
      </body>
    </html>
  );
}
