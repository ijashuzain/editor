// Hashes of text (as UTF-8) or file bytes. SHA-1 and the SHA-2 family come from
// the browser's Web Crypto; MD5 and CRC-32 are not in Web Crypto, so they are
// written here. HMAC uses Web Crypto too, for the SHA algorithms only.

export type HashAlgo = 'md5' | 'sha1' | 'sha256' | 'sha384' | 'sha512' | 'crc32';

export const ALGOS: { id: HashAlgo; label: string; bits: number; weak?: boolean }[] = [
  { id: 'md5', label: 'MD5', bits: 128, weak: true },
  { id: 'sha1', label: 'SHA-1', bits: 160, weak: true },
  { id: 'sha256', label: 'SHA-256', bits: 256 },
  { id: 'sha384', label: 'SHA-384', bits: 384 },
  { id: 'sha512', label: 'SHA-512', bits: 512 },
  { id: 'crc32', label: 'CRC-32', bits: 32, weak: true },
];

const SUBTLE: Partial<Record<HashAlgo, string>> = { sha1: 'SHA-1', sha256: 'SHA-256', sha384: 'SHA-384', sha512: 'SHA-512' };

export const hasHmac = (a: HashAlgo) => a in SUBTLE;

export const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

export function toBase64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

// ---- MD5 (RFC 1321) ----

const S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0);

export function md5(data: Uint8Array): Uint8Array {
  const len = data.length;
  const padded = new Uint8Array(((len + 8) >> 6) * 64 + 64);
  padded.set(data);
  padded[len] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, (len * 8) >>> 0, true);
  view.setUint32(padded.length - 4, Math.floor(len / 0x20000000), true);

  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const M = new Uint32Array(16);
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) M[i] = view.getUint32(off + i * 4, true);
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F: number, g: number;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + K[i] + M[g]) >>> 0;
      A = D;
      D = C;
      C = B;
      B = (B + ((F << S[i]) | (F >>> (32 - S[i])))) >>> 0;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  const out = new Uint8Array(16);
  const ov = new DataView(out.buffer);
  [a0, b0, c0, d0].forEach((v, i) => ov.setUint32(i * 4, v, true));
  return out;
}

// ---- CRC-32 (IEEE, as in zip and PNG) ----

let CRC_TABLE: Uint32Array | null = null;
export function crc32(data: Uint8Array): Uint8Array {
  if (!CRC_TABLE) {
    CRC_TABLE = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      CRC_TABLE[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  c = (c ^ 0xffffffff) >>> 0;
  return new Uint8Array([c >>> 24, (c >>> 16) & 0xff, (c >>> 8) & 0xff, c & 0xff]);
}

export async function digest(algo: HashAlgo, data: Uint8Array): Promise<Uint8Array> {
  if (algo === 'md5') return md5(data);
  if (algo === 'crc32') return crc32(data);
  return new Uint8Array(await crypto.subtle.digest(SUBTLE[algo]!, data as BufferSource));
}

export async function hmac(algo: HashAlgo, key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const name = SUBTLE[algo];
  if (!name) throw new Error(`HMAC is not available for ${algo}.`);
  const k = await crypto.subtle.importKey('raw', key as BufferSource, { name: 'HMAC', hash: name }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data as BufferSource));
}

/** Compares a pasted hash with a computed one, ignoring case, spaces and a 0x. */
export function sameHash(pasted: string, hex: string, b64: string): boolean {
  const p = pasted.trim().replace(/^0x/i, '').replace(/\s+/g, '');
  if (!p) return false;
  return p.toLowerCase() === hex.toLowerCase() || p === b64 || p === b64.replace(/=+$/, '');
}
