import { NextResponse } from 'next/server';
import { probeEndpoint, probeNpliReference, runReadinessScan, type ScanReport } from '@/lib/chronos-engine/readiness-scanner';
import { assertPublicHttpUrl } from '@/lib/chronos-engine/readiness-endpoints';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' };
const CACHE_TTL_MS = 60_000;
let cache: { at: number; report: ScanReport } | null = null;
let inflight: Promise<ScanReport> | null = null;

async function getScan(fresh = false): Promise<ScanReport> {
  if (!fresh && cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.report;
  if (!fresh && inflight) return inflight;
  inflight = runReadinessScan().then((r) => { cache = { at: Date.now(), report: r }; return r; })
    .finally(() => { inflight = null; });
  return inflight;
}

function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(r: ScanReport): string {
  const head = ['sector,label,regulator,probed,reachable,compliant_format_pct,avg_drift_ms,synced_pct'];
  const rows = r.sectors.map((s) => [
    s.sector, s.label, s.regulator, s.probed, s.reachable, s.compliantFormatPct, s.avgDriftMs ?? '', s.syncedPct,
  ].map(csvEscape).join(','));
  const meta = [`# G.S.R. 761(E) Readiness Index — Xavier Moorkattil & Project SOVEREIGN-CHRONOS`,
    `# generated_at_utc,${r.generatedAtUtc}`, `# generated_at_ist,${r.generatedAtIst}`, `# reference,${r.reference.source}`];
  return [...meta, ...head, ...rows].join('\n');
}

export async function GET(req: Request) {
  const u = new URL(req.url);
  const format = u.searchParams.get('format');
  const fresh = u.searchParams.get('fresh') === '1';
  const report = await getScan(fresh);
  const body = { ...report, attribution: 'Xavier Moorkattil & Project SOVEREIGN-CHRONOS' };
  if (format === 'csv') {
    return new Response(toCsv(report), {
      headers: { ...HEADERS, 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="gsr761-readiness-index.csv"' },
    });
  }
  return NextResponse.json(body, { headers: HEADERS });
}

export async function POST(req: Request) {
  let payload: { url?: string };
  try { payload = await req.json(); } catch { return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400, headers: HEADERS }); }
  const raw = (payload.url ?? '').trim();
  if (!raw) return NextResponse.json({ ok: false, error: 'url_required' }, { status: 400, headers: HEADERS });
  let target: URL;
  try { target = assertPublicHttpUrl(raw); } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : 'invalid_url' }, { status: 400, headers: HEADERS });
  }
  const npli = await probeNpliReference();
  const refMs = npli ? npli.refMs : Date.now();
  const probe = await probeEndpoint(target.toString(), 'custom', { refMs, localMs: Date.now() });
  return NextResponse.json({
    ok: probe.reachable,
    probe,
    reference: { source: npli ? npli.source : 'server clock fallback (CSIR-NPL HTTP unreachable)', refMs },
    verdict: !probe.reachable ? 'unreachable'
      : probe.formatClass === 'gsr-compliant' || probe.formatClass === 'gsr-time-only' ? 'gsr-format-observed'
      : probe.formatClass === 'utc-labelled' || probe.formatClass === 'iso-utc' ? 'non-compliant-utc-observed'
      : 'no-public-timestamp-in-sample',
    attribution: 'Xavier Moorkattil & Project SOVEREIGN-CHRONOS',
  }, { headers: HEADERS });
}