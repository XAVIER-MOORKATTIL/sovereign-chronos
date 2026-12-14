/**
 * Live Binary RTCM 3.x SSR Endpoint — Message Type 1060.
 * GET /api/ntrip/rtcm3 -> raw binary bytes (application/octet-stream)
 * GET /api/ntrip/rtcm3?format=json -> decoded hex/base64/CRC verification JSON
 */
import { NextResponse } from 'next/server';
import {
  universalCoherenceTime,
  eiaDelayAtGHz,
  LEAP_SECOND_OFFSET,
} from '@/lib/chronos-engine/universal-coherence-time';
import { encodeRtcm3SsrFrame, crc24q } from '@/lib/chronos-engine/wire-protocols';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function buildFrame() {
  const now = new Date();
  const tuc = universalCoherenceTime(now);
  // T_UC correction: we treat ptpGrandmasterOffsetSec * 1e9 as ns offset
  const tucOffsetNs = Math.round(tuc.ptpGrandmasterOffsetSec * 1e9);
  // EIA delay at 12 GHz (ns)
  const eiaDelayNs = Math.round(eiaDelayAtGHz(12) * 1e9);
  const gpsTowSec = Math.round(tuc.gpsTOW);
  return encodeRtcm3SsrFrame({ gpsTowSec, tucOffsetNs, eiaDelayNs });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const format = url.searchParams.get('format');
  const frame = buildFrame();
  if (format === 'json') {
    return NextResponse.json(
      {
        messageType: 1060,
        hex: frame.hex,
        base64: frame.base64,
        crc24q: frame.crc24qHex,
        byteLength: frame.byteLength,
        preamble: 'D3',
        lengthBytes: 14,
        crcVerified: crc24q(frame.bytes.subarray(0, frame.byteLength - 3)) === parseInt(frame.crc24qHex, 16),
      },
      {
        headers: {
          'Cache-Control': 'no-store',
          'Access-Control-Allow-Origin': '*',
        },
      }
    );
  }
  return new NextResponse(frame.bytes as BodyInit, {
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-RTCM-Message': '1060',
      'X-RTCM-CRC24Q': frame.crc24qHex,
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Cache-Control': 'no-store',
    },
  });
}