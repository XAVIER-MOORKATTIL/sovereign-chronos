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
const INDEXNOW_KEY = '8f4e9c2b7a1d6e3f5c0b9a8d7e6f5a4b';
const INDEXNOW_HOST = 'sovereign-chronos.vercel.app';

async function submitIndexNow(): Promise<void> {
  try {
    await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      body: JSON.stringify({
        host: INDEXNOW_HOST,
        key: INDEXNOW_KEY,
        urlList: [
          `https://${INDEXNOW_HOST}/`,
          `https://${INDEXNOW_HOST}/api/health`,
          `https://${INDEXNOW_HOST}/.well-known/chronos-coherence`,
          `https://${INDEXNOW_HOST}/.well-known/roughtime`,
          `https://${INDEXNOW_HOST}/.well-known/ntrip`,
          `https://${INDEXNOW_HOST}/api/ntrip/rtcm3?format=json`,
          `https://${INDEXNOW_HOST}/llms.txt`,
          `https://${INDEXNOW_HOST}/api/bharat/ist-compliance`,
        ],
      }),
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  } catch { /* non-blocking fire-and-forget */ }
}
async function handleBeacon(trigger: 'vercel-cron' | 'manual-post' | 'direct-get', userAgent?: string) {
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
  // Fire IndexNow index submission non‑blocking.
  void submitIndexNow();
  // Log external crawler / probe visits.
  try { if (userAgent) { const db = await getDb(); await db.collection('probe_handshakes').insertOne({ trigger, userAgent, timestamp: now.toISOString(), region: 'bom1', createdAt: now }); } } catch {}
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
