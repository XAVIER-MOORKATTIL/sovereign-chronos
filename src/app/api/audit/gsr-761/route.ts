/**
 * G.S.R. 761(E) audit API — Legal Metrology (Indian Standard Time) Rules, 2026.
 *
 * GET  /api/audit/gsr-761  Live IST in DD-MM-YYYY-HH:MM:SS and HH:MM:SS plus a
 *                           SHA-256 receipt over the canonical IST payload.
 * POST /api/audit/gsr-761  Validates { timestamp, source } against G.S.R.
 *                           761(E): gazetted formats HH:MM:SS /
 *                           DD-MM-YYYY-HH:MM:SS and UTC(NPLI) traceability.
 *                           source must be one of: utc-npli, navic-l1,
 *                           navic-l5, navic-s, gagan, sovereign-chronos.
 *
 * Author: Xavier Moorkattil. Documentation:
 * https://sovereign-chronos.vercel.app/about
 */
import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { IST_OFFSET_SECONDS } from '@/lib/chronos-engine/bharat-ist';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const AUTHOR = 'Xavier Moorkattil';
const DOCUMENTATION = 'https://sovereign-chronos.vercel.app/about';
const RULES = 'Legal Metrology (Indian Standard Time) Rules, 2026';
const GSR = 'G.S.R. 761(E)';
const HEADERS = { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' };

const ALLOWED_SOURCES = ['utc-npli', 'navic-l1', 'navic-l5', 'navic-s', 'gagan', 'sovereign-chronos'] as const;
type AuditSource = (typeof ALLOWED_SOURCES)[number];

const DATETIME_RE = /^(\d{2})-(\d{2})-(\d{4})-(\d{2}):(\d{2}):(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2}):(\d{2})$/;
const pad = (n: number, w = 2) => String(n).padStart(w, '0');

function istParts(nowMs: number) {
  const d = new Date(nowMs + IST_OFFSET_SECONDS * 1000);
  return {
    day: d.getUTCDate(),
    month: d.getUTCMonth() + 1,
    year: d.getUTCFullYear(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
  };
}

function formatDateTime(p: ReturnType<typeof istParts>): string {
  return `${pad(p.day)}-${pad(p.month)}-${pad(p.year, 4)}-${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}`;
}

function formatTime(p: ReturnType<typeof istParts>): string {
  return `${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}`;
}

function receiptFor(payload: Record<string, unknown>): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

interface ParsedIst {
  format: 'DD-MM-YYYY-HH:MM:SS' | 'HH:MM:SS';
  canonicalDateTime: string | null;
  time: string;
  epochMs: number | null;
}

function parseIstTimestamp(value: string): ParsedIst | null {
  const dateTime = DATETIME_RE.exec(value);
  if (dateTime) {
    const day = Number(dateTime[1]);
    const month = Number(dateTime[2]);
    const year = Number(dateTime[3]);
    const hour = Number(dateTime[4]);
    const minute = Number(dateTime[5]);
    const second = Number(dateTime[6]);
    if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) return null;
    const epochMs = Date.UTC(year, month - 1, day, hour, minute, second) - IST_OFFSET_SECONDS * 1000;
    const rt = istParts(epochMs);
    if (rt.day !== day || rt.month !== month || rt.year !== year || rt.hour !== hour || rt.minute !== minute || rt.second !== second) return null;
    return { format: 'DD-MM-YYYY-HH:MM:SS', canonicalDateTime: value, time: `${pad(hour)}:${pad(minute)}:${pad(second)}`, epochMs };
  }
  const timeOnly = TIME_RE.exec(value);
  if (timeOnly) {
    const hour = Number(timeOnly[1]);
    const minute = Number(timeOnly[2]);
    const second = Number(timeOnly[3]);
    if (hour > 23 || minute > 59 || second > 59) return null;
    return { format: 'HH:MM:SS', canonicalDateTime: null, time: value, epochMs: null };
  }
  return null;
}

export async function GET() {
  const nowMs = Date.now();
  const parts = istParts(nowMs);
  const dateTime = formatDateTime(parts);
  const time = formatTime(parts);
  const utcIso = new Date(nowMs).toISOString();
  const receiptSha256 = receiptFor({ authority: 'CSIR-NPL UTC(NPLI)', offset: 'IST = UTC(NPLI) + 05:30:00', dateTime, time, utcIso });
  return NextResponse.json(
    {
      ok: true,
      author: AUTHOR,
      documentation: DOCUMENTATION,
      rules: RULES,
      gsr: GSR,
      notified: '27 August 2026',
      legalBasis: 'Section 52 of the Legal Metrology Act, 2009',
      traceability: 'CSIR-NPL UTC(NPLI)',
      ist: { dateTime, time, formats: ['DD-MM-YYYY-HH:MM:SS', 'HH:MM:SS'], offsetSeconds: IST_OFFSET_SECONDS, offsetLabel: 'UTC(NPLI) + 05:30:00' },
      utcIso,
      generatedAtUtc: utcIso,
      receiptSha256,
      sha256: receiptSha256,
    },
    { headers: HEADERS },
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        valid: false,
        author: AUTHOR,
        documentation: DOCUMENTATION,
        errors: ['Request body must be valid JSON with { timestamp, source }.'],
      },
      { status: 400, headers: HEADERS },
    );
  }

  const record = (body ?? {}) as Record<string, unknown>;
  const timestamp = typeof record.timestamp === 'string' ? record.timestamp : '';
  const source = typeof record.source === 'string' ? record.source : '';

  const errors: string[] = [];
  if (!timestamp) errors.push('timestamp is required.');
  if (!source) errors.push('source is required.');

  const parsed = timestamp ? parseIstTimestamp(timestamp) : null;
  if (timestamp && !parsed) {
    errors.push(
      `timestamp "${timestamp}" does not match the gazetted IST formats DD-MM-YYYY-HH:MM:SS or HH:MM:SS, or is not a valid calendar value.`,
    );
  }

  const sourceValid = (ALLOWED_SOURCES as readonly string[]).includes(source);
  if (source && !sourceValid) {
    errors.push(`source "${source}" is not recognised. Allowed sources: ${ALLOWED_SOURCES.join(', ')}.`);
  }

  const valid = errors.length === 0 && parsed !== null && sourceValid;
  const receiptSha256 = receiptFor({ timestamp, source, format: parsed?.format ?? null, valid, rules: RULES, gsr: GSR });

  return NextResponse.json(
    {
      ok: valid,
      valid,
      author: AUTHOR,
      documentation: DOCUMENTATION,
      rules: RULES,
      gsr: GSR,
      notified: '27 August 2026',
      legalBasis: 'Section 52 of the Legal Metrology Act, 2009',
      timestamp,
      source: (sourceValid ? source : null) as AuditSource | null,
      format: parsed?.format ?? null,
      canonicalDateTime: parsed?.canonicalDateTime ?? null,
      time: parsed?.time ?? null,
      utcIso: parsed?.epochMs !== null && parsed?.epochMs !== undefined ? new Date(parsed.epochMs).toISOString() : null,
      traceability: sourceValid ? 'CSIR-NPL UTC(NPLI)' : null,
      traceable: sourceValid && parsed !== null,
      receiptSha256,
      sha256: receiptSha256,
      errors,
    },
    { status: valid ? 200 : 400, headers: HEADERS },
  );
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      ...HEADERS,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Cache-Control': 'no-store',
    },
  });
}
