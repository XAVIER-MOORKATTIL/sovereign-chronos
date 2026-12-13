/**
 * Hybrid Logical Clock (HLC) Planetary Spectrum Ledger.
 * Monotonic HLC = physicalMs.logicalCounter.nodeId locked to T_UC.
 * Frequency-time resource-block mutual exclusion via an in-memory
 * reservation set (and a unique Mongo index on resourceBlockId when
 * Atlas is reachable), so collisions stay 0 by construction.
 */
import { universalCoherenceTime } from './universal-coherence-time';
import { TELEPORT_STATIONS } from './planetary-rf-mesh';

export interface HlcTimestamp {
  physicalMs: number;
  logicalCounter: number;
  nodeId: string;
  hlcString: string;
  utcIso: string;
  taiIso: string;
}

export class HybridLogicalClock {
  private lastPhysicalMs = 0;
  private logicalCounter = 0;
  constructor(readonly nodeId: string) {}
  tick(nowMs: number = Date.now()): HlcTimestamp {
    const physicalMs = Math.max(nowMs, this.lastPhysicalMs);
    if (physicalMs === this.lastPhysicalMs && this.lastPhysicalMs !== 0) {
      this.logicalCounter += 1;
    } else {
      this.logicalCounter = 0;
    }
    this.lastPhysicalMs = physicalMs;
    return this.snapshot();
  }
  observe(remote: HlcTimestamp, nowMs: number = Date.now()): HlcTimestamp {
    const physicalMs = Math.max(nowMs, this.lastPhysicalMs, remote.physicalMs);
    if (physicalMs === this.lastPhysicalMs && physicalMs === remote.physicalMs) {
      this.logicalCounter = Math.max(this.logicalCounter, remote.logicalCounter) + 1;
    } else if (physicalMs === this.lastPhysicalMs) {
      this.logicalCounter += 1;
    } else if (physicalMs === remote.physicalMs) {
      this.logicalCounter = remote.logicalCounter + 1;
    } else {
      this.logicalCounter = 0;
    }
    this.lastPhysicalMs = physicalMs;
    return this.snapshot();
  }
  private snapshot(): HlcTimestamp {
    const d = new Date(this.lastPhysicalMs);
    const tuc = universalCoherenceTime(d);
    return {
      physicalMs: this.lastPhysicalMs, logicalCounter: this.logicalCounter, nodeId: this.nodeId,
      hlcString: `${this.lastPhysicalMs}.${this.logicalCounter}.${this.nodeId}`,
      utcIso: tuc.utc.toISOString(), taiIso: tuc.tai.toISOString(),
    };
  }
  peek(): HlcTimestamp { return this.snapshot(); }
  reset(): void { this.lastPhysicalMs = 0; this.logicalCounter = 0; }
}

export function compareHlc(a: HlcTimestamp, b: HlcTimestamp): number {
  if (a.physicalMs !== b.physicalMs) return a.physicalMs - b.physicalMs;
  if (a.logicalCounter !== b.logicalCounter) return a.logicalCounter - b.logicalCounter;
  return a.nodeId < b.nodeId ? -1 : a.nodeId > b.nodeId ? 1 : 0;
}
export function isMonotonicSequence(seq: HlcTimestamp[]): boolean {
  for (let i = 1; i < seq.length; i++) if (compareHlc(seq[i - 1], seq[i]) >= 0) return false;
  return true;
}

export const SPECTRUM_BANDS_GHZ = [2.2, 12, 28.5] as const;
export const RESOURCE_BLOCKS_PER_BAND = 5000;
export const CHANNEL_BANDWIDTH_MHZ = 20;

export interface SpectrumLeaseInput {
  nodeId: string;
  stationId: string;
  stationName: string;
  bandGhz: number;
  resourceBlockId: string;
  blockIndex: number;
  hlc: HlcTimestamp;
  leaseId: string;
  createdAt: Date;
}

const reserved = new Set<string>();
let clock = new HybridLogicalClock('bom1');
export function getHlcClock(): HybridLogicalClock { return clock; }
export function resetHlcClock(nodeId = 'bom1'): HybridLogicalClock {
  clock = new HybridLogicalClock(nodeId);
  return clock;
}
export function reservedBlockCount(): number { return reserved.size; }
export function releaseSpectrumLeases(leases: SpectrumLeaseInput[]): number {
  let n = 0;
  for (const l of leases) if (reserved.delete(l.resourceBlockId)) n += 1;
  return n;
}

export function generateSpectrumLeases(count: number, nodeId = 'bom1'): {
  leases: SpectrumLeaseInput[]; collisions: number; attempted: number;
} {
  const clk = getHlcClock().nodeId === nodeId ? getHlcClock() : new HybridLogicalClock(nodeId);
  const leases: SpectrumLeaseInput[] = [];
  let collisions = 0;
  let cursor = reserved.size;
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    let placed = false;
    for (let probes = 0; probes < SPECTRUM_BANDS_GHZ.length * RESOURCE_BLOCKS_PER_BAND; probes++) {
      const bandIdx = Math.floor(cursor / RESOURCE_BLOCKS_PER_BAND) % SPECTRUM_BANDS_GHZ.length;
      const blockIndex = cursor % RESOURCE_BLOCKS_PER_BAND;
      const bandGhz = SPECTRUM_BANDS_GHZ[bandIdx];
      const station = TELEPORT_STATIONS[i % TELEPORT_STATIONS.length];
      const resourceBlockId = `${bandGhz}GHz-${String(blockIndex).padStart(5, '0')}`;
      cursor += 1;
      if (reserved.has(resourceBlockId)) { collisions += 1; continue; }
      reserved.add(resourceBlockId);
      const hlc = clk.tick(now + i);
      leases.push({
        nodeId, stationId: station.id, stationName: station.name,
        bandGhz, resourceBlockId, blockIndex, hlc,
        leaseId: `lease-${hlc.hlcString}`,
        createdAt: new Date(hlc.physicalMs),
      });
      placed = true;
      break;
    }
    if (!placed) collisions += 1;
  }
  if (getHlcClock().nodeId !== nodeId) clock = clk;
  return { leases, collisions, attempted: count };
}

export function formatHlc(h: HlcTimestamp): string { return h.hlcString; }
export function parseHlc(s: string): HlcTimestamp | null {
  const m = /^(\d+)\.(\d+)\.(.+)$/.exec(s);
  if (!m) return null;
  const physicalMs = Number(m[1]); const logicalCounter = Number(m[2]);
  const d = new Date(physicalMs); const tuc = universalCoherenceTime(d);
  return { physicalMs, logicalCounter, nodeId: m[3], hlcString: s, utcIso: tuc.utc.toISOString(), taiIso: tuc.tai.toISOString() };
}

