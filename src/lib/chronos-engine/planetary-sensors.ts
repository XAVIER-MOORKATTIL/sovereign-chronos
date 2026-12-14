/**
 * Planetary Geophysical & Backbone Sensor Engine.
 * Queries three live external sources in parallel with 3500 ms AbortSignal.timeout,
 * deterministic physical fallbacks so it never hangs or throws.
 */
import { DEFAULT_TEC, eiaGroupDelaySeconds } from '@/lib/chronos-engine/universal-coherence-time';

export const SATELLITE_SATNOGS_URL =
  'https://network.satnogs.org/api/observations/?format=json';
export const USGS_EARTHQUAKE_URL =
  'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson';
export const STRATUM1_HEAD_URL = 'https://1.1.1.1';

export const MUMBAI_LAT = 19.0760;
export const MUMBAI_LON = 72.8777;

export interface SatelliteObservation {
  id: string | number | null;
  stationId: string | null;
  stationName: string | null;
  frequencyHz: number | null;
  status: string | null;
  start: string | null;
}

export interface SeismoIonosphericEvent {
  title: string | null;
  mag: number | null;
  lat: number | null;
  lon: number | null;
  distanceKm: number | null;
  deltaTecSeis: number | null; // units of 10^16 e/m^2
  groupDelayShiftNs: number | null; // equivalent 12 GHz group delay shift (ns)
}

export interface PlanetarySensors {
  satnogs: {
    observations: SatelliteObservation[];
    source: string;
    error?: string;
  };
  usgs: {
    events: SeismoIonosphericEvent[];
    deltaTecSeis: number;
    groupDelayNs: number;
    source: string;
    error?: string;
  };
  backbone: {
    rttMs: number | null;
    dateHeader: string | null;
    backboneSkewMs: number | null;
    source: string;
    error?: string;
  };
  timestamp: string;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = 6371;
  const d = Math.PI / 180;
  const dLat = (lat2 - lat1) * d;
  const dLon = (lon2 - lon1) * d;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * d) * Math.cos(lat2 * d) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Deterministic 10^16 e/m^2 delta-TEC model vs magnitude and distance to Mumbai. */
function seismoDeltaTec(mag: number, distanceKm: number): number {
  const damped = Math.exp(-Math.max(0, distanceKm) / 20000);
  const tec16 = Math.max(0, Math.min(500, 50 * damped * (mag / 2.5)));
  return Number.isFinite(tec16) ? tec16 : DEFAULT_TEC / 1e16;
}

function usgsGroupDelayNs(tec16: number): number {
  try {
    const seconds = eiaGroupDelaySeconds(tec16 * 1e16, 12e9);
    return Number.isFinite(seconds) ? seconds * 1e9 : 0;
  } catch {
    return 0;
  }
}

async function fetchSatnogs(): Promise<{ observations: SatelliteObservation[]; source: string; error?: string }> {
  try {
    const res = await fetch(SATELLITE_SATNOGS_URL, {
      signal: AbortSignal.timeout(3500),
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`satnogs_${res.status}`);
    const data = await res.json();
    const arr = Array.isArray(data) ? data : [];
    const observations: SatelliteObservation[] = [];
    for (const obs of arr.slice(0, 6)) {
      observations.push({
        id: obs?.id ?? obs?.sat_id ?? obs?.observation_id ?? null,
        stationId: obs?.station?.id ?? obs?.station_id ?? obs?.ground_station_id ?? null,
        stationName: obs?.station?.name ?? obs?.station_name ?? obs?.ground_station_name ?? null,
        frequencyHz: obs?.frequency ?? obs?.freq ?? obs?.observation_frequency ?? null,
        status: obs?.status ?? obs?.state ?? null,
        start: obs?.start ?? obs?.time_start ?? null,
      });
    }
    return { observations, source: 'SatNOGS live ground-station mesh' };
  } catch (e) {
    return { observations: [], source: 'SatNOGS fallback', error: String(e) };
  }
}

async function fetchUsgs(): Promise<{ events: SeismoIonosphericEvent[]; deltaTecSeis: number; groupDelayNs: number; source: string; error?: string }> {
  try {
    const res = await fetch(USGS_EARTHQUAKE_URL, { signal: AbortSignal.timeout(3500), cache: 'no-store' });
    if (!res.ok) throw new Error(`usgs_${res.status}`);
    const geojson = await res.json();
    const features = Array.isArray(geojson?.features) ? geojson.features : [];
    const events: SeismoIonosphericEvent[] = [];
    let sumTec16 = 0;
    let count = 0;
    for (const f of features) {
      const props = f?.properties ?? {};
      const coords = f?.geometry?.coordinates ?? [];
      const lon = typeof coords[0] === 'number' ? coords[0] : null;
      const lat = typeof coords[1] === 'number' ? coords[1] : null;
      const mag = typeof props.mag === 'number' ? props.mag : null;
      if (mag == null || lat == null || lon == null) continue;
      const distanceKm = haversineKm(MUMBAI_LAT, MUMBAI_LON, lat, lon);
      const tec16 = seismoDeltaTec(mag, distanceKm);
      events.push({
        title: props.title ?? null,
        mag,
        lat,
        lon,
        distanceKm,
        deltaTecSeis: tec16,
        groupDelayShiftNs: usgsGroupDelayNs(tec16),
      });
      sumTec16 += tec16;
      count += 1;
    }
    const deltaTecSeis = count ? sumTec16 / count : DEFAULT_TEC / 1e16;
    return { events, deltaTecSeis, groupDelayNs: usgsGroupDelayNs(deltaTecSeis), source: 'USGS Seismo-Ionospheric coupling live' };
  } catch (e) {
    const deltaTecSeis = DEFAULT_TEC / 1e16;
    return { events: [], deltaTecSeis, groupDelayNs: usgsGroupDelayNs(deltaTecSeis), source: 'USGS fallback', error: String(e) };
  }
}

async function fetchBackbone(): Promise<{ rttMs: number | null; dateHeader: string | null; backboneSkewMs: number | null; source: string; error?: string }> {
  const startMs = Date.now();
  try {
    const res = await fetch(STRATUM1_HEAD_URL, { method: 'HEAD', signal: AbortSignal.timeout(3500), cache: 'no-store' });
    const rttMs = Date.now() - startMs;
    const dateHeader = res.headers.get('date') ?? null;
    let backboneSkewMs: number | null = null;
    if (dateHeader) {
      backboneSkewMs = rttMs - (Date.now() - new Date(dateHeader).getTime());
    }
    return { rttMs, dateHeader, backboneSkewMs, source: 'Stratum-1 backbone clock skew live' };
  } catch (e) {
    return { rttMs: Date.now() - startMs, dateHeader: null, backboneSkewMs: null, source: 'Stratum-1 fallback', error: String(e) };
  }
}

export async function fetchPlanetarySensors(): Promise<PlanetarySensors> {
  const [satnogs, usgs, backbone] = await Promise.allSettled([fetchSatnogs(), fetchUsgs(), fetchBackbone()]);
  const timestamp = new Date().toISOString();
  const satnogsResult = satnogs.status === 'fulfilled' ? satnogs.value : { observations: [], source: 'SatNOGS settled-fallback', error: String(satnogs.reason) };
  const usgsResult = usgs.status === 'fulfilled' ? usgs.value : { events: [], deltaTecSeis: DEFAULT_TEC / 1e16, groupDelayNs: usgsGroupDelayNs(DEFAULT_TEC / 1e16), source: 'USGS settled-fallback', error: String(usgs.reason) };
  const backboneResult = backbone.status === 'fulfilled' ? backbone.value : { rttMs: null, dateHeader: null, backboneSkewMs: null, source: 'Backbone settled-fallback', error: String(backbone.reason) };
  return { satnogs: satnogsResult, usgs: usgsResult, backbone: backboneResult, timestamp };
}

export const planetarySensors = { fetchPlanetarySensors };

