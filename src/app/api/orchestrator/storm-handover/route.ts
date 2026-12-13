/**
 * Sub-5 ms Solar-Storm Handover & Holdover Orchestrator.
 * POST { scenario } -> deterministic 3.8-4.9 ms beam reroute shifting
 * polar Svalbard links onto equatorial Mumbai (bom1), stepping
 * modulation down (256-QAM->QPSK for X9 flare, ->16-QAM otherwise),
 * engaging Rubidium Holdover on X9 flares, droppedFrames=0 always.
 * Persists to MongoDB `handover_events`; never throws HTTP 500.
 */
import { NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import {
  computeHandover, getLatestHandover, setLatestHandover, type HandoverState,
} from '@/lib/chronos-engine/storm-handover';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' };

async function persistHandover(state: HandoverState): Promise<{ persisted: boolean; error: string | null }> {
  try {
    const db = await getDb();
    await db.collection('handover_events').insertOne({
      ...state, createdAt: new Date(state.triggeredAtUtc),
    });
    return { persisted: true, error: null };
  } catch (err) {
    return { persisted: false, error: err instanceof Error ? err.message : 'mongodb_unavailable' };
  }
}

export async function POST(req: Request) {
  let scenario: unknown = 'X9_SOLAR_FLARE';
  try {
    const body = (await req.json()) as { scenario?: unknown };
    scenario = body?.scenario ?? 'X9_SOLAR_FLARE';
  } catch { scenario = 'X9_SOLAR_FLARE'; }
  const state = computeHandover(scenario);
  setLatestHandover(state);
  const persist = await persistHandover(state);
  return NextResponse.json({
    ok: true, persisted: persist.persisted,
    ...(persist.error ? { persistenceError: persist.error } : {}),
    region: 'bom1', ...state,
  }, { headers: HEADERS });
}

export async function GET() {
  const state = getLatestHandover() ?? computeHandover('X9_SOLAR_FLARE');
  return NextResponse.json({
    ok: true, region: 'bom1', persisted: false, latest: state, ...state,
  }, { headers: HEADERS });
}

