import { NextResponse } from 'next/server';
import { getDspAnalysis } from '@/lib/chronos-engine/rf-dsp-engine';
import { SUPPORTED_FREQ_GHZ } from '@/lib/chronos-engine/universal-coherence-time';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' };

export async function GET(req: Request) {
  const url = new URL(req.url);
  const modulation = url.searchParams.get('modulation') ?? '256-QAM';
  const rawCarrier = url.searchParams.get('carrierGhz');
  const parsed = rawCarrier === null ? undefined : Number(rawCarrier);
  const carrierGhz = parsed !== undefined && Number.isFinite(parsed) && (SUPPORTED_FREQ_GHZ as readonly number[]).includes(parsed) ? parsed : undefined;
  const station = url.searchParams.get('station') ?? 'Mumbai';
  const analysis = getDspAnalysis(modulation, carrierGhz, station);
  return NextResponse.json({ ok: true, ...analysis }, { headers: HEADERS });
}
