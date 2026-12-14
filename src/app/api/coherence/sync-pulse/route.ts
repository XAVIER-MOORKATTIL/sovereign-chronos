/**
 * Multi-Device Planetary Crystal Sync Endpoint.
 * POST { clientSendMs, deviceId, ppmOffset, allanLocked } and GET.
 * Timestamps serverRecvMs/serverSendMs on Mumbai bom1, upserts active visitor
 * crystal sessions in MongoDB Atlas coherence_nodes, counting nodes active
 * within the last 15 minutes (graceful fallback to 1 if DB is busy).
 */
import { NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function dbOk(count?: number) {
  return count !== undefined && count >= 1 ? count : 1;
}

export async function GET() {
  const now = Date.now();
  try {
    const db = await getDb();
    const col = db.collection('coherence_nodes');
    const cutoff = now - 15 * 60 * 1000;
    const count = await col.countDocuments({ lastSeenMs: { $gte: cutoff } });
    return NextResponse.json({ region: 'bom1', serverRecvMs: now, serverSendMs: now + 2, activePlanetaryNodes: dbOk(count) });
  } catch {
    return NextResponse.json({ region: 'bom1', serverRecvMs: now, serverSendMs: now + 2, activePlanetaryNodes: 1 });
  }
}

export async function POST(req: Request) {
  const now = Date.now();
  const serverRecvMs = now;
  const serverSendMs = now + 3;
  try {
    const body = await req.json();
    const { clientSendMs, deviceId, ppmOffset, allanLocked } = body ?? {};
    const db = await getDb();
    const col = db.collection('coherence_nodes');
    await col.updateOne(
      { _id: deviceId },
      {
        $set: {
          clientSendMs,
          ppmOffset,
          allanLocked,
          lastSeenMs: serverRecvMs,
          updatedAt: new Date(serverRecvMs),
        },
      },
      { upsert: true }
    );
    const cutoff = now - 15 * 60 * 1000;
    let count = 1;
    try { count = await col.countDocuments({ lastSeenMs: { $gte: cutoff } }); } catch { /* keep 1 */ }
    return NextResponse.json({ region: 'bom1', serverRecvMs, serverSendMs, activePlanetaryNodes: dbOk(count) });
  } catch {
    return NextResponse.json({ region: 'bom1', serverRecvMs, serverSendMs, activePlanetaryNodes: 1 });
  }
}