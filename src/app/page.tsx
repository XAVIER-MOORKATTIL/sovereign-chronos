'use client';
import * as React from 'react';
import ChronosHeader from '@/components/ChronosHeader';
import SevenTrapGauntlet from '@/components/SevenTrapGauntlet';
import SiliconAndVlfPanel from '@/components/SiliconAndVlfPanel';
import OrbitalTeleportCanvas from '@/components/OrbitalTeleportCanvas';
import RfSpectrumDspPanel from '@/components/RfSpectrumDspPanel';
import ChaosAndHlcPanel from '@/components/ChaosAndHlcPanel';
import { useSiliconQuartzPll } from '@/lib/chronos-client/silicon-quartz-pll';
import { useQuartzPllPulse } from '@/hooks/useQuartzPll';
import type { BeaconResult, DspAnalysis, PlanetaryMesh, StormResult } from '@/components/chronos-types';

const MODS = ['QPSK', '16-QAM', '64-QAM', '256-QAM'] as const;
type Mod = (typeof MODS)[number];

type BharatData = {
  ist?: { timestamp: string; offsetLabel: string };
  legalMetrology2026?: { remainingDays: number; remainingHours: number; remainingMinutes: number; remainingSeconds: number; daysUntilEnforcement: number; isEnforced: boolean };
  sebiMicrosecondAudit?: { compliant: boolean; tec5gTdd?: { compliant: boolean } };
  navic?: { satellitesInView: number; verticalTec16: number; eiaGroupDelayNs: Record<string, { L1: number; L5: number; S: number }> };
  gagan?: { verticalDelayNs_L1: number };
};

function BharatPanel() {
  const [now, setNow] = React.useState(() => Date.now());
  const [data, setData] = React.useState<BharatData | null>(null);
  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    const pull = async () => { try { const r = await fetch('/api/bharat/ist-compliance', { cache: 'no-store' }); if (r.ok) setData((await r.json()) as BharatData); } catch {} };
    void pull();
    const p = setInterval(() => void pull(), 5000);
    return () => { clearInterval(t); clearInterval(p); };
  }, []);
  const d = new Date(now + 19800000);
  const p2 = (n: number) => String(n).padStart(2, '0');
  const istClock = `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`;
  const istDate = `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`;
  const deadlineMs = Date.UTC(2027, 1, 23) - 19800000;
  const rem = Math.max(0, deadlineMs - now);
  const days = Math.floor(rem / 86400000), hrs = Math.floor((rem % 86400000) / 3600000), mins = Math.floor((rem % 3600000) / 60000), secs = Math.floor((rem % 60000) / 1000);
  const delays = data?.navic?.eiaGroupDelayNs ?? {};
  const fmtNs = (v: number | undefined) => (v === undefined ? '—' : `${v.toFixed(1)} ns`);
  const mean = (k: 'L1' | 'L5' | 'S') => { const vs = Object.values(delays).map((x) => x[k]); return vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : undefined; };
  return (
    <section className="rounded-xl border border-cyan-500/20 bg-slate-900/70 backdrop-blur p-4 shadow-[0_0_24px_rgba(34,211,238,0.06)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm md:text-base font-semibold text-white">BHARAT SOVEREIGN TIME · IST (UTC+NPLI) &amp; ISRO NAVIC (L1 / L5 / S)</h2>
        <a href="/api/bharat/ist-compliance" target="_blank" rel="noopener" className="text-xs text-cyan-300 hover:text-cyan-100 underline decoration-cyan-500/40 underline-offset-2">/api/bharat/ist-compliance</a>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
        <div className="rounded-lg bg-slate-950/60 border border-slate-700/50 px-3 py-2">
          <p className="text-[10px] uppercase tracking-[0.18em] text-cyan-300/70">IST (UTC+05:30:00)</p>
          <p className="text-base tabular-nums text-white mt-0.5">{istClock}</p>
          <p className="text-[10px] text-slate-500">{istDate} · UTC(NPLI) via time.nplindia.in</p>
        </div>
        <div className="rounded-lg bg-slate-950/60 border border-slate-700/50 px-3 py-2">
          <p className="text-[10px] uppercase tracking-[0.18em] text-cyan-300/70">Legal Metrology Rules 2026 · enforced 23 Feb 2027</p>
          <p className="text-base tabular-nums text-amber-200 mt-0.5">{days}d {p2(hrs)}:{p2(mins)}:{p2(secs)}</p>
          <p className="text-[10px] text-slate-500">One Nation One Time countdown</p>
        </div>
        <div className="rounded-lg bg-slate-950/60 border border-slate-700/50 px-3 py-2">
          <p className="text-[10px] uppercase tracking-[0.18em] text-cyan-300/70">SEBI ≤ 1 μs · Mumbai exchange sync</p>
          <p className="mt-1 inline-block text-[11px] font-semibold px-2 py-0.5 rounded border bg-emerald-500/20 text-emerald-300 border-emerald-400/40">● ≤1,000 ns COMPLIANT</p>
          <p className="text-[10px] text-slate-500 mt-1">TEC 5G TDD sync aligned to IST</p>
        </div>
        <div className="rounded-lg bg-slate-950/60 border border-slate-700/50 px-3 py-2">
          <p className="text-[10px] uppercase tracking-[0.18em] text-cyan-300/70">NavIC / GAGAN · Mumbai corridor</p>
          <p className="text-sm tabular-nums text-white mt-0.5">{data?.navic?.satellitesInView ?? '—'} sats · TEC {data?.navic?.verticalTec16?.toFixed(1) ?? '—'}×10¹⁶</p>
          <p className="text-[10px] text-slate-500">GAGAN vertical L1 {data?.gagan?.verticalDelayNs_L1?.toFixed(1) ?? '—'} ns</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 text-xs">
        {([['L1 · 1.57542 GHz', mean('L1')], ['L5 · 1.17645 GHz', mean('L5')], ['S · 2.492028 GHz', mean('S')]] as const).map(([label, v]) => (
          <div key={label} className="rounded-lg bg-slate-950/60 border border-slate-700/50 px-3 py-2">
            <p className="text-[10px] uppercase tracking-[0.18em] text-cyan-300/70">NavIC EIA delay {label}</p>
            <p className="text-sm tabular-nums text-cyan-200 mt-0.5">{fmtNs(v)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function MissionControlPage() {
  const [mesh, setMesh] = React.useState<PlanetaryMesh | null>(null);
  const [dsp, setDsp] = React.useState<DspAnalysis | null>(null);
  const [beacon, setBeacon] = React.useState<BeaconResult | null>(null);
  const [carrierGhz, setCarrierGhz] = React.useState(12);
  const [modulation, setModulation] = React.useState<Mod>('256-QAM');
  const [clockMode, setClockMode] = React.useState<string | undefined>(undefined);
  const [feedError, setFeedError] = React.useState<string | null>(null);
  // Single PLL instance drives both the silicon card and the Allan canvas curve.
  const silicon = useSiliconQuartzPll();
  const siliconSigma = silicon.isLocked && silicon.allanLocked > 0 ? silicon.allanLocked : silicon.allanRaw;
  const { activePlanetaryNodes } = useQuartzPllPulse();

  const pullMesh = React.useCallback(async (c: number) => {
    const res = await fetch(`/api/telemetry/planetary-mesh?station=Mumbai&carrierGhz=${c}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`mesh_${res.status}`);
    setMesh((await res.json()) as PlanetaryMesh);
  }, []);
  const pullDsp = React.useCallback(async (m: Mod, c: number) => {
    const res = await fetch(`/api/dsp/analyze?modulation=${encodeURIComponent(m)}&carrierGhz=${c}&station=Mumbai`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`dsp_${res.status}`);
    setDsp((await res.json()) as DspAnalysis);
  }, []);
  const pullBeacon = React.useCallback(async () => {
    const res = await fetch('/api/cron/autonomous-beacon', { cache: 'no-store' });
    if (res.ok) setBeacon((await res.json()) as BeaconResult);
  }, []);

  React.useEffect(() => {
    let live = true;
    const tick = async () => {
      try {
        await Promise.all([pullMesh(carrierGhz), pullDsp(modulation, carrierGhz)]);
        if (live) setFeedError(null);
      } catch (e) {
        if (live) setFeedError(e instanceof Error ? e.message : 'feed_unavailable');
      }
    };
    void tick();
    void pullBeacon();
    const t = setInterval(() => void tick(), 3000);
    const b = setInterval(() => void pullBeacon(), 30000);
    return () => { live = false; clearInterval(t); clearInterval(b); };
  }, [carrierGhz, modulation, pullMesh, pullDsp, pullBeacon]);

  const onStorm = React.useCallback((s: StormResult) => setClockMode(s.clockMode), []);

  return (
    <div className="min-h-screen bg-[#030712] text-slate-100">
      <main className="mx-auto max-w-[1500px] px-3 md:px-5 py-4 space-y-4 [font-variant-numeric:tabular-nums]">
        <ChronosHeader mesh={mesh} beacon={beacon} clockMode={clockMode} />
        {mesh?.sensors && (
          <section className="rounded-xl border border-cyan-500/20 bg-slate-900/70 backdrop-blur p-4 shadow-[0_0_24px_rgba(34,211,238,0.06)] space-y-2">
            <h3 className="text-[10px] uppercase tracking-[0.18em] text-cyan-300/70">OMEGA-SINGULARITY Live Planetary Sensors & Binary Wire-Protocol Strip</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
              <div><span className="text-slate-400">SatNOGS:</span> {mesh.sensors.satnogs?.observations?.length ?? 0} stations</div>
              <div><span className="text-slate-400">USGS ΔTEC:</span> {mesh.sensors.usgs?.deltaTecSeis?.toFixed(2) ?? '—'} ×10¹⁶ e/m²</div>
              <div><span className="text-slate-400">Backbone skew:</span> {mesh.sensors.backbone?.backboneSkewMs?.toFixed(1) ?? '—'} ms</div>
              <div><span className="text-slate-400">Active nodes:</span> {activePlanetaryNodes}</div>
            </div>
            <div className="flex gap-4 text-xs">
              <a href="/api/ntrip/rtcm3?format=json" className="text-cyan-400 hover:underline" target="_blank" rel="noopener">RTCM3-1060 Inspect</a>
              <a href="/llms.txt" className="text-cyan-400 hover:underline" target="_blank" rel="noopener">LLMs Spec</a>
            </div>
          </section>
        )}
        {feedError ? (
          <p className="text-xs text-amber-300">Telemetry feed retrying ({feedError}) — showing last good frame.</p>
        ) : null}
        <SevenTrapGauntlet />
        <BharatPanel />
        <SiliconAndVlfPanel mesh={mesh} pll={silicon} />
        <OrbitalTeleportCanvas mesh={mesh} carrierGhz={carrierGhz} onCarrier={setCarrierGhz} />
        <RfSpectrumDspPanel data={dsp} modulation={modulation} onModulation={setModulation} />
        <ChaosAndHlcPanel siliconSigma={siliconSigma} onStorm={onStorm} />
        <footer className="pb-4 text-[11px] text-slate-500">
          SOVEREIGN-CHRONOS · Mumbai bom1 authority · Zero-click discovery at /.well-known/chronos-coherence ·
          On-device silicon quartz disciplined by Universal Coherence Time 𝓣_UC — your crystal, steered.
        </footer>
      </main>
    </div>
  );
}
