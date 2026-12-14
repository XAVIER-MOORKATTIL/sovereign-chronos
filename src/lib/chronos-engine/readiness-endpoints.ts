/**
 * Curated public Indian sector endpoints for the G.S.R. 761(E) Readiness Index.
 * Passive, non-intrusive probes only (GET with Range / HEAD). Results are
 * published strictly as sector averages — individual hosts are never named
 * in the public index. Built-ins only, zero dependencies.
 */

export type SectorId = 'banking' | 'markets' | 'telecom' | 'ecommerce' | 'government';

export interface SectorDef {
  id: SectorId;
  label: string;
  regulator: string;
  endpoints: string[];
}

export const READINESS_SECTORS: SectorDef[] = [
  {
    id: 'banking',
    label: 'Banking & UPI',
    regulator: 'RBI · NPCI',
    endpoints: [
      'https://www.rbi.org.in/',
      'https://www.npci.org.in/',
      'https://sbi.co.in/',
      'https://www.hdfcbank.com/',
      'https://www.icicibank.com/',
      'https://www.axisbank.com/',
    ],
  },
  {
    id: 'markets',
    label: 'Stock Exchanges & Markets',
    regulator: 'SEBI · NSE · BSE · MCX',
    endpoints: [
      'https://www.nseindia.com/',
      'https://www.bseindia.com/',
      'https://www.sebi.gov.in/',
      'https://www.mcxindia.com/',
    ],
  },
  {
    id: 'telecom',
    label: 'Telecom',
    regulator: 'DoT · TRAI',
    endpoints: [
      'https://www.jio.com/',
      'https://www.airtel.in/',
      'https://www.bsnl.co.in/',
      'https://dot.gov.in/',
    ],
  },
  {
    id: 'ecommerce',
    label: 'E-commerce',
    regulator: 'DPIIT · CCPA',
    endpoints: [
      'https://www.amazon.in/',
      'https://www.flipkart.com/',
      'https://www.jiomart.com/',
      'https://www.ajio.com/',
    ],
  },
  {
    id: 'government',
    label: 'Government Portals',
    regulator: 'MeitY · NIC',
    endpoints: [
      'https://www.india.gov.in/',
      'https://www.mygov.in/',
      'https://www.incometax.gov.in/',
      'https://www.gst.gov.in/',
      'https://pib.gov.in/',
    ],
  },
];

export const ALL_ENDPOINTS: { sector: SectorId; url: string }[] =
  READINESS_SECTORS.flatMap((s) => s.endpoints.map((url) => ({ sector: s.id, url })));

/** Block obvious SSRF targets: loopback, private/link-local IP literals, metadata hosts. */
export function assertPublicHttpUrl(raw: string): URL {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error('invalid_url');
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('unsupported_protocol');
  if (u.username || u.password) throw new Error('credentials_not_allowed');
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('blocked_host');
  }
  if (/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|::1$|fe80:|f[cd])/i.test(host)) {
    throw new Error('blocked_private_address');
  }
  if (host === 'metadata.google.internal' || host === 'metadata') throw new Error('blocked_host');
  return u;
}
