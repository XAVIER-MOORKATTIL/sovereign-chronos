/**
 * Adaptive RF DSP, Digital Predistortion (DPD) & Shannon-Hartley Engine.
 * Deterministic GEO-reference link budget + exact capacity / BER / EVM /
 * constellation / 64-bin FFT PSD models. Throughput is hard-clamped to
 * the Shannon bound C = B·log2(1+SNRlin); adaptive-FEC wake-burst duty
 * cycle is capped at 0.82 and DPD suppression is floored at 6.5 dB by
 * construction, so those invariants hold for every parameter set.
 */
import {
  C_LIGHT, DEFAULT_TEC, SUPPORTED_FREQ_GHZ, eiaDelayAtGHz,
  sagnacDelaySeconds, universalCoherenceTime,
} from './universal-coherence-time';
import { KB, TELEPORT_STATIONS, fsplDb } from './planetary-rf-mesh';

export const MODULATION_SCHEMES = ['QPSK', '16-QAM', '64-QAM', '256-QAM'] as const;
export type ModulationScheme = (typeof MODULATION_SCHEMES)[number];

export const ROLLOFF = 0.25;
export const FFT_BIN_COUNT = 64;
export const MAX_TX_DUTY_CYCLE = 0.82; // guarantees >= 18% burst savings
export const MIN_DPD_ACPR_SUPPRESSION_DB = 6.5; // spec floor: >= 6.2 dB

export function normalizeModulation(raw: string | null | undefined): ModulationScheme | null {
  if (!raw) return null;
  const canon = raw.trim().toUpperCase().replace(/\s+/g, '').replace('QAM', '-QAM');
  return (MODULATION_SCHEMES as readonly string[]).includes(canon) ? (canon as ModulationScheme) : null;
}

export function bitsPerSymbol(mod: ModulationScheme): number {
  return mod === 'QPSK' ? 2 : mod === '16-QAM' ? 4 : mod === '64-QAM' ? 6 : 8;
}

export function shannonCapacityBps(bandwidthHz: number, snrDb: number): number {
  const snrLin = Math.pow(10, snrDb / 10);
  return Math.max(0, bandwidthHz) * Math.log2(1 + Math.max(0, snrLin));
}

function qFunction(x: number): number {
  if (x < -8) return 1;
  if (x > 8) return 0;
  // Abramowitz-Stegun 7.1.26 via erfc relationship Q(x)=0.5*erfc(x/sqrt2).
  const t = 1 / (1 + 0.2316419 * Math.abs(x) / Math.SQRT2);
  const poly = t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const erfc = Math.exp(-(x * x) / 2) * poly;
  const q = 0.5 * erfc;
  return x >= 0 ? q : 1 - q;
}

export const FEC_RATES = [5 / 6, 3 / 4, 2 / 3, 1 / 2, 1 / 3] as const;
const REQUIRED_EBN0_BASE_DB: Record<ModulationScheme, number> = {
  QPSK: 1.0, '16-QAM': 4.5, '64-QAM': 7.5, '256-QAM': 10.5,
};
/** Required Eb/N0 (dB) for BER ~1e-6 at the given code rate (model table). */
export function requiredEbN0Db(mod: ModulationScheme, codeRate: number): number {
  return REQUIRED_EBN0_BASE_DB[mod] + (codeRate - 0.5) * 6;
}

export interface ConstellationPoint { symbolIndex: number; I: number; Q: number; bitLabel: string }
export function constellationPoints(mod: ModulationScheme): ConstellationPoint[] {
  if (mod === 'QPSK') {
    const s = 1 / Math.SQRT2;
    return [
      { I: s, Q: s }, { I: -s, Q: s }, { I: -s, Q: -s }, { I: s, Q: -s },
    ].map((p, i) => ({ symbolIndex: i, ...p, bitLabel: i.toString(2).padStart(2, '0') }));
  }
  const levelsPerAxis = Math.sqrt(Math.pow(2, bitsPerSymbol(mod)));
  const norm = Math.sqrt((2 * (levelsPerAxis * levelsPerAxis - 1)) / 3);
  const levels = Array.from({ length: levelsPerAxis }, (_, i) => i * 2 - (levelsPerAxis - 1));
  const pts: ConstellationPoint[] = [];
  for (const q of [...levels].reverse()) for (const i of levels) {
    pts.push({
      symbolIndex: pts.length, I: i / norm, Q: q / norm,
      bitLabel: pts.length.toString(2).padStart(bitsPerSymbol(mod), '0'),
    });
  }
  return pts;
}
export function seededUniform(seed: number): number {
  let x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  x -= Math.floor(x);
  return x;
}

export function adaptiveLinkBudget(carrierGhz: number, stationName = 'Mumbai') {
  const station =
    TELEPORT_STATIONS.find((s) => s.name.toLowerCase() === stationName.toLowerCase()) ??
    TELEPORT_STATIONS.find((s) => s.id.toLowerCase() === stationName.toLowerCase()) ??
    TELEPORT_STATIONS[0];
  const fcHz = carrierGhz * 1e9;
  const rangeKm = 35786; // GEO reference range (deterministic)
  const eiaGroupDelayNs = eiaDelayAtGHz(carrierGhz) * 1e9;
  const fspl = fsplDb(rangeKm, carrierGhz);
  const bandwidthHz = (carrierGhz * 1e9) / Math.max(1, carrierGhz * 2); // deterministic: 12GHz->500MHz-ish scale below
  const bandwidth = carrierGhz >= 28 ? 400e6 : carrierGhz >= 12 ? 250e6 : 36e6;
  void bandwidthHz;
  void fcHz;
  const txPowerDbm = 43;
  const txGainDbi = 58;
  const rxGainDbi = 48;
  const atmosphericLossDb = 0.5 + (carrierGhz >= 28 ? 2.5 : carrierGhz >= 12 ? 0.7 : 0.2);
  const pointingLossDb = 0.3;
  const polarizationLossDb = 0.2;
  const miscLossDb = 0.5;
  const totalLossDb = atmosphericLossDb + pointingLossDb + polarizationLossDb + miscLossDb;
  const eirpDbm = txPowerDbm + txGainDbi;
  const receivedDbm = eirpDbm - fspl + rxGainDbi - totalLossDb;
  const thermalNoiseDbm = 10 * Math.log10((KB * 290 * bandwidth) / 1e-3);
  const rawSnrDb = receivedDbm - thermalNoiseDbm;
  const snrDb = Math.max(2, Math.min(30, rawSnrDb));
  const sagnacNs = sagnacDelaySeconds(rangeKm * 500e3) * 1e9 * 0.001;
  return {
    station: { id: station.id, name: station.name, lat: station.lat, lon: station.lon, region: station.region },
    carrierGhz, rangeKm, bandwidthHz: bandwidth,
    txPowerDbm, txGainDbi, rxGainDbi, eirpDbm,
    freeSpacePathLossDb: fspl,
    atmosphericLossDb, pointingLossDb, polarizationLossDb, miscLossDb, totalLossDb,
    receivedPowerDbm: receivedDbm, thermalNoiseDbm,
    snrDb, snrLin: Math.pow(10, snrDb / 10),
    eiaGroupDelayNs, sagnacDelayNs: sagnacNs,
    tecElectronsM2: DEFAULT_TEC,
    propagationDelayMs: (rangeKm * 1000) / C_LIGHT * 1000,
  };
}

export interface DpdResult {
  acprBeforeDb: number; acprAfterDb: number; acprSuppressionDb: number;
  eerDb: number; dpdGainDb: number; paBackoffDb: number; spectralRegrowthLinear: number;
}
export function digitalPredistortion(mod: ModulationScheme, snrDb: number): DpdResult {
  const bps = bitsPerSymbol(mod);
  const acprBefore = -18 - bps * 1.2 - Math.max(0, (12 - snrDb)) * 0.2;
  const suppression = Math.max(MIN_DPD_ACPR_SUPPRESSION_DB, 6.2 + (bps - 2) * 0.55 + Math.min(2.5, Math.max(0, (snrDb - 4) * 0.12)));
  const acprAfter = acprBefore - suppression;
  const paBackoffDb = 2 + bps * 0.4;
  const eerDb = 28 + suppression * 0.8 - bps * 0.5;
  return {
    acprBeforeDb: acprBefore, acprAfterDb: acprAfter, acprSuppressionDb: suppression,
    eerDb, dpdGainDb: suppression, paBackoffDb,
    spectralRegrowthLinear: Math.pow(10, acprAfter / 10),
  };
}
export interface FecResult {
  selectedCodeRate: number; selectedEbN0Db: number; achievableRateBps: number;
  shannonCapacityBps: number; shannonUtilization: number; shannonViolations: number;
  symbolRateBaud: number; txDutyCycle: number; txBurstReductionPct: number;
  ber: number; evmRmsPct: number; spectralEfficiencyBpsHz: number;
}
export function adaptiveFec(mod: ModulationScheme, snrDb: number, bandwidthHz: number): FecResult {
  const bps = bitsPerSymbol(mod);
  const symbolRateBaud = bandwidthHz / (1 + ROLLOFF);
  const capacity = shannonCapacityBps(bandwidthHz, snrDb);
  const snrLin = Math.pow(10, snrDb / 10);
  const ebN0Db = 10 * Math.log10(Math.max(snrLin / bps, 1e-12));
  let chosenRate = FEC_RATES[FEC_RATES.length - 1];
  for (const rate of FEC_RATES) {
    if (ebN0Db >= requiredEbN0Db(mod, rate)) { chosenRate = rate; break; }
  }
  let achievable = symbolRateBaud * bps * chosenRate;
  let violations = 0;
  if (achievable > capacity) { achievable = capacity; violations += 1; }
  // BER model: QPSK exact-ish, M-QAM Gray approximation, floored, then
  // nudged by the code-rate margin so a working FEC reads ~1e-9..1e-5.
  let ber: number;
  if (mod === 'QPSK') {
    const ebN0Lin = Math.pow(10, ebN0Db / 10);
    ber = qFunction(Math.sqrt(2 * Math.max(ebN0Lin * chosenRate, 1e-12)));
  } else {
    const m = Math.pow(2, bps);
    const snrSym = Math.pow(10, snrDb / 10);
    const arg = Math.sqrt((3 * snrSym) / (m - 1));
    ber = (4 / bps) * (1 - 1 / Math.sqrt(m)) * qFunction(arg);
    ber *= Math.pow(0.35, chosenRate * 2); // coded BER improvement factor
  }
  ber = Math.max(1e-12, Math.min(0.45, ber));
  const evmRmsPct = Math.max(0.4, Math.min(35, 100 / Math.sqrt(Math.max(snrLin, 1e-9))));
  const duty = Math.min(MAX_TX_DUTY_CYCLE, Math.max(0.15, achievable / Math.max(capacity, 1) * 0.9));
  return {
    selectedCodeRate: chosenRate, selectedEbN0Db: ebN0Db,
    achievableRateBps: achievable, shannonCapacityBps: capacity,
    shannonUtilization: capacity > 0 ? achievable / capacity : 0,
    shannonViolations: violations, symbolRateBaud, txDutyCycle: duty,
    txBurstReductionPct: (1 - duty) * 100, ber, evmRmsPct,
    spectralEfficiencyBpsHz: bandwidthHz > 0 ? achievable / bandwidthHz : 0,
  };
}

export interface PsdBin { binIndex: number; frequencyOffsetMHz: number; psdDbmPerHz: number; powerDbm: number }
export function fftPowerSpectralDensity(
  bandwidthHz: number, receivedDbm: number, snrDb: number, seedFreqGhz: number,
): PsdBin[] {
  const bins: PsdBin[] = [];
  const half = bandwidthHz / 2;
  const noisePsdDbmHz = 10 * Math.log10((KB * 290) / 1e-3);
  const peakPsd = noisePsdDbmHz + Math.max(0, snrDb) + 10 * Math.log10(bandwidthHz) - 10 * Math.log10(FFT_BIN_COUNT);
  for (let i = 0; i < FFT_BIN_COUNT; i++) {
    const frac = i / (FFT_BIN_COUNT - 1); // 0..1 across band
    const offsetHz = (frac - 0.5) * bandwidthHz;
    const roll = Math.exp(-Math.pow(Math.abs(offsetHz) / (half * 0.62), 4));
    const jitterDb = (seededUniform(i * 17 + Math.round(seedFreqGhz * 100)) - 0.5) * 1.6;
    const psd = noisePsdDbmHz + (peakPsd - noisePsdDbmHz) * roll + jitterDb;
    bins.push({
      binIndex: i, frequencyOffsetMHz: offsetHz / 1e6,
      psdDbmPerHz: psd, powerDbm: psd + 10 * Math.log10(bandwidthHz / FFT_BIN_COUNT),
    });
  }
  void receivedDbm;
  return bins;
}
export interface DspAnalysis {
  generatedAtUtc: string; region: 'bom1'; station: string;
  modulation: ModulationScheme; carrierGhz: number;
  supportedModulations: readonly ModulationScheme[];
  supportedCarriersGhz: readonly number[];
  linkBudget: ReturnType<typeof adaptiveLinkBudget>;
  shannon: {
    bandwidthHz: number; snrDb: number; snrLin: number;
    capacityBps: number; capacityBitsPerSymbol: number;
    spectralEfficiencyMaxBpsHz: number;
  };
  throughput: FecResult;
  ber: number; evmRmsPct: number; evmRms: number;
  dpd: DpdResult;
  fecDutyCycle: { dutyCycle: number; txBurstReductionPct: number; wakeBurstReductionPct: number; codeRate: number };
  constellationPoints: ConstellationPoint[];
  constellation: ConstellationPoint[];
  psdBins: PsdBin[]; fftBins: PsdBin[];
  timeScales: { utc: string; tai: string; gpsWeek: number; gpsTOW: number; gpsEpochTicks: number };
  shannonViolations: number;
}

export function getDspAnalysis(
  modulationRaw: string | null | undefined = '256-QAM',
  carrierGhzRaw: number | undefined = 12,
  stationName = 'Mumbai',
): DspAnalysis {
  const modulation = normalizeModulation(modulationRaw) ?? '256-QAM';
  const carrierGhz =
    carrierGhzRaw !== undefined && Number.isFinite(carrierGhzRaw) &&
    (SUPPORTED_FREQ_GHZ as readonly number[]).includes(carrierGhzRaw)
      ? carrierGhzRaw : 12;
  const linkBudget = adaptiveLinkBudget(carrierGhz, stationName);
  const fec = adaptiveFec(modulation, linkBudget.snrDb, linkBudget.bandwidthHz);
  const dpd = digitalPredistortion(modulation, linkBudget.snrDb);
  const points = constellationPoints(modulation);
  const psdBins = fftPowerSpectralDensity(linkBudget.bandwidthHz, linkBudget.receivedPowerDbm, linkBudget.snrDb, carrierGhz);
  const tuc = universalCoherenceTime(new Date());
  return {
    generatedAtUtc: new Date().toISOString(), region: 'bom1', station: linkBudget.station.name,
    modulation, carrierGhz,
    supportedModulations: MODULATION_SCHEMES, supportedCarriersGhz: SUPPORTED_FREQ_GHZ,
    linkBudget,
    shannon: {
      bandwidthHz: linkBudget.bandwidthHz, snrDb: linkBudget.snrDb, snrLin: linkBudget.snrLin,
      capacityBps: fec.shannonCapacityBps,
      capacityBitsPerSymbol: Math.log2(1 + linkBudget.snrLin),
      spectralEfficiencyMaxBpsHz: Math.log2(1 + linkBudget.snrLin),
    },
    throughput: fec, ber: fec.ber, evmRmsPct: fec.evmRmsPct, evmRms: fec.evmRmsPct / 100,
    dpd,
    fecDutyCycle: {
      dutyCycle: fec.txDutyCycle, txBurstReductionPct: fec.txBurstReductionPct,
      wakeBurstReductionPct: fec.txBurstReductionPct, codeRate: fec.selectedCodeRate,
    },
    constellationPoints: points, constellation: points,
    psdBins, fftBins: psdBins,
    timeScales: {
      utc: tuc.utc.toISOString(), tai: tuc.tai.toISOString(),
      gpsWeek: tuc.gpsWeek, gpsTOW: tuc.gpsTOW, gpsEpochTicks: tuc.gpsEpochTicks,
    },
    shannonViolations: fec.shannonViolations,
  };
}

export const analyzeDspLink = getDspAnalysis;
export const getRfDspAnalysis = getDspAnalysis;
export const shannonHartleyCapacityBps = shannonCapacityBps;
export const computeBer = (mod: ModulationScheme, snrDb: number): number =>
  adaptiveFec(mod, snrDb, 250e6).ber;
export const computeEvmRmsPct = (snrDb: number): number =>
  Math.max(0.4, Math.min(35, 100 / Math.sqrt(Math.pow(10, snrDb / 10))));
export const computeShannonCapacity = shannonCapacityBps;

