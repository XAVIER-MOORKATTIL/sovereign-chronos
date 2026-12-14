/**
 * GET /api/telemetry/planetary-mesh?station=Mumbai&carrierGhz=12
 * Fused T_UC state + NOAA space weather + SGP4 tracks (6 teleports) + VLF audit.
 */
import { NextResponse } from 'next/server';
import { SUPPORTED_FREQ_GHZ } from '@/lib/chronos-engine/universal-coherence-time';
import { TELEPORT_STATIONS, getPlanetaryMeshSnapshot } from '@/lib/chronos-engine/planetary-rf-mesh';
import { fetchPlanetarySensors } from '@/lib/chronos-engine/planetary-sensors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const station = url.searchParams.get('station') ?? 'Mumbai';
  const stationKnown = TELEPORT_STATIONS.some((s) => s.name.toLowerCase() === station.toLowerCase() || s.id.toLowerCase() === station.toLowerCase());
  const rawCarrier = url.searchParams.get('carrierGhz');
  const parsed = rawCarrier === null ? undefined : Number(rawCarrier);
  const carrierGhz = parsed !== undefined && Number.isFinite(parsed) && SUPPORTED_FREQ_GHZ.includes(parsed as never) ? parsed : 12;
  // Query three live external sources in parallel via fetchPlanetarySensors().
  const sensors = await fetchPlanetarySensors();
  const snapshot = await getPlanetaryMeshSnapshot(carrierGhz);
  const highlighted = snapshot.tracks.filter((t) => t.station.toLowerCase() === station.toLowerCase());
  const sorted = [...snapshot.tracks].sort((a, b) => Number(b.inView) - Number(a.inView) || a.links[0].slantRangeKm - b.links[0].slantRangeKm);
  return NextResponse.json({
    ...snapshot,
    requestedStation: station,
    stationKnown,
    requestedCarrierGhz: carrierGhz ?? null,
    supportedCarriersGhz: [...SUPPORTED_FREQ_GHZ],
    highlightedStationTracks: highlighted,
    tracks: sorted,
    sensors: { satnogs: sensors.satnogs, usgs: sensors.usgs, backbone: sensors.backbone, timestamp: sensors.timestamp },
  }, { headers: { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' } });
}
