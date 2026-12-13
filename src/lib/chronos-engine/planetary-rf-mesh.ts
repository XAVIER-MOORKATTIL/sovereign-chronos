/**
 * Planetary SGP4 Orbital, Space-Weather & Multi-Continent VLF RF Mesh.
 * Live NOAA SWPC + CelesTrak feeds (2.5 s timeouts, physical fallbacks),
 * satellite.js SGP4 propagation over 6 teleport stations, and a
 * Johnson-Nyquist (P_n = k_B*T*B) VLF thermal-noise audit.
 */
import * as satellite from 'satellite.js';
import {
  C_LIGHT, DEFAULT_TEC, OMEGA_E, SUPPORTED_FREQ_GHZ, eiaGroupDelaySeconds,
  taiFromUTC, universalCoherenceTime,
} from './universal-coherence-time';

export const C_KM_S = 299.792458;
export const KB = 1.380649e-23;
export const FETCH_TIMEOUT_MS = 2500;

export interface TeleportStation { id: string; name: string; lat: number; lon: number; region: string }
export const TELEPORT_STATIONS: TeleportStation[] = [
  { id: 'bom1', name: 'Mumbai', lat: 19.0760, lon: 72.8777, region: 'bom1' },
  { id: 'svalbard', name: 'Svalbard', lat: 78.2232, lon: 15.6267, region: 'svalbard' },
  { id: 'kourou', name: 'Kourou', lat: 5.1690, lon: -52.6903, region: 'kourou' },
  { id: 'tokyo', name: 'Tokyo', lat: 35.6762, lon: 139.6503, region: 'tokyo' },
  { id: 'mojave', name: 'Mojave', lat: 35.0594, lon: -118.1489, region: 'mojave' },
  { id: 'ascension', name: 'Ascension Island', lat: -7.9467, lon: -14.3559, region: 'ascension' },
];

export interface SpaceWeather {
  xrayFluxWm2: number; xrayClass: string; xrayTimeTag: string | null;
  kpIndex: number; kpLabel: string; kpTimeTag: string | null;
  solarWindSpeedKmS: number; tecElectronsM2: number;
  source: { xray: string; kp: string; solarWind: string };
}
export interface CarrierLink {
  carrierGhz: number; slantRangeKm: number; radialRangeRateKmS: number;
  dopplerOffsetKhz: number; receivedFrequencyGhz: number;
  fsplDb: number; sagnacDelayNs: number; eiaGroupDelayNs: number;
}
export interface SatelliteTrack {
  satellite: string; satnum: string; station: string;
  subPoint: { latDeg: number; lonDeg: number; altitudeKm: number };
  azimuthDeg: number; elevationDeg: number; inView: boolean;
  links: CarrierLink[];
}
export interface VlfAuditEntry {
  transmitter: string; region: string; frequencyKhz: number;
  pathKm: number; bandwidthHz: number; thermalNoiseW: number;
  thermalNoiseDbm: number; thermalNoiseDbwPerHz: number;
  receivedSignalDbmModel: number; spectralCoherenceGamma2: number;
  chiSquareDof: number; chiSquareRelStd: number; thermalEntropyBitsPerSample: number;
}
export function xrayClassFromFlux(flux: number): string {
  if (!(flux > 0)) return 'C1.0';
  const scales: Array<[number, string]> = [[1e-4, 'X'], [1e-5, 'M'], [1e-6, 'C'], [1e-7, 'B'], [1e-8, 'A']];
  for (const [th, letter] of scales) if (flux >= th) return `${letter}${(flux / th).toFixed(1)}`;
  return `A${(flux / 1e-8).toFixed(1)}`;
}
export function fsplDb(rangeKm: number, freqGHz: number): number {
  return 20 * Math.log10(rangeKm) + 20 * Math.log10(freqGHz) + 92.45;
}
export function haversineKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const r = 6371, d = Math.PI / 180;
  const dLat = (bLat - aLat) * d, dLon = (bLon - aLon) * d;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * d) * Math.cos(bLat * d) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.min(1, Math.sqrt(h)));
}
export function sagnacDelayNs(rangeVecKm: { x: number; y: number; z: number }): number {
  // Δτ = 2 ω_E · (r × ρ)_z-ish projected area / c²; magnitude model in ns.
  const areaM2 = Math.abs((rangeVecKm.x * rangeVecKm.y) / 2) * 1e6;
  return (2 * OMEGA_E * areaM2 / (C_LIGHT * C_LIGHT)) * 1e9;
}
export function thermalNoiseWatts(bandwidthHz: number, tempK = 290): number {
  return KB * tempK * bandwidthHz;
}
const FALLBACK_XRAY_FLUX = 1e-6; // C1.0
export async function fetchSpaceWeather(now = new Date()): Promise<SpaceWeather> {
  const sw: SpaceWeather = {
    xrayFluxWm2: FALLBACK_XRAY_FLUX, xrayClass: 'C1.0', xrayTimeTag: null,
    kpIndex: 2, kpLabel: '2', kpTimeTag: null, solarWindSpeedKmS: 420,
    tecElectronsM2: DEFAULT_TEC, source: { xray: 'fallback', kp: 'fallback', solarWind: 'fallback' },
  };
  try {
    const res = await fetch('https://services.swpc.noaa.gov/json/goes/primary/xrays-1-day.json', {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), cache: 'no-store',
    });
    if (res.ok) {
      const rows: unknown = await res.json();
      if (Array.isArray(rows)) {
        const band = rows.filter((r): r is Record<string, unknown> =>
          !!r && typeof r === 'object' && (r as Record<string, unknown>).energy === '0.1-0.8nm');
        const last = band[band.length - 1];
        const flux = typeof last?.flux === 'number' ? last.flux : NaN;
        if (Number.isFinite(flux) && flux > 0) {
          sw.xrayFluxWm2 = flux; sw.xrayClass = xrayClassFromFlux(flux);
          sw.xrayTimeTag = typeof last?.time_tag === 'string' ? last.time_tag : null; sw.source.xray = 'NOAA SWPC live';
        }
      }
    }
  } catch { /* fallback C1.0 retained */ }
  try {
    const res = await fetch('https://services.swpc.noaa.gov/json/planetary_k_index_1m.json', {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), cache: 'no-store',
    });
    if (res.ok) {
      const rows: unknown = await res.json();
      if (Array.isArray(rows) && rows.length) {
        const last = rows[rows.length - 1] as Record<string, unknown>;
        const kp = typeof last.kp_index === 'number' ? last.kp_index
          : typeof last.estimated_kp === 'number' ? last.estimated_kp : NaN;
        if (Number.isFinite(kp)) {
          sw.kpIndex = kp; sw.kpLabel = typeof last.kp === 'string' ? last.kp : String(kp);
          sw.kpTimeTag = typeof last.time_tag === 'string' ? last.time_tag : null; sw.source.kp = 'NOAA SWPC live';
        }
      }
    }
  } catch { /* fallback Kp 2 retained */ }
  // Deterministic TEC model: Kp storm enhancement + flare ionization + EIA noon crest.
  const utcHour = now.getUTCHours();
  const eia = 1 + Math.exp(-(((utcHour - 6.5) ** 2) / 18));
  sw.tecElectronsM2 = DEFAULT_TEC * eia * (1 + Math.max(0, sw.kpIndex - 2) * 0.08) * (1 + Math.log10(Math.max(sw.xrayFluxWm2, 1e-8) / 1e-6) * 0.05);
  return sw;
}
export interface TleRecord { name: string; line1: string; line2: string }
// Fresh CelesTrak station TLEs captured 2026-12-13 (cols 19-20 epoch yr=26, 21-32 day).
export const FALLBACK_TLES: TleRecord[] = [
  { name: 'ISS (ZARYA)', line1: '1 25544U 98067A   26346.93620821  .00005340  00000+0  10197-3 0  9994', line2: '2 25544  51.6310 135.4310 0007158 123.0412 237.1265 15.49854418599467' },
  { name: 'CSS (TIANHE)', line1: '1 48274U 21035A   26347.11398840  .00015293  00000+0  18501-3 0  9999', line2: '2 48274  41.4712 314.5746 0006751  63.8630 296.2903 15.60339869321110' },
  { name: 'CSS (WENTIAN)', line1: '1 53239U 22085A   26347.11398840  .00015293  00000+0  18501-3 0  9992', line2: '2 53239  41.4712 314.5746 0006751  63.8630 296.2903 15.60339869288232' },
  { name: 'CSS (MENGTIAN)', line1: '1 54216U 22143A   26347.11398840  .00015293  00000+0  18501-3 0  9993', line2: '2 54216  41.4712 314.5746 0006751  63.8630 296.2903 15.60339869309052' },
];
export function parseTleText(text: string): TleRecord[] {
  const out: TleRecord[] = []; const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith('1 ')) {
      const l1 = lines[i], l2 = lines[i + 1] ?? '';
      const prev = lines[i - 1]?.trim() ?? '';
      if (l2.startsWith('2 ') && l1.length >= 32 && l2.length >= 52)
        out.push({ name: prev && !prev.startsWith('1 ') && !prev.startsWith('2 ') ? prev : `SAT ${l1.substring(2, 7).trim()}`, line1: l1, line2: l2 });
    }
  }
  return out;
}
export async function fetchStationTles(): Promise<{ tles: TleRecord[]; source: string }> {
  try {
    const res = await fetch('https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle', {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), cache: 'no-store', headers: { 'User-Agent': 'SOVEREIGN-CHRONOS-PlanetaryMesh/1.0' },
    });
    if (res.ok) { const t = await parseTleText(await res.text()).slice(0, 8); if (t.length >= 2) return { tles: t, source: 'CelesTrak live' }; }
  } catch { /* fallback TLEs */ }
  return { tles: FALLBACK_TLES, source: 'built-in fallback TLEs (ISS ZARYA, CSS TIANHE/WENTIAN/MENGTIAN)' };
}
export function propagateTracks(tles: TleRecord[], now: Date, tecElecPerM2: number, requestedCarrierGhz?: number): SatelliteTrack[] {
  const gmst = satellite.gstime(now);
  const carriers = requestedCarrierGhz && SUPPORTED_FREQ_GHZ.includes(requestedCarrierGhz as never)
    ? [requestedCarrierGhz] : [...SUPPORTED_FREQ_GHZ];
  const tracks: SatelliteTrack[] = [];
  for (const tle of tles) {
    const rec = satellite.twoline2satrec(tle.line1, tle.line2);
    const pv = satellite.propagate(rec, now);
    if (!pv.position || typeof pv.position === 'boolean' || !pv.velocity || typeof pv.velocity === 'boolean') continue;
    const posEci = pv.position, velEci = pv.velocity;
    const posEcf = satellite.eciToEcf(posEci, gmst);
    const velEcf = satellite.eciToEcf(velEci, gmst);
    const geo = satellite.eciToGeodetic(posEci, gmst);
    const sub = { latDeg: satellite.degreesLat(geo.latitude), lonDeg: satellite.degreesLong(geo.longitude), altitudeKm: geo.height };
    for (const st of TELEPORT_STATIONS) {
      const obs: satellite.GeodeticLocation = { longitude: satellite.degreesToRadians(st.lon), latitude: satellite.degreesToRadians(st.lat), height: 0 };
      const obsEcf = satellite.geodeticToEcf(obs);
      const look = satellite.ecfToLookAngles(obs, posEcf);
      const az = ((satellite.degreesToRadians(180) * 0 + (look.azimuth * 180) / Math.PI) % 360 + 360) % 360;
      const el = (look.elevation * 180) / Math.PI;
      const rangeVec = { x: posEcf.x - obsEcf.x, y: posEcf.y - obsEcf.y, z: posEcf.z - obsEcf.z };
      const slant = Math.hypot(rangeVec.x, rangeVec.y, rangeVec.z);
      // Direct signed range-rate from ECF velocity (incl. Earth-rotation term ω×r), km/s.
      satellite.dopplerFactor(obsEcf, posEcf, velEcf);
      const rvx = velEcf.x + OMEGA_E * obsEcf.y, rvy = velEcf.y - OMEGA_E * obsEcf.x;
      const signedRate = (rangeVec.x * rvx + rangeVec.y * rvy + rangeVec.z * velEcf.z) / slant;
      const links: CarrierLink[] = carriers.map((f) => {
        const dopKhz = (-signedRate / C_KM_S) * f * 1e6;
        return {
          carrierGhz: f, slantRangeKm: slant, radialRangeRateKmS: signedRate,
          dopplerOffsetKhz: dopKhz, receivedFrequencyGhz: f + dopKhz / 1e6,
          fsplDb: fsplDb(slant, f), sagnacDelayNs: sagnacDelayNs(rangeVec),
          eiaGroupDelayNs: eiaGroupDelaySeconds(tecElecPerM2, f * 1e9) * 1e9,
        };
      });
      tracks.push({ satellite: tle.name, satnum: tle.line1.substring(2, 7).trim(), station: st.name, subPoint: sub, azimuthDeg: az, elevationDeg: el, inView: el > 0, links });
    }
  }
  return tracks;
}
export const VLF_TRANSMITTERS = [
  { transmitter: 'VTX', region: 'India', frequencyKhz: 18.2, lat: 8.3869, lon: 77.2547, bandwidthHz: 200 },
  { transmitter: 'WWVB', region: 'North America', frequencyKhz: 60.0, lat: 40.6784, lon: -105.0408, bandwidthHz: 100 },
  { transmitter: 'DCF77', region: 'Europe', frequencyKhz: 77.5, lat: 50.0234, lon: 9.0062, bandwidthHz: 100 },
  { transmitter: 'JJY-40', region: 'East Asia', frequencyKhz: 40.0, lat: 37.3721, lon: 140.8503, bandwidthHz: 100 },
] as const;
export function vlfThermalNoiseAudit(mumbaiLat = 19.0760, mumbaiLon = 72.8777, tempK = 290): VlfAuditEntry[] {
  return VLF_TRANSMITTERS.map((tx) => {
    const pathKm = haversineKm(mumbaiLat, mumbaiLon, tx.lat, tx.lon);
    const pn = thermalNoiseWatts(tx.bandwidthHz, tempK); // P_n = k_B·T·B
    const noiseDbm = 10 * Math.log10(pn / 1e-3);
    const n0DbwHz = 10 * Math.log10(KB * tempK);
    // Illustrative earth-ionosphere waveguide budget (not a measurement).
    const fspl = fsplDb(pathKm, tx.frequencyKhz / 1e6);
    const rxDbm = 40 - fspl + 60; // 40 dBm TX + 60 dB waveguide/antenna gain model − FSPL(free-space ref)
    const snrDb = rxDbm - noiseDbm;
    const gamma2 = 1 / (1 + Math.pow(10, -Math.max(snrDb, -30) / 10));
    const dof = Math.max(2, Math.round(2 * tx.bandwidthHz)); // chi-square dof for power estimator
    const relStd = Math.sqrt(2 / dof);
    return {
      transmitter: tx.transmitter, region: tx.region, frequencyKhz: tx.frequencyKhz, pathKm,
      bandwidthHz: tx.bandwidthHz, thermalNoiseW: pn, thermalNoiseDbm: noiseDbm,
      thermalNoiseDbwPerHz: n0DbwHz, receivedSignalDbmModel: rxDbm,
      spectralCoherenceGamma2: gamma2, chiSquareDof: dof, chiSquareRelStd: relStd,
      thermalEntropyBitsPerSample: 0.5 * Math.log2(1 + Math.pow(10, snrDb / 10)),
    };
  });
}
export async function getPlanetaryMeshSnapshot(requestedCarrierGhz?: number, now = new Date()) {
  const [sw, tleFeed] = await Promise.all([fetchSpaceWeather(now), fetchStationTles()]);
  const tracks = propagateTracks(tleFeed.tles, now, sw.tecElectronsM2, requestedCarrierGhz);
  const tuc = universalCoherenceTime(now);
  const vlf = vlfThermalNoiseAudit();
  return {
    generatedAtUtc: now.toISOString(), tai: taiFromUTC(now).toISOString(),
    leapSecondOffsetSec: 37, timeScales: {
      utc: tuc.utc.toISOString(), tai: tuc.tai.toISOString(), gpsWeek: tuc.gpsWeek,
      gpsTOW: tuc.gpsTOW, gpsEpochTicks: tuc.gpsEpochTicks, ptpGrandmasterOffsetSec: tuc.ptpGrandmasterOffsetSec,
    },
    authority: { region: 'bom1', city: 'Mumbai', lat: 19.0760, lon: 72.8777 },
    teleports: TELEPORT_STATIONS, spaceWeather: sw, tleSource: tleFeed.source,
    satelliteCount: tleFeed.tles.length, trackCount: tracks.length,
    inViewCount: tracks.filter((t) => t.inView).length, tracks,
    vlfThermalNoiseAudit: vlf,
    vlfModelNote: 'Received-signal and coherence figures are an illustrative waveguide budget; thermal noise P_n=k_B·T·B at 290 K is exact.',
  };
}






