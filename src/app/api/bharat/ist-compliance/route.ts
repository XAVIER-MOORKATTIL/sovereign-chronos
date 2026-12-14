/**
 * GET /api/bharat/ist-compliance
 * Phase 4 BHARAT-IST: Legal Metrology (IST) Rules 2026 + ISRO NavIC/GAGAN telemetry.
 * Canonical payload signed with BOM1 Ed25519 via signRoughtimePayload (node:crypto).
 */
import { NextResponse } from 'next/server';
import { computeBharatSovereignTelemetry } from '@/lib/chronos-engine/bharat-ist';
import { signRoughtimePayload } from '@/lib/chronos-engine/wire-protocols';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const telemetry = computeBharatSovereignTelemetry();
  const { ist, legalMetrology2026, sebiMicrosecondAudit, navic, gagan } = telemetry;
  const signed = signRoughtimePayload({
    authority: telemetry.authority,
    ist,
    legalMetrology2026,
    sebiMicrosecondAudit,
    navic,
    gagan,
    generatedAtUtc: telemetry.generatedAtUtc,
  });
  return NextResponse.json(
    {
      ok: true,
      generatedAtUtc: telemetry.generatedAtUtc,
      authority: telemetry.authority,
      ist,
      legalMetrology2026,
      sebiMicrosecondAudit: {
        ...sebiMicrosecondAudit,
        tec5gTDD: sebiMicrosecondAudit.tec5gTdd,
        tec5gTdd: sebiMicrosecondAudit.tec5gTdd,
      },
      navic,
      gagan,
      model: telemetry.model,
      signatureBase64: signed.signatureBase64,
      publicKeySpkiBase64: signed.publicKeySpkiBase64,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': '*',
        'X-Bharat-IST-Signature': signed.signatureBase64,
        'X-Bharat-IST-PublicKey': signed.publicKeySpkiBase64,
      },
    },
  );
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
