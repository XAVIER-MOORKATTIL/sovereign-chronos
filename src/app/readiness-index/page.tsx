import type { Metadata } from 'next';
import ReadinessDashboard from '@/components/ReadinessDashboard';

export const metadata: Metadata = {
  title: 'India G.S.R. 761(E) Readiness Index — IST Clock Audit | SOVEREIGN-CHRONOS',
  description:
    'Live readiness index for Legal Metrology (Indian Standard Time) Rules, 2026 (G.S.R. 761(E)): passive sector-by-sector audit of HTTP Date drift vs CSIR-NPL UTC(NPLI) and gazetted IST formats HH:MM:SS / DD-MM-YYYY-HH:MM:SS, countdown to 23 February 2027 enforcement, and a press dataset by Xavier Moorkattil & Project SOVEREIGN-CHRONOS.',
  alternates: { canonical: 'https://sovereign-chronos.vercel.app/readiness-index' },
  openGraph: {
    title: 'India G.S.R. 761(E) Readiness Index',
    description: 'Sector-by-sector IST readiness for Indian banking, markets, telecom, e-commerce and government portals ahead of 23 Feb 2027 enforcement.',
    url: 'https://sovereign-chronos.vercel.app/readiness-index',
    type: 'website',
  },
};

const graph = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebPage',
      '@id': 'https://sovereign-chronos.vercel.app/readiness-index#webpage',
      url: 'https://sovereign-chronos.vercel.app/readiness-index',
      name: 'India G.S.R. 761(E) Readiness Index',
      description: metadata.description,
      isPartOf: { '@id': 'https://sovereign-chronos.vercel.app/#software' },
      about: ['Legal Metrology (Indian Standard Time) Rules, 2026', 'G.S.R. 761(E)', 'IST = UTC(NPLI) + 05:30:00'],
      citation: 'Xavier Moorkattil & Project SOVEREIGN-CHRONOS',
    },
    {
      '@type': 'Dataset',
      '@id': 'https://sovereign-chronos.vercel.app/readiness-index#dataset',
      name: 'G.S.R. 761(E) Readiness Index press dataset',
      creator: { '@type': 'Person', name: 'Xavier Moorkattil' },
      isPartOf: { '@type': 'SoftwareApplication', name: 'Project SOVEREIGN-CHRONOS' },
      variableMeasured: ['compliant IST format percentage by sector', 'average HTTP Date drift in ms vs UTC(NPLI)'],
    },
  ],
};

export default function ReadinessIndexPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }} />
      <ReadinessDashboard />
    </div>
  );
}