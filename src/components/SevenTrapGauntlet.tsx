'use client';
import * as React from 'react';
import { fmt, fmtInt, panelCls, labelCls, type GauntletResult, type TrapResult } from './chronos-types';

const KEY_METRICS: Record<number, { label: string; get: (c: Record<string, unknown>) => string }> = {
  1: { label: 'Receipt', get: (c) => String(c.receiptSha256 ?? '').slice(0, 12) + '… · persisted=' + String(c.persisted) },
  2: { label: 'EIA @12GHz', get: (c) => fmt(Number((c.eiaDelayNs as Record<string, number>)?.['12'] ?? NaN), 2) + ' ns · err=' + fmt(Number(c.maxRelativeError), 2) },
  3: { label: 'VLF TX', get: (c) => ((c.transmitters as string[]) ?? []).join(', ') + ' · JJY=' + String(c.hasJJY40kHz) },
  4: { label: 'PLL Gain', get: (c) => fmt(Number(c.minPllGain), 1) + '× min · Cesium=' + fmt(Number(c.cesiumVsOcxoGain), 0) + '×' },
  5: { label: 'ACPR Supp.', get: (c) => fmt(Number(c.dpdAcprSuppressionDb), 2) + ' dB · wake −' + fmt(Number(c.txBurstReductionPct), 1) + '%' },
  6: { label: 'Switching', get: (c) => fmt(Number(c.switchingMs), 2) + ' ms · ' + String(c.modulationAfter) + ' · ' + String(c.clockMode) },
  7: { label: 'HLC Burst', get: (c) => fmtInt(Number(c.allocated)) + '/' + fmtInt(Number(c.attempted)) + ' · collisions=' + fmtInt(Number(c.collisions)) },
};

function TrapRow({ t, latencyMs }: { t: TrapResult; latencyMs?: number }) {
  const m = KEY_METRICS[t.trap];
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-700/60 bg-slate-950/50 px-3 py-2">
      <span className="tabular-nums text-xs text-slate-400 w-14">TRAP {t.trap}</span>
      <span className="text-sm text-slate-100 flex-1 min-w-[180px]">{t.name}</span>
      <span className="text-xs tabular-nums text-cyan-200">{latencyMs !== undefined ? fmt(latencyMs, 1) + ' ms' : '—'}</span>
      <span className="text-[11px] tabular-nums text-slate-400 hidden lg:inline max-w-[320px] truncate">{m ? m.get(t.checks) : ''}</span>
      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${t.passed ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40' : 'bg-rose-500/20 text-rose-300 border border-rose-400/40'}`}>
        {t.passed ? 'PASS' : 'FAIL'}
      </span>
      {t.error ? <span className="text-[11px] text-rose-300 w-full truncate">{t.error}</span> : null}
    </li>
  );
}
export default function SevenTrapGauntlet() {
  const [result, setResult] = React.useState<GauntletResult | null>(null);
  const [running, setRunning] = React.useState(false);
  const [clientMs, setClientMs] = React.useState<number | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const run = React.useCallback(async () => {
    setRunning(true); setError(null);
    const t0 = performance.now();
    try {
      const res = await fetch('/api/verify/gauntlet', { method: 'POST', cache: 'no-store' });
      const data = (await res.json()) as GauntletResult;
      setClientMs(performance.now() - t0);
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'gauntlet_failed');
    } finally { setRunning(false); }
  }, []);

  const verdict = result
    ? result.allPassed
      ? { text: 'SOVEREIGN-CHRONOS DEPLOYMENT VERDICT: DEPLOY — ALL 7 TRAPS PASS', cls: 'border-emerald-400/60 bg-emerald-500/10 text-emerald-200' }
      : { text: `SOVEREIGN-CHRONOS DEPLOYMENT VERDICT: ${result.status.toUpperCase()} — ${result.passedCount}/7 PASS`, cls: 'border-rose-400/60 bg-rose-500/10 text-rose-200' }
    : null;

  // Per-trap latency: server returns one total durationMs; distribute evenly as an estimate labelled as such.
  const perTrapMs = result && result.traps.length ? result.durationMs / result.traps.length : undefined;

  return (
    <section className={panelCls}>
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div>
          <h2 className="text-base font-semibold text-white">7-Trap Verification Gauntlet</h2>
          <p className="text-xs text-slate-400">POST /api/verify/gauntlet · live engines + MongoDB Atlas</p>
        </div>
        <button onClick={() => void run()} disabled={running}
          className="rounded-lg bg-cyan-500/80 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-semibold text-sm px-4 py-2">
          {running ? 'Running…' : '▶ Run Gauntlet'}
        </button>
      </div>
      {error ? <p className="mt-3 text-sm text-rose-300">{error}</p> : null}
      {result ? (
        <p className="mt-2 text-[11px] tabular-nums text-slate-400">
          Total {fmt(result.durationMs, 1)} ms server · {clientMs !== null ? fmt(clientMs, 1) : '—'} ms client round-trip ·
          generated {result.generatedAtUtc} · region {result.region}
        </p>
      ) : null}
      {verdict ? (
        <div className={`mt-3 rounded-lg border px-3 py-2 text-sm font-bold tracking-wide ${verdict.cls}`}>{verdict.text}</div>
      ) : null}
      <ul className="mt-3 space-y-2">
        {(result?.traps ?? Array.from({ length: 7 }, (_, i) => ({
          trap: i + 1,
          name: ['Unshared-URL Autonomous Discovery & Cron Beacon', 'Mumbai (bom1) EIA Scintillation & Relativistic Sagnac Physics', 'Multi-Continent VLF Receiver & Johnson-Nyquist Noise Audit', 'Silicon Quartz PLL Stability & Allan Deviation Gain', 'Trans-Continental RF Duty-Cycle & Shannon-Hartley Bound', 'Sub-5 ms X9 Solar-Flare Holdover & Polar-to-Mumbai Handover', 'Planetary 1,000-Commit Causal HLC Spectrum Burst'][i],
          passed: false, checks: {},
        }))).map((t) => <TrapRow key={t.trap} t={t} latencyMs={result ? perTrapMs : undefined} />)}
      </ul>
      <p className={labelCls + ' mt-3 normal-case tracking-normal'}>Per-trap latency is the server total divided across executed traps (route returns a single durationMs).</p>
    </section>
  );
}

