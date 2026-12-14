'use client';
import * as React from 'react';

type FormatClass = 'gsr-compliant' | 'gsr-time-only' | 'utc-labelled' | 'iso-utc' | 'other' | 'none';
interface SectorSummary {
  sector: string; label: string; regulator: string; probed: number; reachable: number;
  compliantFormatPct: number; avgDriftMs: number | null; syncedPct: number;
  formatBreakdown: Record<FormatClass, number>;
}
interface ScanReport {
  ok: boolean; generatedAtUtc: string; generatedAtIst: string;
  reference: { source: string; refMs: number; skewNote: string };
  deadline: { ist: string; utc: string };
  sectors: SectorSummary[];
  totals: { endpoints: number; reachable: number; compliantFormatPct: number; avgDriftMs: number | null };
  method: string; attribution?: string;
}
interface ProbeResult {
  url: string; host: string; reachable: boolean; httpStatus: number | null;
  dateHeader: string | null; driftMs: number | null; driftBand: string;
  formatClass: FormatClass; sampleTimestamp: string | null; rttMs: number | null; error?: string;
}
interface TestResponse { ok: boolean; probe: ProbeResult; verdict: string; reference: { source: string } }

const DEADLINE_MS = Date.UTC(2027, 1, 23) - 19800000; // 23-02-2027 00:00 IST
const panel = 'rounded-xl border border-slate-700 bg-white p-4 shadow-sm';

function useCountdown() {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, []);
  const rem = Math.max(0, DEADLINE_MS - now);
  return {
    days: Math.floor(rem / 86400000),
    hours: Math.floor((rem % 86400000) / 3600000),
    mins: Math.floor((rem % 3600000) / 60000),
    secs: Math.floor((rem % 60000) / 1000),
    enforced: rem <= 0,
  };
}

const FORMAT_LABEL: Record<FormatClass, string> = {
  'gsr-compliant': 'DD-MM-YYYY-HH:MM:SS',
  'gsr-time-only': 'HH:MM:SS',
  'utc-labelled': 'UTC/GMT-labelled',
  'iso-utc': 'ISO-8601 UTC',
  other: 'Other time string',
  none: 'No timestamp in sample',
};

function UrlTester() {
  const [url, setUrl] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState<TestResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null); setResult(null);
    try {
      const r = await fetch('/api/readiness-scan', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const j = (await r.json()) as TestResponse & { error?: string };
      if (!r.ok) setError(j.error ?? `HTTP ${r.status}`);
      else setResult(j);
    } catch { setError('network_error'); } finally { setBusy(false); }
  };
  return (
    <section className={panel} aria-labelledby="tester-h">
      <h2 id="tester-h" className="text-base font-bold text-slate-900">Test any public URL — live, on camera</h2>
      <p className="mt-1 text-sm text-slate-600">
        One passive GET (≤8 KB sample). We report the HTTP <code>Date</code> offset vs CSIR-NPL reference time and
        whether the page shows a gazetted IST format or a UTC string. Private and loopback addresses are refused.
      </p>
      <form onSubmit={run} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="url-input" className="sr-only">Public URL to test</label>
        <input id="url-input" value={url} onChange={(e) => setUrl(e.target.value)} required
          placeholder="https://example.com" inputMode="url"
          className="flex-1 rounded-md border-2 border-slate-900 px-3 py-2 text-slate-900 outline-none focus:border-blue-700" />
        <button type="submit" disabled={busy}
          className="rounded-md bg-blue-800 px-5 py-2 font-semibold text-white disabled:opacity-50 hover:bg-blue-900">
          {busy ? 'Probing…' : 'Test URL'}
        </button>
      </form>
      {error ? <p role="alert" className="mt-3 text-sm font-medium text-red-700">Error: {error}</p> : null}
      {result ? (
        <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
          <div><dt className="font-semibold text-slate-500">Host</dt><dd className="break-all text-slate-900">{result.probe.host}</dd></div>
          <div><dt className="font-semibold text-slate-500">Verdict</dt><dd className="text-slate-900">{result.verdict}</dd></div>
          <div><dt className="font-semibold text-slate-500">HTTP status</dt><dd className="text-slate-900">{result.probe.httpStatus ?? '—'}</dd></div>
          <div><dt className="font-semibold text-slate-500">Date header</dt><dd className="break-all text-slate-900">{result.probe.dateHeader ?? '—'}</dd></div>
          <div><dt className="font-semibold text-slate-500">Drift vs reference</dt>
            <dd className="text-slate-900">{result.probe.driftMs === null ? '—' : `${result.probe.driftMs} ms (${result.probe.driftBand})`}</dd></div>
          <div><dt className="font-semibold text-slate-500">Sample timestamp</dt>
            <dd className="text-slate-900">{result.probe.sampleTimestamp ?? 'none found'} · {FORMAT_LABEL[result.probe.formatClass]}</dd></div>
          <div className="sm:col-span-2"><dt className="font-semibold text-slate-500">Reference</dt><dd className="text-slate-900">{result.reference.source}</dd></div>
          {result.probe.error ? <div className="sm:col-span-2"><dt className="font-semibold text-slate-500">Error</dt><dd className="text-red-700">{result.probe.error}</dd></div> : null}
        </dl>
      ) : null}
    </section>
  );
}

function Bar({ value, label, tone }: { value: number; label: string; tone: 'emerald' | 'amber' | 'red' }) {
  const color = tone === 'emerald' ? 'bg-emerald-600' : tone === 'amber' ? 'bg-amber-500' : 'bg-red-600';
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs text-slate-600"><span>{label}</span><span className="font-semibold tabular-nums text-slate-900">{value}%</span></div>
      <div className="mt-1 h-3 overflow-hidden rounded bg-slate-200" role="img" aria-label={`${label}: ${value}%`}>
        <div className={`h-full ${color}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
      </div>
    </div>
  );
}

export default function ReadinessDashboard() {
  const cd = useCountdown();
  const [report, setReport] = React.useState<ScanReport | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const load = React.useCallback(async (fresh = false) => {
    setLoading(true);
    try {
      const r = await fetch(`/api/readiness-scan${fresh ? '?fresh=1' : ''}`, { cache: 'no-store' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      setReport((await r.json()) as ScanReport); setError(null);
    } catch (e) { setError(e instanceof Error ? e.message : 'load_failed'); } finally { setLoading(false); }
  }, []);
  React.useEffect(() => { void load(); }, [load]);

  const download = async (format: 'json' | 'csv') => {
    const r = await fetch(`/api/readiness-scan?format=${format}`, { cache: 'no-store' });
    const blob = await r.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `gsr761-readiness-index.${format}`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-800">Legal Metrology (Indian Standard Time) Rules, 2026 · G.S.R. 761(E)</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
          India G.S.R. 761(E) Readiness Index
        </h1>
        <p className="mt-3 max-w-3xl leading-7 text-slate-700">
          A passive, non-intrusive audit of how ready public Indian sector websites are for mandatory IST
          (UTC(NPLI) + 05:30:00) timestamps. Hosts are grouped <strong>by sector average only</strong> — no
          individual company is named or shamed. Built for journalists and CTOs preparing for enforcement in
          late February 2027.
        </p>
      </header>

      <section className={panel} aria-labelledby="cd-h">
        <h2 id="cd-h" className="text-base font-bold text-slate-900">Countdown to enforcement — 23-02-2027 00:00 IST</h2>
        <p className="mt-1 text-sm text-slate-600">Legal Metrology (Indian Standard Time) Rules, 2026 (G.S.R. 761(E)), notified 27 August 2026 under Section 52 of the Legal Metrology Act, 2009. “One Nation One Time.”</p>
        {cd.enforced ? <p className="mt-3 text-lg font-bold text-red-700">Enforcement is now in effect.</p> : (
          <div className="mt-3 grid grid-cols-4 gap-2 text-center">
            {([[cd.days, 'days'], [cd.hours, 'hours'], [cd.mins, 'minutes'], [cd.secs, 'seconds']] as const).map(([v, l]) => (
              <div key={l} className="rounded-lg bg-slate-950 px-2 py-3 text-white">
                <div className="text-2xl font-bold tabular-nums sm:text-3xl">{l === 'days' ? v : String(v).padStart(2, '0')}</div>
                <div className="text-[11px] uppercase tracking-widest text-slate-300">{l}</div>
              </div>
            ))}
          </div>
        )}
      </section>


      <section className={panel} aria-labelledby="sec-h">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="sec-h" className="text-base font-bold text-slate-900">Sector readiness (live scan)</h2>
            <p className="mt-1 text-sm text-slate-600">
              {loading ? 'Scanning public endpoints…' : report ? `${report.totals.reachable}/${report.totals.endpoints} endpoints reachable · scanned ${report.generatedAtIst} IST · reference: ${report.reference.source}` : 'Scan failed to load.'}
            </p>
          </div>
          <button type="button" onClick={() => void load(true)} disabled={loading}
            className="rounded-md border-2 border-slate-900 px-4 py-2 text-sm font-semibold text-slate-900 disabled:opacity-50 hover:bg-slate-100">
            Rescan now
          </button>
        </div>
        {error ? <p role="alert" className="mt-2 text-sm font-medium text-red-700">Scan error: {error}</p> : null}
        {report ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {report.sectors.map((s) => (
              <article key={s.sector} className="rounded-lg border border-slate-300 p-3">
                <h3 className="font-bold text-slate-900">{s.label}</h3>
                <p className="text-xs text-slate-500">{s.regulator} · {s.reachable}/{s.probed} reachable</p>
                <div className="mt-3 space-y-3">
                  <Bar value={s.compliantFormatPct} label="G.S.R.-format timestamps (% reachable)" tone={s.compliantFormatPct >= 50 ? 'emerald' : s.compliantFormatPct > 0 ? 'amber' : 'red'} />
                  <Bar value={s.syncedPct} label="Clock synced ≤1 s vs NPLI reference (%)" tone={s.syncedPct >= 50 ? 'emerald' : s.syncedPct > 0 ? 'amber' : 'red'} />
                </div>
                <p className="mt-3 text-sm tabular-nums text-slate-700">
                  Avg |drift|: <strong>{s.avgDriftMs === null ? '—' : `${s.avgDriftMs.toLocaleString('en-IN')} ms`}</strong>
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Samples: {Object.entries(s.formatBreakdown).filter(([, n]) => n > 0).map(([k, n]) => `${n}× ${FORMAT_LABEL[k as FormatClass]}`).join(' · ') || 'none'}
                </p>
              </article>
            ))}
          </div>
        ) : loading ? <p className="mt-3 text-sm text-slate-600">This runs a real passive probe of each public endpoint — it can take a few seconds.</p> : null}
        {report ? <p className="mt-3 text-xs leading-5 text-slate-500">{report.reference.skewNote} {report.method}</p> : null}
      </section>

      <UrlTester />

      <section className={panel} aria-labelledby="press-h">
        <h2 id="press-h" className="text-base font-bold text-slate-900">Press dataset</h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          Sector-level aggregates with timestamps, reference source and methodology — cleared for republication.
          Please cite: <strong>Xavier Moorkattil &amp; Project SOVEREIGN-CHRONOS</strong> (sovereign-chronos.vercel.app).
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => void download('json')} className="rounded-md bg-blue-800 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-900">Download Press Dataset (JSON)</button>
          <button type="button" onClick={() => void download('csv')} className="rounded-md bg-blue-800 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-900">Download Press Dataset (CSV)</button>
          <a href="/api/readiness-scan?format=csv" target="_blank" rel="noopener" className="rounded-md border-2 border-slate-900 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100">Open CSV/API in new tab</a>
        </div>
      </section>

      <section className={panel} aria-labelledby="how-h">
        <h2 id="how-h" className="text-base font-bold text-slate-900">How to read this index</h2>
        <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-6 text-slate-700">
          <li><strong>Compliant format</strong> means the public page sample contained <code>DD-MM-YYYY-HH:MM:SS</code> or a bare 24-hour <code>HH:MM:SS</code>. UTC/GMT-labelled, ISO-8601 UTC, and other strings count as not-yet-ready.</li>
          <li><strong>Drift</strong> is the HTTP <code>Date</code> header minus CSIR-NPL reference time (time.nplindia.org, RTT-corrected). HTTP dates have 1-second granularity, so ≤1 s means “synced”.</li>
          <li>Only public, passive requests are made — no logins, no form posts, one small GET/HEAD per host, with an identifying user-agent. Results are sector averages only.</li>
          <li>Under G.S.R. 761(E), IST = UTC(NPLI) + 05:30:00 must be traceable to CSIR-NPL; zones that show UTC today will need IST-stamped output by 23 February 2027.</li>
        </ul>
        <p className="mt-3 text-xs text-slate-500">
          Related: <a className="text-blue-800 underline" href="/api/bharat/ist-compliance">/api/bharat/ist-compliance</a> ·{' '}
          <a className="text-blue-800 underline" href="/api/audit/gsr-761">/api/audit/gsr-761</a> ·{' '}
          <a className="text-blue-800 underline" href="/about">/about</a>
        </p>
      </section>

      <footer className="pb-4 text-center text-xs text-slate-500">
        India G.S.R. 761(E) Readiness Index · Xavier Moorkattil &amp; Project SOVEREIGN-CHRONOS ·
        IST = UTC(NPLI) + 05:30:00 · Data: <a className="underline" href="/api/readiness-scan">/api/readiness-scan</a>
      </footer>
    </main>
  );
}
