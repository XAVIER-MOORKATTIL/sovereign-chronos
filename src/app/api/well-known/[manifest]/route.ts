/**
 * Zero-Click Autonomous Discovery Manifests.
 * vercel.json rewrites /.well-known/{chronos-coherence,roughtime,ntrip} here.
 */
import { NextResponse } from 'next/server';
import { LEAP_SECOND_OFFSET, MUMBAI, SUPPORTED_FREQ_GHZ, eiaDelayAtGHz, taiFromUTC, universalCoherenceTime } from '@/lib/chronos-engine/universal-coherence-time';
import { getBom1Ed25519PublicKeyBase64, signRoughtimePayload } from '@/lib/chronos-engine/wire-protocols';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json; charset=utf-8',
};
const AUTHORITY = {
  project: 'Project SOVEREIGN-CHRONOS', authority: 'UTC(k)-traceable Universal Coherence Time hub',
  region: 'bom1', city: 'Mumbai', latitudeDeg: MUMBAI.lat, longitudeDeg: MUMBAI.lon,
  coordinates: '19.0760° N, 72.8777° E', timescale: 'T_UC (Universal Coherence Time)',
};
const TELEMETRY = {
  planetaryMesh: '/api/telemetry/planetary-mesh',
  planetaryMeshExample: '/api/telemetry/planetary-mesh?station=Mumbai&carrierGhz=12',
  bharatIstCompliance: '/api/bharat/ist-compliance',
  autonomousBeacon: '/api/cron/autonomous-beacon',
  discovery: { coherence: '/.well-known/chronos-coherence', roughtime: '/.well-known/roughtime', ntrip: '/.well-known/ntrip' },
};
function liveState() {
  const now = new Date(); const tuc = universalCoherenceTime(now);
  return {
    generatedAtUtc: now.toISOString(),
    taiUtcAlignment: { leapSecondOffsetSec: LEAP_SECOND_OFFSET, tai: taiFromUTC(now).toISOString(), utc: now.toISOString() },
    timeScales: { utc: tuc.utc.toISOString(), tai: tuc.tai.toISOString(), gpsWeek: tuc.gpsWeek, gpsTOW: tuc.gpsTOW, gpsEpochTicks: tuc.gpsEpochTicks },
    eiaDispersion: {
      model: 'Δτ_iono = 40.3·TEC / (c·f_c²)', defaultTecElectronsM2: 50e16,
      groupDelayNs: Object.fromEntries(SUPPORTED_FREQ_GHZ.map((f) => [String(f), eiaDelayAtGHz(f) * 1e9])),
    },
    supportedCarriersGhz: [...SUPPORTED_FREQ_GHZ],
  };
}
function manifestPayload(manifest: string) {
  const live = liveState();
  if (manifest === 'chronos-coherence') return {
    manifest: 'chronos-coherence', version: '1.0', ...AUTHORITY, ...live,
    capabilities: ['T_UC authority', 'TAI/UTC leap-second alignment', 'EIA dispersion coefficients', 'SGP4 planetary RF mesh', 'VLF Johnson-Nyquist audit'],
    telemetryEndpoints: TELEMETRY,
  };
  if (manifest === 'roughtime') {
    const midPoint = Math.floor(Date.now() / 1000);
    const signed = signRoughtimePayload({ manifest: 'roughtime', version: midPoint });
    return {
      manifest: 'roughtime', version: 'draft-irtf-roughtime-10 (advertised subset)', ...AUTHORITY, ...live,
      roughtime: {
        version: 1, server: 'SOVEREIGN-CHRONOS Mumbai Roughtime authority', midPoint,
        radiusSeconds: 10, supportedVersions: [1],
        publicKeySpkiBase64: signed.publicKeySpkiBase64,
        signatureBase64: signed.signatureBase64,
      },
      telemetryEndpoints: TELEMETRY,
    };
  }
  return {
    manifest: 'ntrip', version: 'RTCM3-SSR / Ntrip v2 (advertised)', ...AUTHORITY, ...live,
    ntrip: {
      caster: 'SOVEREIGN-CHRONOS Mumbai', mountpoints: ['BOM1_CORR', 'TUC_SSR'],
      formats: ['RTCM 3.x SSR', 'RTCM 10410.1 SSR orbits/clocks', 'T_UC coherence corrections'],
      carriersGhz: [...SUPPORTED_FREQ_GHZ],
      streamEndpoint: '/api/ntrip/rtcm3',
      inspectionEndpoint: '/api/ntrip/rtcm3?format=json',
    },
    telemetryEndpoints: TELEMETRY,
  };
}
export async function GET(_req: Request, ctx: { params: Promise<{ manifest: string }> }) {
  const { manifest } = await ctx.params;
  if (manifest !== 'chronos-coherence' && manifest !== 'roughtime' && manifest !== 'ntrip')
    return NextResponse.json({ error: 'unknown_manifest', manifest, supported: ['chronos-coherence', 'roughtime', 'ntrip'] }, { status: 404, headers: HEADERS });
  return NextResponse.json(manifestPayload(manifest), { headers: HEADERS });
}
export async function OPTIONS() { return new NextResponse(null, { status: 204, headers: HEADERS }); }

