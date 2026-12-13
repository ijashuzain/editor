// UUIDs: random version 4, time-ordered version 7 (RFC 9562), and a checker that
// reads a pasted UUID's version, variant and, for v1/v6/v7, the time inside it.

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
const dashed = (h: string) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;

export function uuidV4(rand: (b: Uint8Array) => Uint8Array = (b) => crypto.getRandomValues(b)): string {
  const b = rand(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  return dashed(hex(b));
}

let lastMs = -1;
let seq = 0;

/** Version 7: 48-bit Unix milliseconds, then random bits. Ids made in the same
 * millisecond still sort in the order they were made (a 12-bit counter). */
export function uuidV7(now = Date.now(), rand: (b: Uint8Array) => Uint8Array = (b) => crypto.getRandomValues(b)): string {
  const b = rand(new Uint8Array(16));
  if (now <= lastMs) {
    seq = (seq + 1) & 0xfff;
    if (seq === 0) now = lastMs + 1;
    else now = lastMs;
  } else seq = ((b[6] & 0x07) << 8) | b[7];
  lastMs = now;
  let ms = now;
  for (let i = 5; i >= 0; i--) {
    b[i] = ms % 256;
    ms = Math.floor(ms / 256);
  }
  b[6] = 0x70 | ((seq >> 8) & 0x0f);
  b[7] = seq & 0xff;
  b[8] = (b[8] & 0x3f) | 0x80;
  return dashed(hex(b));
}

export const NIL = '00000000-0000-0000-0000-000000000000';
export const MAX = 'ffffffff-ffff-ffff-ffff-ffffffffffff';

export interface UuidFormat {
  upper: boolean;
  hyphens: boolean;
  braces: boolean;
}

export function formatUuid(u: string, f: UuidFormat): string {
  let s = f.hyphens ? u : u.replace(/-/g, '');
  if (f.upper) s = s.toUpperCase();
  return f.braces ? `{${s}}` : s;
}

export interface UuidInfo {
  canonical: string;
  version: number;
  variant: string;
  /** For time-based versions. */
  time?: Date;
  note: string;
}

const NOTES: Record<number, string> = {
  1: 'Time and MAC address based',
  2: 'DCE security',
  3: 'Name based (MD5)',
  4: 'Random',
  5: 'Name based (SHA-1)',
  6: 'Time based, reordered for sorting',
  7: 'Unix time based, sortable',
  8: 'Custom',
};

/** Reads a UUID in any common form (urn:uuid:, braces, no hyphens, any case). Null when it is not one. */
export function inspectUuid(input: string): UuidInfo | null {
  const h = input.trim().replace(/^urn:uuid:/i, '').replace(/^\{|\}$/g, '').replace(/-/g, '').toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(h)) return null;
  const canonical = dashed(h);
  if (canonical === NIL) return { canonical, version: 0, variant: 'Nil', note: 'The nil UUID (all zeros)' };
  if (canonical === MAX) return { canonical, version: 15, variant: 'Max', note: 'The max UUID (all ones)' };
  const version = parseInt(h[12], 16);
  const v = parseInt(h[16], 16);
  const variant = v < 8 ? 'NCS (old)' : v < 12 ? 'RFC 9562' : v < 14 ? 'Microsoft' : 'Reserved';
  const info: UuidInfo = { canonical, version, variant, note: NOTES[version] ?? 'Unknown version' };
  const GREG = 122192928000000000n; // 100 ns ticks from 1582-10-15 to 1970-01-01
  if (version === 7) info.time = new Date(parseInt(h.slice(0, 12), 16));
  if (version === 1) {
    const ticks = BigInt('0x' + h.slice(13, 16) + h.slice(8, 12) + h.slice(0, 8));
    info.time = new Date(Number((ticks - GREG) / 10000n));
  }
  if (version === 6) {
    const ticks = BigInt('0x' + h.slice(0, 12) + h.slice(13, 16));
    info.time = new Date(Number((ticks - GREG) / 10000n));
  }
  return info;
}
