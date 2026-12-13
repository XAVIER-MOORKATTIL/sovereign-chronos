import { NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { universalCoherenceTime, taiFromUTC, LEAP_SECOND_OFFSET } from '@/lib/chronos-engine/universal-coherence-time';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' };

export async function GET() {
  const now = new Date();
  const tuc = universalCoherenceTime(now);
  let mongodb: { connected: boolean; status: string; dbName: string | null; error: string | null } = {
    connected: false, status: 'unavailable', dbName: null, error: null,
  };
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    mongodb = { connected: true, status: 'connected', dbName: db.databaseName, error: null };
  } catch (err) {
    mongodb = {
      connected: false, status: 'unavailable', dbName: null,
      error: err instanceof Error ? err.message : 'mongodb_unavailable',
    };
  }
  return NextResponse.json({
    status: 'ok', ok: true, region: 'bom1', city: 'Mumbai',
    timestamp: now.toISOString(),
    universalCoherenceTime: {
      utc: tuc.utc.toISOString(), tai: taiFromUTC(now).toISOString(),
      leapSecondOffsetSec: LEAP_SECOND_OFFSET,
      gpsWeek: tuc.gpsWeek, gpsTOW: tuc.gpsTOW, gpsEpochTicks: tuc.gpsEpochTicks,
      ptpGrandmasterOffsetSec: tuc.ptpGrandmasterOffsetSec,
    },
    mongodb,
  }, { headers: HEADERS });
}
