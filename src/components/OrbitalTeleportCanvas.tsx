'use client';
import * as React from 'react';
import { fmt, fmtInt, panelCls, labelCls, type CarrierLink, type PlanetaryMesh, type SatelliteTrack } from './chronos-types';

const CARRIERS = [2.2, 12, 28.5];
const STATIONS: Record<string, { lat: number; lon: number; accent: string }> = {
  Mumbai: { lat: 19.076, lon: 72.8777, accent: '#34d399' },
  Svalbard: { lat: 78.2232, lon: 15.6267, accent: '#22d3ee' },
  Kourou: { lat: 5.169, lon: -52.6903, accent: '#fbbf24' },
  Tokyo: { lat: 35.6762, lon: 139.6503, accent: '#f472b6' },
  Mojave: { lat: 35.0594, lon: -118.1489, accent: '#a78bfa' },
  'Ascension Island': { lat: -7.9467, lon: -14.3559, accent: '#f87171' },
};

function proj(lat: number, lon: number, w: number, h: number) {
  return { x: ((lon + 180) / 360) * w, y: ((90 - lat) / 180) * h };
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg bg-slate-950/60 border border-slate-700/50 px-3 py-2">
      <p className={labelCls}>{label}</p>
      <p className="text-sm tabular-nums text-white mt-0.5">{value}</p>
      {sub ? <p className="text-[10px] tabular-nums text-slate-500">{sub}</p> : null}
    </div>
  );
}

export default function OrbitalTeleportCanvas({ mesh, carrierGhz, onCarrier }: {
  mesh: PlanetaryMesh | null; carrierGhz: number; onCarrier: (g: number) => void;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const tracks = mesh?.tracks ?? [];
  // Best link: prefer in-view, then shortest slant range at selected carrier.
  const primary = React.useMemo<SatelliteTrack | null>(() => {
    if (!tracks.length) return null;
    const sorted = [...tracks].sort((a, b) => {
      const la = a.links.find((l) => l.carrierGhz === carrierGhz) ?? a.links[0];
      const lb = b.links.find((l) => l.carrierGhz === carrierGhz) ?? b.links[0];
      return Number(b.inView) - Number(a.inView) || (la?.slantRangeKm ?? 1e9) - (lb?.slantRangeKm ?? 1e9);
    });
    return sorted[0] ?? null;
  }, [tracks, carrierGhz]);
  const primaryLink: CarrierLink | undefined = primary?.links.find((l) => l.carrierGhz === carrierGhz) ?? primary?.links[0];

  React.useEffect(() => {
    const cv = canvasRef.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    let raf = 0;
    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#020617'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(34,211,238,0.12)';
      for (let i = 0; i <= 12; i++) { const x = (i / 12) * w; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let i = 0; i <= 6; i++) { const y = (i / 6) * h; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(148,163,184,0.25)';
      ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
      // Sub-satellite ground tracks.
      for (const t of tracks) {
        const p = proj(t.subPoint.latDeg, t.subPoint.lonDeg, w, h);
        const st = STATIONS[t.station];
        ctx.fillStyle = t.inView ? '#34d399' : 'rgba(148,163,184,0.65)';
        ctx.beginPath(); ctx.arc(p.x, p.y, t.inView ? 3.5 : 2, 0, Math.PI * 2); ctx.fill();
        if (st) {
          const sp = proj(st.lat, st.lon, w, h);
          ctx.strokeStyle = t.inView ? 'rgba(52,211,153,0.35)' : 'rgba(100,116,139,0.18)';
          ctx.beginPath(); ctx.moveTo(sp.x, sp.y); ctx.lineTo(p.x, p.y); ctx.stroke();
        }
      }
      for (const [name, st] of Object.entries(STATIONS)) {
        const p = proj(st.lat, st.lon, w, h);
        ctx.fillStyle = st.accent;
        ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e2e8f0'; ctx.font = '10px ui-monospace, monospace';
        ctx.fillText(name === 'Mumbai' ? 'Mumbai (bom1)' : name, p.x + 7, p.y - 5);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [tracks]);
  const mumbaiLinks = React.useMemo(() => {
    const t = primary && primary.station === 'Mumbai' ? primary : tracks.find((x) => x.station === 'Mumbai' && x.inView) ?? tracks.find((x) => x.station === 'Mumbai');
    return t?.links.find((l) => l.carrierGhz === carrierGhz) ?? t?.links[0];
  }, [tracks, primary, carrierGhz]);

  return (
    <section className={panelCls}>
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div>
          <h2 className="text-base font-semibold text-white">Orbital Teleport Mesh · SGP4 Ground Tracks</h2>
          <p className="text-xs text-slate-400">
            {mesh ? `${fmtInt(mesh.satelliteCount)} sats · ${fmtInt(mesh.trackCount)} station tracks · ${fmtInt(mesh.inViewCount)} in view · ${mesh.tleSource}` : 'Polling planetary mesh…'}
          </p>
        </div>
        <div className="flex gap-1.5" role="tablist" aria-label="Carrier selector">
          {CARRIERS.map((g) => (
            <button key={g} onClick={() => onCarrier(g)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold tabular-nums border ${carrierGhz === g ? 'bg-cyan-500/80 text-slate-950 border-cyan-300' : 'bg-slate-950/60 text-cyan-200 border-slate-700 hover:border-cyan-500/50'}`}>
              {g} GHz
            </button>
          ))}
        </div>
      </div>
      <canvas ref={canvasRef} className="mt-3 w-full h-[300px] rounded-lg border border-slate-700/60" aria-label="World projection of teleports and satellite ground tracks" />
      <p className="mt-1.5 text-[11px] text-slate-500">
        {primary ? <>Primary: <span className="text-slate-200">{primary.satellite} ({primary.satnum}) → {primary.station}</span> · sub-point {fmt(primary.subPoint.latDeg, 2)}°, {fmt(primary.subPoint.lonDeg, 2)}° · alt {fmt(primary.subPoint.altitudeKm, 0)} km</> : 'Awaiting tracks…'}
      </p>
      <div className="mt-3 grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-2">
        <Stat label="Doppler Δf (kHz)" value={fmt(primaryLink?.dopplerOffsetKhz ?? NaN, 2)} sub={primaryLink ? `Rx ${fmt(primaryLink.receivedFrequencyGhz, 6)} GHz` : undefined} />
        <Stat label="Radial Velocity" value={fmt(primaryLink?.radialRangeRateKmS ?? NaN, 3) + ' km/s'} />
        <Stat label="Slant Range" value={fmt(primaryLink?.slantRangeKm ?? NaN, 0) + ' km'} />
        <Stat label="FSPL" value={fmt(primaryLink?.fsplDb ?? NaN, 1) + ' dB'} />
        <Stat label="Sagnac Delay" value={fmt(primaryLink?.sagnacDelayNs ?? NaN, 1) + ' ns'} />
        <Stat label="Mumbai EIA Delay" value={fmt(mumbaiLinks?.eiaGroupDelayNs ?? primaryLink?.eiaGroupDelayNs ?? NaN, 2) + ' ns'} sub={mumbaiLinks ? `TEC-driven @ ${carrierGhz} GHz` : undefined} />
        <Stat label="Look Angles Az/El" value={primary ? `${fmt(primary.azimuthDeg, 1)}° / ${fmt(primary.elevationDeg, 1)}°` : '—'} sub={primary?.station ?? undefined} />
      </div>
    </section>
  );
}

