'use client';
import * as React from 'react';
import { fmt, fmtRate, panelCls, labelCls, type DspAnalysis } from './chronos-types';

const MODS = ['QPSK', '16-QAM', '64-QAM', '256-QAM'] as const;
type Mod = (typeof MODS)[number];

function Stat({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: string }) {
  return (
    <div className="rounded-lg bg-slate-950/60 border border-slate-700/50 px-3 py-2">
      <p className={labelCls}>{label}</p>
      <p className={`text-sm tabular-nums mt-0.5 ${accent ?? 'text-white'}`}>{value}</p>
      {sub ? <p className="text-[10px] tabular-nums text-slate-500">{sub}</p> : null}
    </div>
  );
}

function ConstellationCanvas({ data }: { data: DspAnalysis | null }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const dataRef = React.useRef(data);
  dataRef.current = data;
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
      const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.42;
      ctx.strokeStyle = 'rgba(34,211,238,0.25)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke();
      ctx.fillStyle = 'rgba(100,116,139,0.9)'; ctx.font = '10px ui-monospace, monospace';
      ctx.fillText('I →', w - 26, cy - 6); ctx.fillText('Q ↑', cx + 6, 14);
      const pts = dataRef.current?.constellationPoints ?? [];
      const t = performance.now() / 1000;
      const rot = pts.length > 100 ? (t * 0.15) % (Math.PI * 2) : 0;
      const cos = Math.cos(rot), sin = Math.sin(rot);
      ctx.fillStyle = 'rgba(52,211,153,0.85)';
      for (const p of pts) {
        const x = cx + (p.I * cos - p.Q * sin) * R;
        const y = cy - (p.I * sin + p.Q * cos) * R;
        ctx.beginPath(); ctx.arc(x, y, pts.length > 64 ? 1.6 : 3, 0, Math.PI * 2); ctx.fill();
      }
      if (!pts.length) { ctx.fillStyle = '#64748b'; ctx.fillText('awaiting constellation…', 12, 18); }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="w-full h-[260px] rounded-lg border border-slate-700/60 bg-slate-950" aria-label="IQ constellation diagram" />;
}
function PsdWaterfall({ data }: { data: DspAnalysis | null }) {
  const psdRef = React.useRef<HTMLCanvasElement>(null);
  const wfRef = React.useRef<HTMLCanvasElement>(null);
  const dataRef = React.useRef(data);
  dataRef.current = data;
  React.useEffect(() => {
    let raf = 0;
    const draw = () => {
      const d = dataRef.current;
      const bins = d?.psdBins ?? [];
      const cv = psdRef.current;
      if (cv) {
        const ctx = cv.getContext('2d');
        if (ctx) {
          const w = cv.clientWidth, h = cv.clientHeight;
          ctx.clearRect(0, 0, w, h);
          ctx.fillStyle = '#020617'; ctx.fillRect(0, 0, w, h);
          if (bins.length) {
            const min = Math.min(...bins.map((b) => b.psdDbmPerHz)) - 2;
            const max = Math.max(...bins.map((b) => b.psdDbmPerHz)) + 2;
            const bw = w / bins.length;
            ctx.fillStyle = '#22d3ee';
            bins.forEach((b, i) => {
              const bh = ((b.psdDbmPerHz - min) / Math.max(1e-9, max - min)) * (h - 22);
              ctx.fillRect(i * bw + 0.5, h - bh - 12, Math.max(1, bw - 1), bh);
            });
            ctx.fillStyle = '#94a3b8'; ctx.font = '10px ui-monospace, monospace';
            ctx.fillText(`${fmt(min, 0)} dBm/Hz`, 4, 12);
            ctx.fillText(`${fmt(max, 0)} dBm/Hz`, w - 78, 12);
          } else { ctx.fillStyle = '#64748b'; ctx.font = '11px ui-monospace, monospace'; ctx.fillText('64-bin FFT PSD — awaiting analysis…', 10, 18); }
        }
      }
      const wf = wfRef.current;
      if (wf && bins.length) {
        const ctx = wf.getContext('2d');
        if (ctx) {
          const w = wf.width, h = wf.height;
          ctx.drawImage(wf, 0, 1);
          const min = Math.min(...bins.map((b) => b.psdDbmPerHz)) - 2;
          const max = Math.max(...bins.map((b) => b.psdDbmPerHz)) + 2;
          const bw = w / bins.length;
          bins.forEach((b, i) => {
            const v = Math.max(0, Math.min(1, (b.psdDbmPerHz - min) / Math.max(1e-9, max - min)));
            ctx.fillStyle = `hsl(${Math.round(190 - v * 160)} 90% ${Math.round(18 + v * 42)}%)`;
            ctx.fillRect(i * bw, 0, Math.max(1, bw), 1);
          });
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="space-y-2">
      <canvas ref={psdRef} className="w-full h-[130px] rounded-lg border border-slate-700/60" aria-label="FFT power spectral density" />
      <canvas ref={wfRef} width={640} height={90} className="w-full h-[90px] rounded-lg border border-slate-700/60" aria-label="Scrolling spectrum waterfall" />
      <p className="text-[10px] text-slate-500">64-bin FFT PSD (top) · scrolling waterfall (bottom, 60 FPS)</p>
    </div>
  );
}
export default function RfSpectrumDspPanel({ data, modulation, onModulation }: {
  data: DspAnalysis | null; modulation: Mod; onModulation: (m: Mod) => void;
}) {
  const tp = data?.throughput;
  const lb = data?.linkBudget;
  return (
    <section className={panelCls}>
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div>
          <h2 className="text-base font-semibold text-white">RF Spectrum &amp; DSP · Adaptive Link Engine</h2>
          <p className="text-xs text-slate-400">
            {data ? `${data.station} (${data.region}) · ${fmt(lb?.bandwidthHz ? lb.bandwidthHz / 1e6 : NaN, 0)} MHz · SNR ${fmt(lb?.snrDb ?? NaN, 1)} dB` : 'Polling /api/dsp/analyze…'}
          </p>
        </div>
        <div className="flex gap-1.5" role="tablist" aria-label="Modulation selector">
          {MODS.map((m) => (
            <button key={m} onClick={() => onModulation(m)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${modulation === m ? 'bg-cyan-500/80 text-slate-950 border-cyan-300' : 'bg-slate-950/60 text-cyan-200 border-slate-700 hover:border-cyan-500/50'}`}>
              {m}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-3 grid lg:grid-cols-2 gap-3">
        <ConstellationCanvas data={data} />
        <PsdWaterfall data={data} />
      </div>
      <div className="mt-3 grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-2">
        <Stat label="Shannon Capacity" value={fmtRate(data?.shannon.capacityBps ?? NaN)} sub={`${fmt(data?.shannon.spectralEfficiencyMaxBpsHz ?? NaN, 2)} b/s/Hz max`} accent="text-cyan-200" />
        <Stat label="Achievable Rate" value={fmtRate(tp?.achievableRateBps ?? NaN)} sub={`util ${fmt((tp?.shannonUtilization ?? NaN) * 100, 1)}% · violations ${tp?.shannonViolations ?? '—'}`} />
        <Stat label="BER" value={tp ? tp.ber.toExponential(2) : '—'} sub={`Eb/N0 ${fmt(tp?.selectedEbN0Db ?? NaN, 1)} dB`} />
        <Stat label="EVM RMS" value={fmt(data?.evmRmsPct ?? NaN, 2) + '%'} sub={`code rate ${tp?.selectedCodeRate ?? '—'}`} />
        <Stat label="DPD ACPR Suppr." value={fmt(data?.dpd.acprSuppressionDb ?? NaN, 2) + ' dB'} sub={`${fmt(data?.dpd.acprBeforeDb ?? NaN, 1)} → ${fmt(data?.dpd.acprAfterDb ?? NaN, 1)} dBc`} accent="text-emerald-300" />
        <Stat label="Wake-Burst TX Saving" value={'−' + fmt(data?.fecDutyCycle.wakeBurstReductionPct ?? NaN, 1) + '%'} sub={`duty ${fmt((data?.fecDutyCycle.dutyCycle ?? NaN) * 100, 1)}%`} accent="text-emerald-300" />
      </div>
      <p className="mt-2 text-[11px] tabular-nums text-slate-500">
        Link: FSPL {fmt(lb?.freeSpacePathLossDb ?? NaN, 1)} dB · Rx {fmt(lb?.receivedPowerDbm ?? NaN, 1)} dBm · noise {fmt(lb?.thermalNoiseDbm ?? NaN, 1)} dBm ·
        EIA {fmt(lb?.eiaGroupDelayNs ?? NaN, 2)} ns · Sagnac {fmt(lb?.sagnacDelayNs ?? NaN, 3)} ns · symbol rate {fmtRate(tp?.symbolRateBaud ?? NaN)}Bd
      </p>
    </section>
  );
}


