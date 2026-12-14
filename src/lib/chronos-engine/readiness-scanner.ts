/**
 * Passive G.S.R. 761(E) scanner. GET (Range 0-1023, ≤8 KB) or HEAD per host.
 * Date-header offset vs CSIR-NPL reference (time.nplindia.org → .in → server clock,
 * always disclosed). Classifies public timestamps vs gazetted formats
 * HH:MM:SS / DD-MM-YYYY-HH:MM:SS. Built-ins only.
 */
import { ALL_ENDPOINTS, READINESS_SECTORS, assertPublicHttpUrl, type SectorId } from './readiness-endpoints';

export type FormatClass = 'gsr-compliant' | 'gsr-time-only' | 'utc-labelled' | 'iso-utc' | 'other' | 'none';
export type DriftBand = 'synced' | 'minor-drift' | 'major-drift' | 'unreachable';

export interface ProbeResult {
  url: string; host: string; sector: SectorId | 'custom';
  reachable: boolean; httpStatus: number | null; dateHeader: string | null;
  serverTimeMs: number | null; driftMs: number | null; driftBand: DriftBand;
  formatClass: FormatClass; sampleTimestamp: string | null; rttMs: number | null;
  error?: string;
}

const UA = 'SOVEREIGN-CHRONOS-ReadinessScanner/1.0 (+https://sovereign-chronos.vercel.app/readiness-index)';
const TIMEOUT_MS = 6000;

async function fetchPassive(url: string, timeoutMs = TIMEOUT_MS, headOnly = false): Promise<Response> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: headOnly ? 'HEAD' : 'GET',
      headers: { 'User-Agent': UA, Accept: 'text/html,*/*;q=0.1', ...(headOnly ? {} : { Range: 'bytes=0-1023' }) },
      redirect: 'follow', signal: ctl.signal, cache: 'no-store',
    });
    if (!headOnly && (res.status === 405 || res.status === 501)) {
      return fetch(url, { method: 'HEAD', headers: { 'User-Agent': UA }, redirect: 'follow', signal: ctl.signal, cache: 'no-store' });
    }
    return res;
  } finally { clearTimeout(t); }
}

/** Probe CSIR-NPL HTTP time endpoints; returns { refMs, source } or null. */
export async function probeNpliReference(): Promise<{ refMs: number; source: string } | null> {
  // Probe both candidates in parallel with a short timeout — sequential probing
  // against an unreachable host costs ~10 s of scan latency.
  const attempt = async (host: string) => {
    const t0 = Date.now();
    const res = await fetchPassive(`https://${host}/`, 2500, true);
    const t1 = Date.now();
    const d = res.headers.get('date');
    const parsed = d ? Date.parse(d) : NaN;
    if (!Number.isFinite(parsed)) throw new Error('no_date');
    return { refMs: parsed + Math.round((t1 - t0) / 2), source: `https://${host}/ (HTTP Date, RTT-corrected)` };
  };
  const results = await Promise.allSettled([attempt('time.nplindia.org'), attempt('time.nplindia.in')]);
  for (const r of results) if (r.status === 'fulfilled') return r.value;
  return null;
}

const RE_GSR_DT = /\b\d{2}-\d{2}-\d{4}-\d{2}:\d{2}:\d{2}\b/;
const RE_UTC_LABEL = /\b\d{1,2}:\d{2}(:\d{2})?\s*(?:UTC|GMT)\b/i;
const RE_ISO_UTC = /\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]00:00)\b/;
const RE_GSR_TIME = /(?<!-)\b([01]\d|2[0-3]):([0-5]\d):([0-5]\d)\b(?!\s*(?:AM|PM))/i;
const RE_ANY_TIME = /\b\d{1,2}:\d{2}(:\d{2})?\b/;

export function classifyBodyText(text: string): { formatClass: FormatClass; sample: string | null } {
  const head = text.slice(0, 8192);
  const a = head.match(RE_GSR_DT); if (a) return { formatClass: 'gsr-compliant', sample: a[0] };
  const b = head.match(RE_UTC_LABEL); if (b) return { formatClass: 'utc-labelled', sample: b[0] };
  const c = head.match(RE_ISO_UTC); if (c) return { formatClass: 'iso-utc', sample: c[0] };
  const d = head.match(RE_GSR_TIME); if (d) return { formatClass: 'gsr-time-only', sample: d[0] };
  const e = head.match(RE_ANY_TIME); if (e) return { formatClass: 'other', sample: e[0] };
  return { formatClass: 'none', sample: null };
}

function bandFor(driftMs: number | null): DriftBand {
  if (driftMs === null) return 'unreachable';
  const a = Math.abs(driftMs);
  return a <= 1000 ? 'synced' : a <= 10000 ? 'minor-drift' : 'major-drift';
}

/** Passive single-endpoint probe. Never throws. */
/** Reference anchor: refMs is the reference-clock reading at local time localMs. */
export interface RefAnchor { refMs: number; localMs: number }

export async function probeEndpoint(url: string, sector: SectorId | 'custom', anchor: RefAnchor): Promise<ProbeResult> {
  let host = '';
  try { host = new URL(url).hostname; } catch { /* ignore */ }
  const base: ProbeResult = {
    url, host, sector, reachable: false, httpStatus: null, dateHeader: null,
    serverTimeMs: null, driftMs: null, driftBand: 'unreachable',
    formatClass: 'none', sampleTimestamp: null, rttMs: null,
  };
  try { assertPublicHttpUrl(url); } catch (e) {
    return { ...base, error: e instanceof Error ? e.message : 'blocked' };
  }
  const t0 = Date.now();
  try {
    const res = await fetchPassive(url);
    const t1 = Date.now();
    // Wall-clock at response receipt — the honest "now" anchor for drift.
    // (refMs is the NPLI estimate taken at scan start + RTT/2 correction.)
    const dateHeader = res.headers.get('date');
    const serverTimeMs = dateHeader ? Date.parse(dateHeader) : NaN;
    // Drift vs reference at the same instant: advance the anchor by the local
    // elapsed time since it was sampled. (Server clock and NPLI advance together.)
    const refAtProbe = anchor.refMs + (t1 - anchor.localMs);
    const driftMs = Number.isFinite(serverTimeMs) ? Math.round(serverTimeMs - refAtProbe) : null;
    let formatClass: FormatClass = 'none';
    let sampleTimestamp: string | null = null;
    if (res.body) {
      try {
        const text = await res.text();
        const c = classifyBodyText(text);
        formatClass = c.formatClass; sampleTimestamp = c.sample;
      } catch { /* body optional */ }
    }
    return {
      ...base, reachable: true, httpStatus: res.status, dateHeader,
      serverTimeMs: Number.isFinite(serverTimeMs) ? serverTimeMs : null,
      driftMs, driftBand: bandFor(driftMs), formatClass, sampleTimestamp, rttMs: t1 - t0,
    };
  } catch (e) {
    return { ...base, error: e instanceof Error ? e.message.slice(0, 120) : 'probe_failed' };
  }
}

export interface SectorSummary {
  sector: SectorId; label: string; regulator: string;
  probed: number; reachable: number; compliantFormatPct: number;
  avgDriftMs: number | null; syncedPct: number;
  formatBreakdown: Record<FormatClass, number>;
}

export interface ScanReport {
  ok: boolean; generatedAtUtc: string; generatedAtIst: string;
  reference: { source: string; refMs: number; skewNote: string };
  deadline: { ist: string; utc: string };
  sectors: SectorSummary[];
  totals: { endpoints: number; reachable: number; compliantFormatPct: number; avgDriftMs: number | null };
  probes: ProbeResult[];
  method: string;
}

function aggregate(probes: ProbeResult[]): SectorSummary[] {
  return READINESS_SECTORS.map((s) => {
    const ps = probes.filter((p) => p.sector === s.id);
    const reach = ps.filter((p) => p.reachable);
    const compliant = reach.filter((p) => p.formatClass === 'gsr-compliant' || p.formatClass === 'gsr-time-only').length;
    const drifts = reach.map((p) => p.driftMs).filter((d): d is number => d !== null).map(Math.abs);
    const breakdown: Record<FormatClass, number> = {
      'gsr-compliant': 0, 'gsr-time-only': 0, 'utc-labelled': 0, 'iso-utc': 0, other: 0, none: 0,
    };
    for (const p of reach) breakdown[p.formatClass] += 1;
    return {
      sector: s.id, label: s.label, regulator: s.regulator,
      probed: ps.length, reachable: reach.length,
      compliantFormatPct: reach.length ? Math.round((compliant / reach.length) * 100) : 0,
      avgDriftMs: drifts.length ? Math.round(drifts.reduce((a, b) => a + b, 0) / drifts.length) : null,
      syncedPct: reach.length ? Math.round((reach.filter((p) => p.driftBand === 'synced').length / reach.length) * 100) : 0,
      formatBreakdown: breakdown,
    };
  });
}

/** Full sector scan. Probes in parallel, each bounded by TIMEOUT_MS. */
export async function runReadinessScan(): Promise<ScanReport> {
  const scanStart = Date.now();
  const npli = await probeNpliReference();
  const elapsed = Date.now() - scanStart;
  const anchor: RefAnchor = npli
    ? { refMs: npli.refMs, localMs: scanStart + elapsed }
    : { refMs: scanStart + elapsed, localMs: scanStart + elapsed };
  const probes = await Promise.all(ALL_ENDPOINTS.map((e) => probeEndpoint(e.url, e.sector, anchor)));
  const sectors = aggregate(probes);
  const reach = probes.filter((p) => p.reachable);
  const compliant = reach.filter((p) => p.formatClass === 'gsr-compliant' || p.formatClass === 'gsr-time-only').length;
  const drifts = reach.map((p) => p.driftMs).filter((d): d is number => d !== null).map(Math.abs);
  const ist = new Date(scanStart + 19800000);
  const p2 = (n: number) => String(n).padStart(2, '0');
  return {
    ok: true,
    generatedAtUtc: new Date(scanStart).toISOString(),
    generatedAtIst: `${p2(ist.getUTCDate())}-${p2(ist.getUTCMonth() + 1)}-${ist.getUTCFullYear()}-${p2(ist.getUTCHours())}:${p2(ist.getUTCMinutes())}:${p2(ist.getUTCSeconds())}`,
    reference: {
      source: npli ? npli.source : 'server clock (CSIR-NPL HTTP endpoints unreachable from this host — disclosed fallback)',
      refMs: anchor.refMs,
      skewNote: 'Drift = remote HTTP Date − reference, ms. HTTP Date has 1 s granularity (RFC 9110); sub-second drift is not measurable from headers.',
    },
    deadline: { ist: '23-02-2027-00:00:00', utc: '2027-02-22T18:30:00.000Z' },
    sectors,
    totals: {
      endpoints: probes.length,
      reachable: reach.length,
      compliantFormatPct: reach.length ? Math.round((compliant / reach.length) * 100) : 0,
      avgDriftMs: drifts.length ? Math.round(drifts.reduce((a, b) => a + b, 0) / drifts.length) : null,
    },
    probes,
    method: 'Passive GET (Range: bytes=0-1023) / HEAD, ≤8 KB read, 6 s timeout, polite UA. Public index aggregates by sector only.',
  };
}

