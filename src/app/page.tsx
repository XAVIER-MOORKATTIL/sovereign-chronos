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
