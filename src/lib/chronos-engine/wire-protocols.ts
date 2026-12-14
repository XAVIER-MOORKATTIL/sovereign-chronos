/**
 * Cryptographic Ed25519 Roughtime & Binary RTCM 3.x SSR (Message Type 1060).
 * Only node:crypto. Deterministic BOM1 Ed25519 keypair from
 * SHA-256("SOVEREIGN-CHRONOS-BOM1-ED25519-ROOT") via PKCS#8 DER prefix
 * 302e020100300506032b657004220420. CRC-24Q poly = 0x1864CFB.
 */
import { createHash, createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import type { KeyObject } from 'node:crypto';

const ROOT_SEED_LABEL = 'SOVEREIGN-CHRONOS-BOM1-ED25519-ROOT';
const PKCS8_ED25519_PREFIX_HEX = '302e020100300506032b657004220420';

let cachedPrivateKey: KeyObject | null = null;
let cachedPublicKeyBase64: string | null = null;

export function deriveBom1Ed25519KeyPair(): { privateKey: KeyObject; publicKeySpkiBase64: string } {
  if (cachedPrivateKey && cachedPublicKeyBase64) {
    return { privateKey: cachedPrivateKey, publicKeySpkiBase64: cachedPublicKeyBase64 };
  }
  const seed = createHash('sha256').update(ROOT_SEED_LABEL).digest();
  const der = Buffer.concat([Buffer.from(PKCS8_ED25519_PREFIX_HEX, 'hex'), seed]);
  const privateKey = createPrivateKey({ key: der, format: 'der', type: 'pkcs8' });
  const publicKey = createPublicKey(privateKey);
  const spki = publicKey.export({ type: 'spki', format: 'der' }) as Buffer;
  cachedPrivateKey = privateKey;
  cachedPublicKeyBase64 = spki.toString('base64');
  return { privateKey, publicKeySpkiBase64: cachedPublicKeyBase64 };
}

export function getBom1Ed25519PublicKeyBase64(): string {
  return deriveBom1Ed25519KeyPair().publicKeySpkiBase64;
}
export const getRoughtimePublicKeyBase64 = getBom1Ed25519PublicKeyBase64;

export function canonicalRoughtimePayload(payload: unknown): Buffer {
  if (typeof payload === 'string') return Buffer.from(payload, 'utf8');
  if (Buffer.isBuffer(payload)) return payload;
  if (payload instanceof Uint8Array) return Buffer.from(payload);
  const stable = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(stable);
    if (v && typeof v === 'object') {
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(v as Record<string, unknown>).sort()) {
        out[k] = stable((v as Record<string, unknown>)[k]);
      }
      return out;
    }
    return v;
  };
  return Buffer.from(JSON.stringify(stable(payload)), 'utf8');
}

export interface SignedRoughtimePayload {
  signatureBase64: string;
  publicKeySpkiBase64: string;
  canonicalPayloadBase64: string;
}

export function signRoughtimePayload(payload: unknown): SignedRoughtimePayload {
  const { privateKey, publicKeySpkiBase64 } = deriveBom1Ed25519KeyPair();
  const msg = canonicalRoughtimePayload(payload);
  const signature = sign(null, msg, privateKey);
  return {
    signatureBase64: Buffer.from(signature).toString('base64'),
    publicKeySpkiBase64,
    canonicalPayloadBase64: msg.toString('base64'),
  };
}

export function verifyRoughtimeSignature(payload: unknown, signatureBase64: string): boolean {
  try {
    const { privateKey } = deriveBom1Ed25519KeyPair();
    const publicKey = createPublicKey(privateKey);
    return verify(null, canonicalRoughtimePayload(payload), publicKey, Buffer.from(signatureBase64, 'base64'));
  } catch { return false; }
}

/** CRC-24Q (Qualcomm) polynomial 0x1864CFB, init 0xB704CE, reflected? Standard CRC-24Q: init 0x000000, no reflect, xorout 0x000000. */
export function crc24q(data: Uint8Array): number {
  const poly = 0x1864cfb;
  let crc = 0x000000;
  for (const byte of data) {
    crc ^= (byte << 16);
    for (let i = 0; i < 8; i++) {
      if (crc & 0x800000) crc = ((crc << 1) ^ poly) & 0xffffff;
      else crc = (crc << 1) & 0xffffff;
    }
  }
  return crc & 0xffffff;
}

export function crc24qHex(data: Uint8Array): string {
  return crc24q(data).toString(16).padStart(6, '0').toUpperCase();
}

/**
 * RTCM 3.x Message Type 1060 (GPS Combined Orbit & Clock SSR) frame builder.
 * Inputs: gpsTowSec (seconds into GPS week, integer), tucOffsetNs (Mumbai bom1 T_UC correction ns),
 * eiaDelayNs (EIA group delay at 12 GHz ns). All values deterministic integers.
 * Binary layout (bit-packed):
 *  - preamble 0xD3 (1 byte)
 *  - reserved (6 bits 0) + length (10 bits) -> 2 bytes (big-endian) : total payload bytes length after header
 *  - message number 1060 (12 bits) = 0x424
 *  - GPS TOW (30 bits) = gpsTowSec % 604800
 *  - T_UC offset (32 bits signed integer ns)
 *  - EIA delay (32 bits signed integer ns)
 *  - reserved padding to byte boundary (not required; we keep 3*32=96 bits)
 *  - CRC-24Q (24 bits = 3 bytes)
 * Returns { bytes, hex, base64, crc24qHex, byteLength, messageType: 1060 }.
 */
export interface Rtcm3SsrFrame {
  bytes: Uint8Array;
  hex: string;
  base64: string;
  crc24qHex: string;
  byteLength: number;
  messageType: 1060;
}

function writeBits(buffer: Uint8Array, bitOffset: number, value: number, numBits: number): number {
  let offset = bitOffset;
  for (let i = numBits - 1; i >= 0; i--) {
    const bit = (value >> i) & 1;
    const byteIdx = offset >> 3;
    const bitIdx = 7 - (offset & 7);
    if (bit) buffer[byteIdx] |= 1 << bitIdx;
    offset++;
  }
  return offset;
}

export function encodeRtcm3SsrFrame({
  gpsTowSec,
  tucOffsetNs,
  eiaDelayNs,
}: {
  gpsTowSec: number;
  tucOffsetNs: number;
  eiaDelayNs: number;
}): Rtcm3SsrFrame {
  const msgNum = 1060;
  const tow = gpsTowSec % 604800;
  // payload bits = 12 (msg) + 30 (TOW) + 32 + 32 = 106 bits -> 14 bytes (112 bits)
  const payloadBits = 106;
  const payloadBytes = Math.ceil(payloadBits / 8);
  const headerBytes = 3; // preamble + length (2 bytes)
  const totalFrameBytes = headerBytes + payloadBytes + 3; // + CRC 3 bytes
  const frame = new Uint8Array(totalFrameBytes);
  let bitOffset = 0;
  // preamble
  frame[0] = 0xd3;
  bitOffset = 8;
  // length: reserved(6)=0 + payloadBytes (10 bits) -> little? spec: 16-bit field: 6 reserved + 10 length (bytes) big-endian
  // We'll write high byte then low byte.
  const lengthField = payloadBytes & 0x3ff; // 10 bits
  frame[1] = (lengthField >> 8) & 0xff;
  frame[2] = lengthField & 0xff;
  bitOffset = 24;
  // message number 12 bits
  bitOffset = writeBits(frame, bitOffset, msgNum, 12);
  // GPS TOW 30 bits
  bitOffset = writeBits(frame, bitOffset, tow & 0x3fffffff, 30);
  // T_UC offset 32 bits signed
  bitOffset = writeBits(frame, bitOffset, tucOffsetNs & 0xffffffff, 32);
  // EIA delay 32 bits signed
  bitOffset = writeBits(frame, bitOffset, eiaDelayNs & 0xffffffff, 32);
  // CRC over everything up to this point (excluding CRC bytes)
  const crcInput = frame.subarray(0, headerBytes + payloadBytes);
  const crcVal = crc24q(crcInput);
  // write CRC 24 bits (3 bytes) big-endian
  frame[frame.length - 3] = (crcVal >> 16) & 0xff;
  frame[frame.length - 2] = (crcVal >> 8) & 0xff;
  frame[frame.length - 1] = crcVal & 0xff;
  const hex = Buffer.from(frame).toString('hex').toUpperCase();
  const base64 = Buffer.from(frame).toString('base64');
  return {
    bytes: frame,
    hex,
    base64,
    crc24qHex: crcVal.toString(16).padStart(6, '0').toUpperCase(),
    byteLength: frame.length,
    messageType: 1060,
  };
}