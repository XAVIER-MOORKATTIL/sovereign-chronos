'use client';
import * as React from 'react';
import { useSiliconQuartzPll } from '@/lib/chronos-client/silicon-quartz-pll';
import { fmt, fmtInt, fmtSci, panelCls, labelCls, type PlanetaryMesh } from './chronos-types';

function Stat({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: string }) {
  return (
    <div className="rounded-lg bg-slate-950/60 border border-slate-700/50 px-3 py-2">
      <p className={labelCls}>{label}</p>
      <p className={`text-sm tabular-nums mt-0.5 ${accent ?? 'text-white'}`}>{value}</p>
      {sub ? <p className="text-[10px] tabular-nums text-slate-500">{sub}</p> : null}
    </div>
  );
}

export type SiliconPll = ReturnType<typeof useSiliconQuartzPll>;

export default function SiliconAndVlfPanel({ mesh, pll }: { mesh: PlanetaryMesh | null; pll: SiliconPll }) {
  const vlf = mesh?.vlfThermalNoiseAudit ?? [];
  const modeBadge = pll.isLocked
    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
    : 'bg-amber-500/20 text-amber-300 border-amber-400/40';
  return (
    <section className={panelCls}>
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div>
          <h2 className="text-base font-semibold text-white">Your Silicon Quartz Crystal · PLL Discipline</h2>
          <p className="text-xs text-slate-400">
            AudioContext DAC sample clock + performance.now() vs 𝓣_UC ·{' '}
            {pll.audioSampleRate ? `${fmtInt(pll.audioSampleRate)} Hz DAC` : 'passive metrology (click to lock DAC clock)'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-[11px] font-semibold px-2 py-1 rounded border ${modeBadge}`}>
            {pll.isLocked ? '● PLL LOCKED' : '○ PASSIVE TRACKING'}
          </span>
          <button onClick={() => pll.lock()} disabled={pll.isLocked}
            className="rounded-lg bg-emerald-500/80 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-semibold text-xs px-3 py-1.5">
            Lock Local Silicon Crystal
          </button>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-2">
        <Stat label="Raw Δf/f₀ (ppm)" value={fmt(pll.rawPpm, 3)} sub="Kalman input · clamped ±500" accent="text-amber-200" />
        <Stat label="PLL Residual (ppm)" value={fmt(pll.lockedPpm, 3)} sub={pll.isLocked ? 'Kalman-filtered, steered' : 'unsteered until lock'} accent="text-emerald-300" />
        <Stat label="Jitter σ (ms)" value={fmt(pll.jitterStdMs, 4)} sub={`phase err ${fmt(pll.phaseErrorMs, 3)} ms`} />
        <Stat label="Allan σy(τ) raw" value={fmtSci(pll.allanRaw)} sub="free-running window" />
        <Stat label="Allan σy(τ) locked" value={fmtSci(pll.allanLocked)} sub={`suppression ${fmt(pll.allanSuppression, 1)}× (≥5× locked)`} accent="text-cyan-200" />
        <Stat label="TX Duty Saving" value={fmt(pll.txDutySavingsPct, 1) + '%'} sub={`${fmtInt(pll.samples)} samples`} accent="text-emerald-300" />
      </div>
      <p className="mt-2 text-[11px] text-slate-500">
        Hardware note: browsers expose coarse quantised timers; ppm/σy figures are live metrology estimates from this device, not a lab frequency-counter readout. Any click/tap engages full DAC-clock phase locking.
      </p>
      <h3 className="mt-4 text-sm font-semibold text-white">Multi-Continent VLF Atomic Carrier &amp; Johnson–Nyquist Audit</h3>
      <p className="text-[11px] text-slate-400">Thermal noise <span className="tabular-nums">P<sub>n</sub> = k<sub>B</sub>·T·B</span> at 290 K, path from Mumbai (bom1). {mesh?.vlfModelNote ?? ''}</p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-xs tabular-nums">
          <thead><tr className={labelCls + ' text-left'}>
            <th className="py-1 pr-2">TX</th><th className="py-1 pr-2">Region</th><th className="py-1 pr-2">Freq</th>
            <th className="py-1 pr-2">Path km</th><th className="py-1 pr-2">Pₙ (W)</th><th className="py-1 pr-2">Pₙ dBm</th>
            <th className="py-1 pr-2">γ²</th><th className="py-1 pr-2">χ² dof</th><th className="py-1 pr-2">Entropy b/spl</th>
          </tr></thead>
          <tbody>
            {vlf.length === 0 ? <tr><td colSpan={9} className="py-2 text-slate-500">Awaiting planetary mesh…</td></tr>
              : vlf.map((e) => (
                <tr key={e.transmitter} className="border-t border-slate-800 text-slate-200">
                  <td className="py-1.5 pr-2 font-semibold text-cyan-200">{e.transmitter}</td>
                  <td className="py-1.5 pr-2">{e.region}</td>
                  <td className="py-1.5 pr-2">{fmt(e.frequencyKhz, 1)} kHz</td>
                  <td className="py-1.5 pr-2">{fmt(e.pathKm, 0)}</td>
                  <td className="py-1.5 pr-2">{fmtSci(e.thermalNoiseW)}</td>
                  <td className="py-1.5 pr-2">{fmt(e.thermalNoiseDbm, 1)}</td>
                  <td className="py-1.5 pr-2">{fmt(e.spectralCoherenceGamma2, 3)}</td>
                  <td className="py-1.5 pr-2">{fmtInt(e.chiSquareDof)}</td>
                  <td className="py-1.5 pr-2">{fmt(e.thermalEntropyBitsPerSample, 2)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
