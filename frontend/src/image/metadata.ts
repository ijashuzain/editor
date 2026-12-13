// Reads and removes the hidden data cameras and phones store in photos (EXIF:
// camera, date, GPS location; XMP; IPTC; text comments). JPEG, PNG and WebP are
// cleaned without re-encoding, so quality is untouched. The colour profile is
// kept so colours look the same, and a JPEG's rotation flag is kept so the
// photo stays upright.

export type ImageKind = 'jpeg' | 'png' | 'webp' | 'other';

export function sniff(b: Uint8Array): ImageKind {
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return 'webp';
  return 'other';
}

function ascii(b: Uint8Array, at: number, len: number) {
  let s = '';
  for (let i = 0; i < len && at + i < b.length; i++) s += String.fromCharCode(b[at + i]);
  return s;
}

export interface ExifSummary {
  make?: string;
  model?: string;
  software?: string;
  date?: string;
  orientation?: number;
  gps?: { lat: number; lon: number };
  /** Kinds of metadata found, for the summary line ("EXIF", "XMP", …). */
  blocks: string[];
}

/* ---------- EXIF (TIFF) parsing ---------- */

const TAGS = { make: 0x010f, model: 0x0110, orientation: 0x0112, software: 0x0131, dateTime: 0x0132, exifIfd: 0x8769, gpsIfd: 0x8825, dateOriginal: 0x9003 };
const TYPE_SIZE: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

interface Entry {
  tag: number;
  type: number;
  count: number;
  valueAt: number;
}

/** Parse a TIFF block (the part after "Exif\0\0"). Returns null if it isn't one. */
export function parseTiff(t: Uint8Array): Omit<ExifSummary, 'blocks'> | null {
  if (t.length < 8) return null;
  const le = t[0] === 0x49 && t[1] === 0x49;
  if (!le && !(t[0] === 0x4d && t[1] === 0x4d)) return null;
  const dv = new DataView(t.buffer, t.byteOffset, t.byteLength);
  const u16 = (o: number) => dv.getUint16(o, le);
  const u32 = (o: number) => dv.getUint32(o, le);
  const inRange = (o: number, n: number) => o >= 0 && o + n <= t.length;

  const readIfd = (at: number): Entry[] => {
    if (!inRange(at, 2)) return [];
    const n = u16(at);
    const out: Entry[] = [];
    for (let i = 0; i < n; i++) {
      const e = at + 2 + i * 12;
      if (!inRange(e, 12)) break;
      const type = u16(e + 2);
      const count = u32(e + 4);
      const bytes = (TYPE_SIZE[type] ?? 1) * count;
      out.push({ tag: u16(e), type, count, valueAt: bytes <= 4 ? e + 8 : u32(e + 8) });
    }
    return out;
  };
  const str = (e?: Entry) => {
    if (!e || e.type !== 2 || !inRange(e.valueAt, e.count)) return undefined;
    return ascii(t, e.valueAt, e.count).replace(/\0+$/, '').trim() || undefined;
  };
  const short = (e?: Entry) => (e && inRange(e.valueAt, 2) ? (e.type === 3 ? u16(e.valueAt) : u32(e.valueAt)) : undefined);
  const long = (e?: Entry) => (e && inRange(e.valueAt, 4) ? u32(e.valueAt) : undefined);
  const rationals = (e?: Entry) => {
    if (!e || e.type !== 5 || !inRange(e.valueAt, 8 * e.count)) return undefined;
    return Array.from({ length: e.count }, (_, i) => {
      const d = u32(e.valueAt + i * 8 + 4);
      return d ? u32(e.valueAt + i * 8) / d : 0;
    });
  };

  const ifd0 = readIfd(u32(4));
  const find = (list: Entry[], tag: number) => list.find((e) => e.tag === tag);
  const exifAt = long(find(ifd0, TAGS.exifIfd));
  const exif = exifAt ? readIfd(exifAt) : [];
  const gpsAt = long(find(ifd0, TAGS.gpsIfd));
  const gpsIfd = gpsAt ? readIfd(gpsAt) : [];

  let gps: { lat: number; lon: number } | undefined;
  const lat = rationals(find(gpsIfd, 2));
  const lon = rationals(find(gpsIfd, 4));
  if (lat?.length === 3 && lon?.length === 3) {
    const latRef = str(find(gpsIfd, 1)) ?? 'N';
    const lonRef = str(find(gpsIfd, 3)) ?? 'E';
    const deg = (v: number[]) => v[0] + v[1] / 60 + v[2] / 3600;
    gps = { lat: deg(lat) * (latRef === 'S' ? -1 : 1), lon: deg(lon) * (lonRef === 'W' ? -1 : 1) };
    if (gps.lat === 0 && gps.lon === 0) gps = undefined;
  }

  return {
    make: str(find(ifd0, TAGS.make)),
    model: str(find(ifd0, TAGS.model)),
    software: str(find(ifd0, TAGS.software)),
    date: str(find(exif, TAGS.dateOriginal)) ?? str(find(ifd0, TAGS.dateTime)),
    orientation: short(find(ifd0, TAGS.orientation)),
    gps,
  };
}

/** A minimal EXIF block holding only the orientation flag. */
export function orientationOnlyExif(orientation: number): Uint8Array {
  const b = new Uint8Array(6 + 8 + 2 + 12 + 4);
  b.set([0x45, 0x78, 0x69, 0x66, 0, 0]); // "Exif\0\0"
  const dv = new DataView(b.buffer);
  b.set([0x4d, 0x4d], 6); // big-endian
  dv.setUint16(8, 42);
  dv.setUint32(10, 8); // IFD0 right after the header
  dv.setUint16(14, 1); // one entry
  dv.setUint16(16, 0x0112);
  dv.setUint16(18, 3); // SHORT
  dv.setUint32(20, 1);
  dv.setUint16(24, orientation);
  dv.setUint32(28, 0); // no next IFD
  return b;
}

/* ---------- JPEG ---------- */

interface Segment {
  marker: number;
  start: number;
  end: number;
}

function jpegSegments(b: Uint8Array): { segments: Segment[]; scanAt: number } {
  const segments: Segment[] = [];
  let p = 2;
  while (p + 4 <= b.length) {
    if (b[p] !== 0xff) throw new Error('This JPEG looks damaged.');
    const marker = b[p + 1];
    if (marker === 0xff) {
      p++;
      continue;
    }
    if (marker === 0xda || marker === 0xd9) return { segments, scanAt: p };
    const len = (b[p + 2] << 8) | b[p + 3];
    segments.push({ marker, start: p, end: p + 2 + len });
    p += 2 + len;
  }
  return { segments, scanAt: b.length };
}

const isExif = (b: Uint8Array, s: Segment) => s.marker === 0xe1 && ascii(b, s.start + 4, 6) === 'Exif\0\0';

function jpegSummary(b: Uint8Array): ExifSummary {
  const { segments } = jpegSegments(b);
  const blocks = new Set<string>();
  let parsed: Omit<ExifSummary, 'blocks'> | null = null;
  for (const s of segments) {
    if (isExif(b, s)) {
      blocks.add('EXIF');
      parsed ??= parseTiff(b.subarray(s.start + 10, s.end));
    } else if (s.marker === 0xe1) blocks.add('XMP');
    else if (s.marker === 0xed) blocks.add('IPTC');
    else if (s.marker === 0xfe) blocks.add('Comment');
    else if (s.marker >= 0xe3 && s.marker <= 0xef && s.marker !== 0xee) blocks.add('Maker data');
  }
  return { ...(parsed ?? {}), blocks: [...blocks] };
}

/** Keep JFIF (APP0), ICC profile (APP2) and Adobe colour info (APP14); drop the rest. */
function jpegStrip(b: Uint8Array): Uint8Array {
  const { segments, scanAt } = jpegSegments(b);
  let orientation: number | undefined;
  for (const s of segments) if (isExif(b, s)) orientation ??= parseTiff(b.subarray(s.start + 10, s.end))?.orientation;
  const keep = segments.filter((s) => !(s.marker >= 0xe1 && s.marker <= 0xef && s.marker !== 0xe2 && s.marker !== 0xee) && s.marker !== 0xfe);
  const flag = orientation && orientation !== 1 ? orientationOnlyExif(orientation) : null;
  const parts: Uint8Array[] = [b.subarray(0, 2)];
  let i = 0;
  while (i < keep.length && keep[i].marker === 0xe0) parts.push(b.subarray(keep[i].start, keep[i++].end));
  // Put the orientation flag back after JFIF so the photo stays upright.
  if (flag) parts.push(app1(flag));
  for (; i < keep.length; i++) parts.push(b.subarray(keep[i].start, keep[i].end));
  parts.push(b.subarray(scanAt));
  return concat(parts);
}

function app1(payload: Uint8Array) {
  const seg = new Uint8Array(4 + payload.length);
  seg[0] = 0xff;
  seg[1] = 0xe1;
  seg[2] = (payload.length + 2) >> 8;
  seg[3] = (payload.length + 2) & 0xff;
  seg.set(payload, 4);
  return seg;
}

/* ---------- PNG ---------- */

const PNG_DROP = new Set(['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME']);

function pngChunks(b: Uint8Array) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const out: { type: string; start: number; end: number; data: Uint8Array }[] = [];
  let p = 8;
  while (p + 12 <= b.length) {
    const len = dv.getUint32(p);
    const type = ascii(b, p + 4, 4);
    out.push({ type, start: p, end: p + 12 + len, data: b.subarray(p + 8, p + 8 + len) });
    p += 12 + len;
    if (type === 'IEND') break;
  }
  return out;
}

function pngSummary(b: Uint8Array): ExifSummary {
  const blocks = new Set<string>();
  let parsed: Omit<ExifSummary, 'blocks'> | null = null;
  for (const c of pngChunks(b)) {
    if (c.type === 'eXIf') {
      blocks.add('EXIF');
      parsed ??= parseTiff(c.data);
    } else if (c.type === 'iTXt' && ascii(c.data, 0, 17) === 'XML:com.adobe.xmp') blocks.add('XMP');
    else if (c.type === 'tEXt' || c.type === 'zTXt' || c.type === 'iTXt') blocks.add('Text');
    else if (c.type === 'tIME') blocks.add('Date');
  }
  return { ...(parsed ?? {}), blocks: [...blocks] };
}

function pngStrip(b: Uint8Array): Uint8Array {
  return concat([b.subarray(0, 8), ...pngChunks(b).filter((c) => !PNG_DROP.has(c.type)).map((c) => b.subarray(c.start, c.end))]);
}

/* ---------- WebP ---------- */

function webpChunks(b: Uint8Array) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const out: { type: string; start: number; end: number; data: Uint8Array }[] = [];
  let p = 12;
  while (p + 8 <= b.length) {
    const len = dv.getUint32(p + 4, true);
    const end = Math.min(b.length, p + 8 + len + (len & 1));
    out.push({ type: ascii(b, p, 4), start: p, end, data: b.subarray(p + 8, p + 8 + len) });
    p = end;
  }
  return out;
}

function webpSummary(b: Uint8Array): ExifSummary {
  const blocks = new Set<string>();
  let parsed: Omit<ExifSummary, 'blocks'> | null = null;
  for (const c of webpChunks(b)) {
    if (c.type === 'EXIF') {
      blocks.add('EXIF');
      const d = ascii(c.data, 0, 6) === 'Exif\0\0' ? c.data.subarray(6) : c.data;
      parsed ??= parseTiff(d);
    } else if (c.type === 'XMP ') blocks.add('XMP');
  }
  return { ...(parsed ?? {}), blocks: [...blocks] };
}

function webpStrip(b: Uint8Array): Uint8Array {
  const chunks = webpChunks(b).filter((c) => c.type !== 'EXIF' && c.type !== 'XMP ');
  const parts = chunks.map((c) => {
    const bytes = b.slice(c.start, c.end);
    if (c.type === 'VP8X') bytes[8] &= ~0x0c; // clear the EXIF and XMP flags
    return bytes;
  });
  const body = concat(parts);
  const out = new Uint8Array(12 + body.length);
  out.set(b.subarray(0, 12));
  new DataView(out.buffer).setUint32(4, 4 + body.length, true);
  out.set(body, 12);
  return out;
}

/* ---------- public ---------- */

export function readMetadata(b: Uint8Array): ExifSummary {
  try {
    const kind = sniff(b);
    if (kind === 'jpeg') return jpegSummary(b);
    if (kind === 'png') return pngSummary(b);
    if (kind === 'webp') return webpSummary(b);
  } catch {
    /* fall through */
  }
  return { blocks: [] };
}

/** Remove metadata without re-encoding. Returns null for formats it can't clean in place. */
export function stripMetadata(b: Uint8Array): Uint8Array | null {
  const kind = sniff(b);
  if (kind === 'jpeg') return jpegStrip(b);
  if (kind === 'png') return pngStrip(b);
  if (kind === 'webp') return webpStrip(b);
  return null;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
