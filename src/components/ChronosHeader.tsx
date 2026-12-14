'use client';
import * as React from 'react';
import { fmt, fmtInt, panelCls, labelCls, type BeaconResult, type PlanetaryMesh } from './chronos-types';

function Dial({ hz, accent }: { hz: 50 | 60; accent: string }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    let raf = 0;
    const draw = () => {
      const w = cv.width, h = cv.height, cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2 - 6;
      const phase = (2 * Math.PI * hz * (Date.now() / 1000)) % (2 * Math.PI);
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(148,163,184,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (r - 5), cy + Math.sin(a) * (r - 5));
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke();
      }
      ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(phase) * (r - 4), cy + Math.sin(phase) * (r - 4)); ctx.stroke();
      ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [hz, accent]);
  return (
    <div className="flex flex-col items-center gap-1">
      <canvas ref={ref} width={84} height={84} className="rounded-full bg-slate-950/60" aria-label={`${hz} Hz synchrophasor dial`} />
      <span className="text-[11px] tabular-nums text-slate-300">{hz} Hz {hz === 50 ? 'IN/EU' : 'NA'} PMU</span>
    </div>
  );
}
export default function ChronosHeader({ mesh, beacon, clockMode }: {
  mesh: PlanetaryMesh | null; beacon: BeaconResult | null; clockMode?: string;
}) {
  const [now, setNow] = React.useState(() => new Date());
  React.useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 16);
    return () => clearInterval(t);
  }, []);
  const ts = mesh?.timeScales;
  const utcMs = now.getTime();
  const gpsSec = (utcMs - Date.UTC(1980, 0, 6)) / 1000;
  const gpsWeekLocal = Math.floor(gpsSec / 604800);
  const gpsTOWLocal = gpsSec - gpsWeekLocal * 604800;
  const receipt = beacon?.coherenceReceiptSha256 ?? beacon?.beacon?.coherenceReceiptSha256 ?? '';
  const sw = mesh?.spaceWeather;
  return (
    <header className="space-y-3">
      <div className={`${panelCls} flex flex-wrap items-center gap-4 justify-between`}>
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-white">
            SOVEREIGN-CHRONOS <span className="text-cyan-300">Mission Control</span>
          </h1>
          <p className="text-xs text-slate-400">Universal Coherence Time 𝓣<sub>UC</sub> · Mumbai (bom1) equatorial ionospheric augmentation · 60 FPS</p>
        </div>
        <div className="flex items-center gap-5">
          <Dial hz={50} accent="#22d3ee" />
          <Dial hz={60} accent="#fbbf24" />
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3">
        <div className={panelCls}><p className={labelCls}>𝓣_UC Master Clock (UTC)</p>
          <p className="text-sm tabular-nums text-white mt-1">{now.toISOString().slice(11, 23)} UTC</p>
          <p className="text-[11px] tabular-nums text-slate-400">{now.toISOString().slice(0, 10)}</p></div>
        <div className={panelCls}><p className={labelCls}>TAI (UTC+37s)</p>
          <p className="text-sm tabular-nums text-cyan-200 mt-1">{new Date(utcMs + 37000).toISOString().slice(11, 23)}</p>
          <p className="text-[11px] text-slate-400">UTC + {mesh?.leapSecondOffsetSec ?? 37}s leap offset</p></div>
        <div className={panelCls}><p className={labelCls}>GPS Epoch</p>
          <p className="text-sm tabular-nums text-white mt-1">Wk {fmtInt(ts?.gpsWeek ?? gpsWeekLocal)} · TOW {fmt(ts?.gpsTOW ?? gpsTOWLocal, 1)}s</p>
          <p className="text-[11px] tabular-nums text-slate-400">Ticks {fmtInt(ts?.gpsEpochTicks ?? utcMs - Date.UTC(1980, 0, 6))} ms</p></div>
        <div className={panelCls}><p className={labelCls}>PTP Grandmaster Offset</p>
          <p className="text-sm tabular-nums text-emerald-300 mt-1">{fmt((ts?.ptpGrandmasterOffsetSec ?? 0) * 1e9, 1)} ns</p>
          <p className="text-[11px] text-slate-400">IEEE 1588v2 · T_UC locked</p></div>
        <div className={panelCls}><p className={labelCls}>Active Oscillator</p>
          <p className="mt-1 inline-flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${clockMode === 'Rubidium Holdover' ? 'bg-amber-400' : 'bg-emerald-400'} animate-pulse`} />
            <span className="text-sm text-white">{clockMode ?? 'Cesium Primary'}</span></p>
          <p className="text-[11px] text-slate-400">{clockMode === 'Rubidium Holdover' ? 'Storm holdover active' : 'Primary atomic discipline'}</p></div>
        <div className={panelCls}><p className={labelCls}>NOAA Space Weather</p>
          {sw ? (<>
            <p className="text-sm tabular-nums text-white mt-1">X-ray {sw.xrayClass} · Kp {sw.kpLabel}</p>
            <p className="text-[11px] tabular-nums text-slate-400">Wind {fmt(sw.solarWindSpeedKmS, 0)} km/s · TEC {fmt(sw.tecElectronsM2 / 1e16, 1)}e16 e/m²</p>
          </>) : <p className="text-sm text-slate-500 mt-1">Awaiting feed…</p>}</div>
      </div>
      <div className={`${panelCls} flex flex-wrap items-center gap-x-5 gap-y-2 text-xs`}>
        <span className="inline-flex items-center gap-2 text-emerald-300">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" /> Zero-Click Discovery &amp; Mumbai bom1 Beacon
        </span>
        <span className="tabular-nums text-slate-300 break-all">SHA-256 {receipt ? receipt.slice(0, 20) + '…' : 'awaiting beacon…'}</span>
        <span className="text-slate-400">Broadcasts {beacon?.totalAutonomousBroadcastsLogged ?? '—'} · {beacon?.discoveryReadiness?.status ?? 'discovering…'}</span>
        <span className="ml-auto flex gap-3">
          <a href="/readiness-index" className="text-amber-300 hover:text-amber-100 underline decoration-amber-500/40 underline-offset-2 font-semibold">
            /readiness-index
          </a>
          <a href="/widget" title="Embeddable G.S.R. 761(E) IST clock for any website" className="text-amber-300 hover:text-amber-100 underline decoration-amber-500/40 underline-offset-2 font-semibold">
            /widget
          </a>
          {['chronos-coherence', 'roughtime', 'ntrip'].map((m) => (
            <a key={m} href={`/.well-known/${m}`} target="_blank" rel="noreferrer" className="text-cyan-300 hover:text-cyan-100 underline decoration-cyan-500/40 underline-offset-2">
              /.well-known/{m}
            </a>
          ))}
        </span>
      </div>
    </header>
  );
}

