'use client';
import * as React from 'react';
import { fmt, fmtInt, panelCls, labelCls, type SpectrumResult, type StormResult } from './chronos-types';

const SCENARIOS = [
  { id: 'X9_SOLAR_FLARE', label: '☀ X9 SOLAR FLARE', cls: 'border-amber-400/50 text-amber-200 hover:bg-amber-500/15' },
  { id: 'KA_BAND_RAIN_FADE', label: '🌧 KA-BAND RAIN FADE', cls: 'border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/15' },
  { id: 'CO_CHANNEL_JAMMER', label: '📡 CO-CHANNEL JAMMER', cls: 'border-rose-400/50 text-rose-200 hover:bg-rose-500/15' },
] as const;

function sigma(coeff: number, tau: number) { return coeff / Math.sqrt(Math.max(tau, 1e-3)); }

function AllanCanvas({ siliconSigma }: { siliconSigma: number }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const sigRef = React.useRef(siliconSigma);
  sigRef.current = siliconSigma;
  React.useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    let raf = 0;
    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#020617'; ctx.fillRect(0, 0, w, h);
      const padL = 58, padR = 12, padT = 14, padB = 30;
      const iw = w - padL - padR, ih = h - padT - padB;
      const xOf = (tau: number) => padL + (iw * (Math.log10(tau) - -1)) / 5; // tau 0.1..1e4
      const yOf = (s: number) => padT + ih * (1 - (Math.log10(Math.max(s, 1e-16)) - -16) / 10); // 1e-6..1e-16
      ctx.strokeStyle = 'rgba(34,211,238,0.15)'; ctx.fillStyle = '#94a3b8'; ctx.font = '10px ui-monospace, monospace';
      for (let e = -6; e >= -16; e--) {
        const y = yOf(Math.pow(10, e));
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + iw, y); ctx.stroke();
        ctx.fillText(`1e${e}`, 8, y + 3);
      }
      for (let e = -1; e <= 4; e++) {
        const x = xOf(Math.pow(10, e));
        ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ih); ctx.stroke();
        ctx.fillText(`τ=1e${e}s`, x - 18, h - 8);
      }
      const series: { label: string; coeff: number; color: string; silicon?: boolean }[] = [
        { label: 'Cesium', coeff: 1e-12, color: '#34d399' },
        { label: 'Rubidium', coeff: 3e-11, color: '#fbbf24' },
        { label: 'OCXO', coeff: 1e-9, color: '#f87171' },
        { label: 'Silicon PLL (you)', coeff: 0, color: '#22d3ee', silicon: true },
      ];
      const taus = Array.from({ length: 60 }, (_, i) => Math.pow(10, -1 + (5 * i) / 59));
      let ly = padT + 8;
      for (const s of series) {
        ctx.strokeStyle = s.color; ctx.lineWidth = s.silicon ? 2.5 : 1.8;
        ctx.beginPath();
        taus.forEach((tau, i) => {
          const v = s.silicon ? Math.max(sigRef.current || 1e-10, 1e-16) * Math.pow(tau, -0.25) : sigma(s.coeff, tau);
          const x = xOf(tau), y = yOf(Math.min(v, 1e-5));
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.fillStyle = s.color;
        ctx.fillRect(padL + 8, ly - 3, 12, 3);
        ctx.fillText(s.label, padL + 24, ly);
        ly += 13;
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="w-full h-[260px] rounded-lg border border-slate-700/60" aria-label="Allan deviation log plot" />;
}
export default function ChaosAndHlcPanel({ siliconSigma, onStorm }: {
  siliconSigma: number; onStorm?: (s: StormResult) => void;
}) {
  const [storm, setStorm] = React.useState<StormResult | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [spectrum, setSpectrum] = React.useState<SpectrumResult | null>(null);
  const [specBusy, setSpecBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const fire = React.useCallback(async (scenario: string) => {
    setBusy(scenario); setError(null);
    try {
      const res = await fetch('/api/orchestrator/storm-handover', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenario }), cache: 'no-store',
      });
      const data = (await res.json()) as StormResult;
      setStorm(data); onStorm?.(data);
    } catch (e) { setError(e instanceof Error ? e.message : 'storm_failed'); }
    finally { setBusy(null); }
  }, [onStorm]);

  const burst = React.useCallback(async () => {
    setSpecBusy(true); setError(null);
    try {
      const res = await fetch('/api/spectrum/allocate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ count: 50 }), cache: 'no-store',
      });
      setSpectrum((await res.json()) as SpectrumResult);
    } catch (e) { setError(e instanceof Error ? e.message : 'allocate_failed'); }
    finally { setSpecBusy(false); }
  }, []);

  return (
    <section className={panelCls}>
      <h2 className="text-base font-semibold text-white">Space-Weather Chaos Simulator &amp; HLC Spectrum Ledger</h2>
      <p className="text-xs text-slate-400">POST /api/orchestrator/storm-handover · sub-5 ms polar→Mumbai reroute · Rubidium holdover on X9</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {SCENARIOS.map((s) => (
          <button key={s.id} onClick={() => void fire(s.id)} disabled={busy !== null}
            className={`rounded-lg border bg-slate-950/60 px-3 py-2 text-xs font-semibold disabled:opacity-40 ${s.cls}`}>
            {busy === s.id ? 'FIRING…' : s.label}
          </button>
        ))}
      </div>
      {error ? <p className="mt-2 text-sm text-rose-300">{error}</p> : null}
      {storm ? (
        <div className="mt-3 rounded-lg border border-cyan-500/30 bg-slate-950/60 px-3 py-2 text-xs tabular-nums text-slate-200">
          <span className="text-amber-200 font-semibold">{storm.scenario}</span> · switch {fmt(storm.switchingMs, 2)} ms ·
          dropped {storm.droppedFrames} · {fmtInt(0) + ''}{storm.fromStation.name} ({storm.fromRegion}) → {storm.toStation.name} ({storm.toRegion}) ·
          {storm.modulationBefore} → <span className="text-cyan-200">{storm.modulationAfter}</span> · {storm.clockMode}
          {storm.holdoverEngaged ? ` · drift ${fmt(storm.holdoverDriftPsPerHour, 0)} ps/h` : ''} · persisted={String(storm.persisted)}
          <span className="block mt-1 text-slate-400 tracking-normal">{storm.reason}</span>
          <span className="block text-slate-500">TAI {storm.tai} · GPS wk {fmtInt(storm.gpsWeek)} TOW {fmt(storm.gpsTOW, 1)}s</span>
        </div>
      ) : <p className="mt-2 text-[11px] text-slate-500">No storm fired yet — Cesium Primary discipline.</p>}
      <div className="mt-4 grid lg:grid-cols-5 gap-3">
        <div className="lg:col-span-3">
          <p className={labelCls}>Allan Deviation σy(τ) · log scale 1e-6 … 1e-16</p>
          <AllanCanvas siliconSigma={siliconSigma} />
        </div>
        <div className="lg:col-span-2">
          <p className={labelCls}>Hybrid Logical Clock Ledger</p>
          <button onClick={() => void burst()} disabled={specBusy}
            className="mt-2 rounded-lg bg-cyan-500/80 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-semibold text-xs px-3 py-2">
            {specBusy ? 'Allocating…' : 'Burst 50 Concurrent Base-Station Leases'}
          </button>
          {spectrum ? (
            <div className="mt-2 rounded-lg border border-slate-700/60 bg-slate-950/60 px-3 py-2 text-xs tabular-nums text-slate-200 space-y-1">
              <p>Attempted {fmtInt(spectrum.attempted)} · allocated {fmtInt(spectrum.allocated)} · collisions{' '}
                <span className={spectrum.collisions === 0 ? 'text-emerald-300 font-semibold' : 'text-rose-300'}>{fmtInt(spectrum.collisions)}</span></p>
              <p>Persistence: {spectrum.persistence} · reserved {fmtInt(spectrum.reservedBlockCount)} · ledger {fmtInt(spectrum.inMemoryLedgerSize)}</p>
              <p className="text-slate-400 break-all">First HLC {spectrum.firstHlc ?? '—'}</p>
              <p className="text-slate-400 break-all">Last HLC {spectrum.lastHlc ?? '—'}</p>
              <ul className="max-h-28 overflow-y-auto text-[10px] text-slate-500">
                {spectrum.leases.slice(0, 12).map((l) => (
                  <li key={l.resourceBlockId}>{l.resourceBlockId} · {l.stationName} · {l.bandGhz} GHz · {l.hlcTimestamp}</li>
                ))}
              </ul>
            </div>
          ) : <p className="mt-2 text-[11px] text-slate-500">POST /api/spectrum/allocate {"{ count: 50 }"}</p>}
        </div>
      </div>
    </section>
  );
}

