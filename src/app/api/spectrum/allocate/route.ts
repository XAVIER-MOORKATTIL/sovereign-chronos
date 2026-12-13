/**
 * POST /api/spectrum/allocate { count?: number, cleanup?: boolean }
 * Generates `count` (default 50) concurrent base-station spectrum
 * leases with strict frequency-time mutual exclusion (collisions=0),
 * bulk-writes them into MongoDB Atlas `hlc_spectrum_ledger`, and
 * deletes the test documents when cleanup === true. Graceful
 * in-memory fallback when MongoDB is unavailable (never HTTP 500).
 * GET returns the current in-memory ledger summary.
 */
import { NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import {
  generateSpectrumLeases, releaseSpectrumLeases, reservedBlockCount,
  type SpectrumLeaseInput,
} from '@/lib/chronos-engine/hlc-ledger';
import { universalCoherenceTime } from '@/lib/chronos-engine/universal-coherence-time';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' };
const COLLECTION = 'hlc_spectrum_ledger';
const inMemoryLedger: SpectrumLeaseInput[] = [];

function toDoc(l: SpectrumLeaseInput) {
  return {
    leaseId: l.leaseId, nodeId: l.nodeId, stationId: l.stationId, stationName: l.stationName,
    bandGhz: l.bandGhz, resourceBlockId: l.resourceBlockId, blockIndex: l.blockIndex,
    hlcTimestamp: l.hlc.hlcString, hlc: l.hlc, createdAt: l.createdAt,
  };
}

async function persistLeases(leases: SpectrumLeaseInput[]): Promise<{ persisted: boolean; insertedCount: number; error: string | null }> {
  try {
    const db = await getDb();
    const col = db.collection(COLLECTION);
    // Bulk write with ordered:false so one dup never aborts the burst.
    const res = await col.bulkWrite(
      leases.map((l) => ({ insertOne: { document: toDoc(l) } })),
      { ordered: false },
    );
    return { persisted: true, insertedCount: res.insertedCount, error: null };
  } catch (err) {
    return { persisted: false, insertedCount: 0, error: err instanceof Error ? err.message : 'mongodb_unavailable' };
  }
}

async function cleanupLeases(leases: SpectrumLeaseInput[]): Promise<{ deletedCount: number; error: string | null }> {
  const ids = leases.map((l) => l.resourceBlockId);
  try {
    const db = await getDb();
    const res = await db.collection(COLLECTION).deleteMany({ resourceBlockId: { $in: ids } });
    return { deletedCount: res.deletedCount, error: null };
  } catch (err) {
    return { deletedCount: 0, error: err instanceof Error ? err.message : 'mongodb_unavailable' };
  }
}

async function handleAllocate(body: { count?: number; cleanup?: boolean }): Promise<NextResponse> {
  const count = Math.max(0, Math.min(5000, Math.floor(body.count ?? 50)));
  const cleanup = body.cleanup === true;
  const { leases, collisions, attempted } = generateSpectrumLeases(count, 'bom1');
  inMemoryLedger.push(...leases);
  const persist = await persistLeases(leases);
  let deletedCount = 0;
  let cleanupError: string | null = null;
  if (cleanup) {
    const c = await cleanupLeases(leases);
    deletedCount = c.deletedCount;
    cleanupError = c.error;
    // Release in-memory reservations + ledger entries either way.
    releaseSpectrumLeases(leases);
    for (let i = inMemoryLedger.length - 1; i >= 0; i--) {
      if (leases.some((l) => l.resourceBlockId === inMemoryLedger[i].resourceBlockId)) inMemoryLedger.splice(i, 1);
    }
  }
  const tuc = universalCoherenceTime(new Date());
  return NextResponse.json({
    ok: true, persisted: persist.persisted, persistence: persist.persisted ? 'mongodb' : 'in-memory-fallback',
    ...(persist.error ? { persistenceError: persist.error } : {}),
    attempted, allocated: leases.length, collisions,
    cleanup, deletedCount: cleanup ? deletedCount : 0,
    ...(cleanupError ? { cleanupError } : {}),
    reservedBlockCount: reservedBlockCount(), inMemoryLedgerSize: inMemoryLedger.length,
    leases: leases.slice(0, 100).map((l) => ({ ...toDoc(l), createdAt: l.createdAt.toISOString() })),
    firstHlc: leases[0]?.hlc.hlcString ?? null,
    lastHlc: leases[leases.length - 1]?.hlc.hlcString ?? null,
    timeScales: { utc: tuc.utc.toISOString(), tai: tuc.tai.toISOString(), gpsWeek: tuc.gpsWeek, gpsTOW: tuc.gpsTOW },
    generatedAtUtc: new Date().toISOString(), region: 'bom1',
  }, { headers: HEADERS });
}

export async function POST(req: Request) {
  let body: { count?: number; cleanup?: boolean } = {};
  try { body = (await req.json()) as { count?: number; cleanup?: boolean }; } catch { body = {}; }
  return handleAllocate(body);
}

export async function GET() {
  const tuc = universalCoherenceTime(new Date());
  return NextResponse.json({
    ok: true, region: 'bom1', collection: COLLECTION,
    inMemoryLedgerSize: inMemoryLedger.length, reservedBlockCount: reservedBlockCount(),
    latestLeases: inMemoryLedger.slice(-10).map((l) => ({
      leaseId: l.leaseId, resourceBlockId: l.resourceBlockId, stationId: l.stationId,
      bandGhz: l.bandGhz, hlcTimestamp: l.hlc.hlcString,
    })),
    timeScales: { utc: tuc.utc.toISOString(), tai: tuc.tai.toISOString() },
  }, { headers: HEADERS });
}

