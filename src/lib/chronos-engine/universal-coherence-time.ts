/**
 * Universal Coherence Time ($\mathcal{T}_{UC}$) & Mumbai EIA Physics Engine
 * Implements deterministic physics for time scales, GPS ticks, Sagnac delay,
 * EIA group delay, synchrophasor phases, and Allan Deviation profiles.
 */

export const LEAP_SECOND_OFFSET = 37; // TAI = UTC + 37 s
export const GPS_EPOCH_UTC = new Date('1980-01-06T00:00:00Z');
export const C_LIGHT = 299792458;
export const OMEGA_E = 7.2921159e-5; // rad/s Earth rotation

export const MUMBAI = { lat: 19.0760, lon: 72.8777 };
export const SUPPORTED_FREQ_GHZ = [2.2, 12, 28.5] as const;
export const DEFAULT_TEC = 50e16; // electrons/m^2, tropical noon order-of-magnitude

export type TimeScales = {
  tai: Date;
  utc: Date;
  gpsWeek: number;
  gpsTOW: number; // seconds into week
  gpsEpochTicks: number; // ms since 1980-01-06
  ptpGrandmasterOffsetSec: number;
};

export function taiFromUTC(utc: Date): Date {
  // TAI = UTC + 37 s (leap-second offset per specification)
  return new Date(utc.getTime() + LEAP_SECOND_OFFSET * 1000);
}

export function utcFromTAI(tai: Date): Date {
  return new Date(tai.getTime() - LEAP_SECOND_OFFSET * 1000);
}

export function gpsEpochTicks(date: Date = new Date()): number {
  return date.getTime() - GPS_EPOCH_UTC.getTime();
}

export function gpsWeekAndTOW(date: Date = new Date()) {
  const sec = gpsEpochTicks(date) / 1000;
  const gpsWeek = Math.floor(sec / (7 * 24 * 3600));
  const tow = sec - gpsWeek * 7 * 24 * 3600;
  return { gpsWeek, tow, gpsTOW: tow };
}

// IEEE 1588v2 PTP: grandmaster offset (s) relative to TAI/UTC. Default 0 = locked.
export function ieee1588v2PtpGrandmasterOffset(offsetSec = 0): number {
  return offsetSec;
}
export const ptpGrandmasterOffset = ieee1588v2PtpGrandmasterOffset;

// Sagnac: Δτ = 2 ω_E · A / c^2.  A is effective vector area (m^2); use dot with OMEGA_E magnitude if scalar area projected.
export function sagnacDelaySeconds(areaM2: number, omegaE = OMEGA_E): number {
  return (2 * omegaE * areaM2) / (C_LIGHT * C_LIGHT);
}

// EIA: Δτ_iono = 40.3·TEC / (c·f_c^2). TEC in electrons/m^2, f in Hz.
export function eiaGroupDelaySeconds(tecElecPerM2: number, fcHz: number): number {
  if (fcHz <= 0) return 0;
  return (40.3 * tecElecPerM2) / (C_LIGHT * fcHz * fcHz);
}

export function eiaDelayAtGHz(freqGHz: number, tecElecPerM2 = DEFAULT_TEC): number {
  return eiaGroupDelaySeconds(tecElecPerM2, freqGHz * 1e9);
}

export function eiaProfileMumbai(tecElecPerM2 = DEFAULT_TEC) {
  return {
    location: MUMBAI,
    delaysNs: Object.fromEntries(
      SUPPORTED_FREQ_GHZ.map((f) => [f, eiaDelayAtGHz(f, tecElecPerM2) * 1e9]),
    ),
  };
}

// Power-grid synchrophasor phase: 50 Hz (India/EU) vs 60 Hz (North America)
export function synchrophasorPhaseRadians(freqHz: 50 | 60, tSec: number): number {
  const p = (2 * Math.PI * freqHz * tSec) % (2 * Math.PI);
  return p < 0 ? p + 2 * Math.PI : p;
}
export function synchrophasorPhaseForGrid(freqHz: number, tSec = 0) {
  const isEUIN = freqHz === 50;
  return {
    grid: isEUIN ? 'IN-EU-50Hz' : freqHz === 60 ? 'NA-60Hz' : 'UNKNOWN',
    freqHz,
    phaseRad: synchrophasorPhaseRadians(isEUIN ? 50 : 60, tSec),
  };
}

export type ClockType = 'cesium' | 'rubidium' | 'ocxo';
export const ALLAN_COEFF: Record<ClockType, number> = { cesium: 1e-12, rubidium: 3e-11, ocxo: 1e-9 };

// σ_y(τ) = coeff / sqrt(τ) white-frequency-noise floor (deterministic profile)
export function allanDeviation(tauSec: number, clock: ClockType): number {
  const tau = Math.max(1e-3, tauSec);
  return ALLAN_COEFF[clock] / Math.sqrt(tau);
}
export function allanDeviationProfile(clock: ClockType, taus: number[]): number[] {
  return taus.map((t) => allanDeviation(t, clock));
}
export function allanProfiles(taus = [1, 10, 100, 1000]) {
  return [
    { clock: 'cesium' as ClockType, sigma: allanDeviationProfile('cesium', taus) },
    { clock: 'rubidium' as ClockType, sigma: allanDeviationProfile('rubidium', taus) },
    { clock: 'ocxo' as ClockType, sigma: allanDeviationProfile('ocxo', taus) },
  ];
}

export function universalCoherenceTime(now: Date = new Date(), ptpOffsetSec = 0): TimeScales {
  const tai = taiFromUTC(now);
  const { gpsWeek, tow } = gpsWeekAndTOW(now);
  return {
    tai,
    utc: now,
    gpsWeek,
    gpsTOW: tow,
    gpsEpochTicks: gpsEpochTicks(now),
    ptpGrandmasterOffsetSec: ieee1588v2PtpGrandmasterOffset(ptpOffsetSec),
  };
}
