export interface TimeScales {
  utc: string; tai: string; gpsWeek: number; gpsTOW: number;
  gpsEpochTicks?: number; ptpGrandmasterOffsetSec?: number;
}
export interface CarrierLink {
  carrierGhz: number; slantRangeKm: number; radialRangeRateKmS: number;
  dopplerOffsetKhz: number; receivedFrequencyGhz: number; fsplDb: number;
  sagnacDelayNs: number; eiaGroupDelayNs: number;
}
export interface SatelliteTrack {
  satellite: string; satnum: string; station: string;
  subPoint: { latDeg: number; lonDeg: number; altitudeKm: number };
  azimuthDeg: number; elevationDeg: number; inView: boolean; links: CarrierLink[];
}
export interface VlfEntry {
  transmitter: string; region: string; frequencyKhz: number; pathKm: number;
  bandwidthHz: number; thermalNoiseW: number; thermalNoiseDbm: number;
  thermalNoiseDbwPerHz: number; receivedSignalDbmModel: number;
  spectralCoherenceGamma2: number; chiSquareDof: number; chiSquareRelStd: number;
  thermalEntropyBitsPerSample: number;
}
export interface PlanetaryMesh {
  generatedAtUtc: string; tai: string; leapSecondOffsetSec: number; timeScales: TimeScales;
  authority: { region: string; city: string; lat: number; lon: number };
  teleports: { id: string; name: string; lat: number; lon: number; region: string }[];
  spaceWeather: {
    xrayFluxWm2: number; xrayClass: string; xrayTimeTag: string | null;
    kpIndex: number; kpLabel: string; kpTimeTag: string | null;
    solarWindSpeedKmS: number; tecElectronsM2: number;
    source: { xray: string; kp: string; solarWind: string };
  };
  tleSource: string; satelliteCount: number; trackCount: number; inViewCount: number;
  tracks: SatelliteTrack[]; vlfThermalNoiseAudit: VlfEntry[]; vlfModelNote: string;
  requestedStation: string; stationKnown: boolean; requestedCarrierGhz: number | null;
  supportedCarriersGhz: number[]; highlightedStationTracks: SatelliteTrack[];
  sensors?: {
    satnogs?: { observations?: { id: string | number | null; stationId: string | null; stationName: string | null; frequencyHz: number | null; status: string | null; start: string | null }[]; source?: string };
    usgs?: { events?: unknown[]; deltaTecSeis?: number; groupDelayNs?: number; source?: string };
    backbone?: { rttMs?: number | null; dateHeader?: string | null; backboneSkewMs?: number | null; source?: string };
    timestamp?: string;
  };
}
export interface ConstellationPoint { symbolIndex: number; I: number; Q: number; bitLabel: string }
export interface DspAnalysis {
  ok: boolean; generatedAtUtc: string; region: string; station: string;
  modulation: string; carrierGhz: number; supportedModulations: string[]; supportedCarriersGhz: number[];
  linkBudget: {
    carrierGhz: number; rangeKm: number; bandwidthHz: number; snrDb: number; snrLin: number;
    freeSpacePathLossDb: number; receivedPowerDbm: number; thermalNoiseDbm: number;
    eiaGroupDelayNs: number; sagnacDelayNs: number; tecElectronsM2: number;
    station: { id: string; name: string; lat: number; lon: number; region: string };
    [k: string]: unknown;
  };
  shannon: { bandwidthHz: number; snrDb: number; snrLin: number; capacityBps: number; capacityBitsPerSymbol: number; spectralEfficiencyMaxBpsHz: number };
  throughput: {
    selectedCodeRate: number; selectedEbN0Db: number; achievableRateBps: number;
    shannonCapacityBps: number; shannonUtilization: number; shannonViolations: number;
    symbolRateBaud: number; txDutyCycle: number; txBurstReductionPct: number;
    ber: number; evmRmsPct: number; spectralEfficiencyBpsHz: number;
  };
  ber: number; evmRmsPct: number; evmRms: number;
  dpd: { acprBeforeDb: number; acprAfterDb: number; acprSuppressionDb: number; eerDb: number; dpdGainDb: number; paBackoffDb: number; spectralRegrowthLinear: number };
  fecDutyCycle: { dutyCycle: number; txBurstReductionPct: number; wakeBurstReductionPct: number; codeRate: number };
  constellationPoints: ConstellationPoint[];
  psdBins: { binIndex: number; frequencyOffsetMHz: number; psdDbmPerHz: number; powerDbm: number }[];
  timeScales: TimeScales; shannonViolations: number;
}
export interface TrapResult { trap: number; name: string; passed: boolean; checks: Record<string, unknown>; error?: string }
export interface GauntletResult {
  ok: boolean; status: string; region: string; generatedAtUtc: string; durationMs: number;
  timeScales: TimeScales; trapCount: number; passedCount: number; failedCount: number;
  allPassed: boolean; traps: TrapResult[];
  summary: { trap: number; name: string; passed: boolean; error?: string }[];
}
export interface StormResult {
  ok: boolean; persisted: boolean; persistenceError?: string; region: string;
  scenario: string; switchingMs: number; droppedFrames: number;
  fromStation: { id: string; name: string; lat: number; lon: number };
  toStation: { id: string; name: string; lat: number; lon: number };
  fromRegion: string; toRegion: string; corridor: string;
  modulationBefore: string; modulationAfter: string; clockMode: string;
  holdoverEngaged: boolean; holdoverDriftPsPerHour: number;
  triggeredAtUtc: string; tai: string; gpsWeek: number; gpsTOW: number; reason: string;
}
export interface SpectrumResult {
  ok: boolean; persisted: boolean; persistence: string; persistenceError?: string;
  attempted: number; allocated: number; collisions: number; cleanup: boolean;
  deletedCount: number; reservedBlockCount: number; inMemoryLedgerSize: number;
  leases: {
    leaseId: string; nodeId: string; stationId: string; stationName: string; bandGhz: number;
    resourceBlockId: string; blockIndex: number; hlcTimestamp: string;
    hlc: { physicalMs: number; logicalCounter: number; nodeId: string; hlcString: string; utcIso: string; taiIso: string };
    createdAt: string;
  }[];
  firstHlc: string | null; lastHlc: string | null; timeScales: TimeScales;
  generatedAtUtc: string; region: string;
}
export interface BeaconResult {
  ok: boolean; persisted: boolean; persistenceError?: string;
  beacon: {
    trigger: string; region: string; city: string; latitudeDeg: number; longitudeDeg: number;
    timestamp: string; tai: string; leapSecondOffsetSec: number; gpsWeek: number; gpsTOW: number;
    gpsEpochTicks: number; eiaGroupDelayNs: Record<string, number>; coherenceReceiptSha256: string;
  };
  coherenceReceiptSha256: string; totalAutonomousBroadcastsLogged: number | null;
  discoveryReadiness: { status: string; manifests: string[]; telemetry: string };
}
export const fmt = (n: number, d = 2) =>
  Number.isFinite(n) ? n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—';
export const fmtInt = (n: number) => (Number.isFinite(n) ? Math.round(n).toLocaleString('en-US') : '—');
export const fmtSci = (n: number) => {
  if (!Number.isFinite(n)) return '—';
  if (n === 0) return '0';
  const e = Math.floor(Math.log10(Math.abs(n)));
  return `${(n / Math.pow(10, e)).toFixed(2)}e${e}`;
};
export const fmtRate = (bps: number) =>
  bps >= 1e9 ? `${(bps / 1e9).toFixed(2)} Gbps` : bps >= 1e6 ? `${(bps / 1e6).toFixed(1)} Mbps` : bps >= 1e3 ? `${(bps / 1e3).toFixed(0)} kbps` : `${bps.toFixed(0)} bps`;
export const panelCls = 'rounded-xl border border-cyan-500/20 bg-slate-900/70 backdrop-blur p-4 shadow-[0_0_24px_rgba(34,211,238,0.06)]';
export const labelCls = 'text-[10px] uppercase tracking-[0.18em] text-cyan-300/70';

