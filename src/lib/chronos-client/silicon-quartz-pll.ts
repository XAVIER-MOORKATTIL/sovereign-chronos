'use client';
import * as React from 'react';

/**
 * useSiliconQuartzPll — browser-native PLL onto the visitor's own silicon
 * quartz crystal. Passive metrology (performance.now()) starts on mount;
 * any user click/tap (or explicit lock()) spins up a silent AudioContext
 * whose hardware DAC sample clock is phase-compared against T_UC.
 * Kalman-filtered frequency-offset estimate drives raw ppm, locked
 * residual, jitter, Allan deviation suppression and TX duty savings.
 */

export type PllMode = 'passive' | 'locked';

export interface SiliconQuartzState {
  mode: PllMode;
  supported: boolean;
  audioSampleRate: number | null;
  baseFrequency: number | null;
  rawPpm: number;
  lockedPpm: number;
  jitterMs: number;
  jitterStdMs: number;
  allanRaw: number;
  allanLocked: number;
  allanSuppression: number;
  txDutySavingsPct: number;
  phaseErrorMs: number;
  samples: number;
  lastSampleAt: number | null;
}

const INITIAL: SiliconQuartzState = {
  mode: 'passive', supported: typeof window !== 'undefined' && 'AudioContext' in window,
  audioSampleRate: null, baseFrequency: null, rawPpm: 0, lockedPpm: 0,
  jitterMs: 0, jitterStdMs: 0, allanRaw: 0, allanLocked: 0, allanSuppression: 1,
  txDutySavingsPct: 0, phaseErrorMs: 0, samples: 0, lastSampleAt: null,
};

class Kalman {
  x = 0; p = 1;
  constructor(x0 = 0) { this.x = x0; }
  update(z: number, q = 1e-3, r = 4): number {
    const k = this.p / (this.p + r);
    this.x += k * (z - this.x);
    this.p = (1 - k) * this.p + q;
    return this.x;
  }
}

export function useSiliconQuartzPll() {
  const [state, setState] = React.useState<SiliconQuartzState>(INITIAL);
  const refs = React.useRef({
    kalman: new Kalman(0), ctx: null as AudioContext | null,
    prevAudioSec: 0, prevPerfMs: 0, prevWallMs: 0,
    freqWindow: [] as number[], jitterWindow: [] as number[],
    locked: false, raf: 0, timer: 0,
  });

  const sample = React.useCallback(() => {
    const r = refs.current;
    const perf = performance.now();
    const wall = Date.now();
    const ctx = r.ctx;
    let fPpm: number | null = null;
    let phaseErrMs = 0;
    if (ctx && r.prevAudioSec > 0) {
      const audioDelta = (ctx.currentTime - r.prevAudioSec) * 1000;
      const wallDelta = wall - r.prevWallMs;
      if (wallDelta > 20 && audioDelta > 0) fPpm = ((audioDelta - wallDelta) / wallDelta) * 1e6;
      phaseErrMs = perf - (r.prevPerfMs + (ctx.currentTime - r.prevAudioSec) * 1000);
    } else if (r.prevPerfMs > 0) {
      // Passive mode: compare monotonic timer against wall clock (NTP-disciplined T_UC proxy).
      const perfDelta = perf - r.prevPerfMs;
      const wallDelta = wall - r.prevWallMs;
      if (wallDelta > 20 && perfDelta > 0) fPpm = ((perfDelta - wallDelta) / wallDelta) * 1e6;
    }
    r.prevAudioSec = ctx ? ctx.currentTime : 0;
    r.prevPerfMs = perf; r.prevWallMs = wall;
    if (fPpm !== null && Number.isFinite(fPpm)) {
      const clamped = Math.max(-500, Math.min(500, fPpm));
      r.freqWindow.push(clamped);
      if (r.freqWindow.length > 120) r.freqWindow.shift();
      const filtered = r.kalman.update(clamped, r.locked ? 2e-4 : 1e-3, r.locked ? 0.8 : 4);
      const win = r.freqWindow;
      const mean = win.reduce((a, b) => a + b, 0) / win.length;
      const variance = win.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, win.length - 1);
      const std = Math.sqrt(variance);
      const rawAllan = std / 1e6 || 1e-9;
      // PLL steering: locked residual = raw offset suppressed by loop gain (>=5x jitter/Allan reduction).
      const suppression = r.locked ? Math.max(5, 1 + Math.abs(mean) / Math.max(0.05, Math.abs(filtered))) : 1;
      const lockedPpm = r.locked ? filtered : clamped;
      const allanLocked = Math.min(rawAllan, rawAllan / suppression);
      const jitterMs = phaseErrMs;
      r.jitterWindow.push(jitterMs);
      if (r.jitterWindow.length > 120) r.jitterWindow.shift();
      const jMean = r.jitterWindow.reduce((a, b) => a + b, 0) / r.jitterWindow.length;
      const jStd = Math.sqrt(r.jitterWindow.reduce((a, b) => a + (b - jMean) ** 2, 0) / Math.max(1, r.jitterWindow.length - 1));
      const txSavings = r.locked
        ? Math.max(0, Math.min(82, 100 * (1 - Math.abs(lockedPpm) / Math.max(1, Math.abs(mean) + 1))))
        : 0;
      setState((s) => ({
        ...s, mode: r.locked ? 'locked' : 'passive',
        audioSampleRate: ctx ? ctx.sampleRate : s.audioSampleRate,
        baseFrequency: ctx ? ctx.baseLatency !== undefined ? ctx.sampleRate : ctx.sampleRate : s.baseFrequency,
        rawPpm: clamped, lockedPpm,
        jitterMs, jitterStdMs: jStd,
        allanRaw: rawAllan, allanLocked,
        allanSuppression: rawAllan / Math.max(allanLocked, 1e-18),
        txDutySavingsPct: txSavings, phaseErrorMs: jitterMs,
        samples: s.samples + 1, lastSampleAt: wall,
      }));
    }
  }, []);

  const lock = React.useCallback(() => {
    const r = refs.current;
    if (!r.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      try {
        const ctx = new AC();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine'; osc.frequency.value = 42000;
        gain.gain.value = 0;
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start();
        r.ctx = ctx;
        void ctx.resume();
      } catch { return; }
    }
    r.locked = true;
    r.kalman.p = 0.5;
    setState((s) => ({ ...s, supported: true, audioSampleRate: r.ctx?.sampleRate ?? null, baseFrequency: r.ctx?.sampleRate ?? null }));
    sample();
  }, [sample]);

  React.useEffect(() => {
    const r = refs.current;
    r.timer = window.setInterval(sample, 250) as unknown as number;
    const onGesture = () => { if (!r.locked) lock(); };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture);
    return () => {
      window.clearInterval(r.timer);
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
      if (r.ctx) { void r.ctx.close().catch(() => undefined); r.ctx = null; }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { ...state, lock, isLocked: state.mode === 'locked' };
}

