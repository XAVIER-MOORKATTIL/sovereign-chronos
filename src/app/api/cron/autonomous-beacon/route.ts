/**
 * Autonomous Edge Cron & Self-Announcing Beacon.
 * Vercel Cron (vercel.json, * * * * *) hits GET every minute; POST is a manual trigger.
 * Never throws 500: Mongo failures degrade to persisted:false.
 */
import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { LEAP_SECOND_OFFSET, MUMBAI, SUPPORTED_FREQ_GHZ, eiaDelayAtGHz, taiFromUTC, universalCoherenceTime } from '@/lib/chronos-engine/universal-coherence-time';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8' };
async function handleBeacon(trigger: 'vercel-cron' | 'manual-post' | 'direct-get') {
  const now = new Date(); const tuc = universalCoherenceTime(now);
  const snapshot = {
    trigger, region: 'bom1', city: 'Mumbai', latitudeDeg: MUMBAI.lat, longitudeDeg: MUMBAI.lon,
    timestamp: now.toISOString(), tai: taiFromUTC(now).toISOString(), leapSecondOffsetSec: LEAP_SECOND_OFFSET,
    gpsWeek: tuc.gpsWeek, gpsTOW: tuc.gpsTOW, gpsEpochTicks: tuc.gpsEpochTicks,
    eiaGroupDelayNs: Object.fromEntries(SUPPORTED_FREQ_GHZ.map((f) => [String(f), eiaDelayAtGHz(f) * 1e9])),
  };
  const receipt = createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
  let persisted = false; let totalBroadcasts: number | null = null; let persistenceError: string | null = null;
  try {
    const db = await getDb();
    const col = db.collection('autonomous_beacons');
    await col.insertOne({ ...snapshot, coherenceReceipt: receipt, createdAt: now });
    persisted = true; totalBroadcasts = await col.countDocuments();
  } catch (err) {
    persistenceError = err instanceof Error ? err.message : 'mongodb_unavailable';
  }
  return NextResponse.json({
    ok: true, persisted, ...(persisted ? {} : { persistenceError }),
    beacon: { ...snapshot, coherenceReceiptSha256: receipt },
    coherenceReceiptSha256: receipt, totalAutonomousBroadcastsLogged: totalBroadcasts,
    discoveryReadiness: {
      status: persisted ? 'ready' : 'degraded-persistence',
      manifests: ['/.well-known/chronos-coherence', '/.well-known/roughtime', '/.well-known/ntrip'],
      telemetry: '/api/telemetry/planetary-mesh?station=Mumbai&carrierGhz=12',
    },
  }, { headers: HEADERS });
}
export async function GET(req: Request) {
  const isCron = req.headers.get('x-vercel-cron') === '1' || req.headers.get('user-agent')?.includes('vercel-cron') === true;
  return handleBeacon(isCron ? 'vercel-cron' : 'direct-get');
}
export async function POST() { return handleBeacon('manual-post'); }
