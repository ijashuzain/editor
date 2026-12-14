// Base64 for text (as UTF-8) and files. URL-safe mode swaps +/ for -_ and drops
// the = padding, as used in JWTs and URLs. Decoding accepts either form, with or
// without padding, spaces and line breaks, and data: URLs.

const CHUNK = 0x8000;

export function bytesToBase64(bytes: Uint8Array, urlSafe = false): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += CHUNK) bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  const b64 = btoa(bin);
  return urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64;
}

export class Base64Error extends Error {}

/** Strips a data: URL prefix and whitespace; returns the MIME type when there was one. */
export function cleanBase64(input: string): { data: string; mime?: string } {
  let s = input.trim();
  let mime: string | undefined;
  const m = /^data:([^;,]*)(?:;[^,]*)?,/i.exec(s);
  if (m) {
    mime = m[1] || undefined;
    s = s.slice(m[0].length);
  }
  return { data: s.replace(/\s+/g, ''), mime };
}

export function base64ToBytes(input: string): Uint8Array {
  let s = cleanBase64(input).data.replace(/-/g, '+').replace(/_/g, '/');
  if (/[^A-Za-z0-9+/=]/.test(s)) throw new Base64Error('This is not Base64: it has characters other than A–Z, a–z, 0–9, + / - _ and =.');
  s = s.replace(/=+$/, '');
  if (s.length % 4 === 1) throw new Base64Error('This Base64 is cut off: its length is not possible.');
  s += '='.repeat((4 - (s.length % 4)) % 4);
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export const encodeText = (text: string, urlSafe = false) => bytesToBase64(new TextEncoder().encode(text), urlSafe);

/** Decodes to text. `binary` is true when the bytes are not valid UTF-8 (likely a file). */
export function decodeText(b64: string): { text: string; binary: boolean; bytes: Uint8Array } {
  const bytes = base64ToBytes(b64);
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), binary: false, bytes };
  } catch {
    return { text: new TextDecoder().decode(bytes), binary: true, bytes };
  }
}

/** A file type guessed from the first bytes, for naming a decoded file. */
export function sniff(bytes: Uint8Array): { mime: string; ext: string } {
  const h = (n: number) => Array.from(bytes.subarray(0, n), (b) => b.toString(16).padStart(2, '0')).join('');
  if (h(8) === '89504e470d0a1a0a') return { mime: 'image/png', ext: 'png' };
  if (h(3) === 'ffd8ff') return { mime: 'image/jpeg', ext: 'jpg' };
  if (h(4) === '47494638') return { mime: 'image/gif', ext: 'gif' };
  if (h(4) === '25504446') return { mime: 'application/pdf', ext: 'pdf' };
  if (h(4) === '504b0304') return { mime: 'application/zip', ext: 'zip' };
  if (h(4) === '52494646' && String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP') return { mime: 'image/webp', ext: 'webp' };
  if (String.fromCharCode(...bytes.subarray(4, 12)).startsWith('ftypavif')) return { mime: 'image/avif', ext: 'avif' };
  return { mime: 'application/octet-stream', ext: 'bin' };
}

const EXT: Record<string, string> = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/avif': 'avif', 'image/svg+xml': 'svg',
  'application/pdf': 'pdf', 'application/zip': 'zip', 'application/json': 'json', 'text/plain': 'txt', 'text/html': 'html', 'text/css': 'css',
};
export const extFor = (mime: string) => EXT[mime] ?? 'bin';
