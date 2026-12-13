// Client for the text-replacement service. The browser sends the PDF it has
// already built plus a list of text edits; the server removes the original
// lines for real and draws the new text, keeping the original font when it can.

import type { DocState, TextObj } from '../model/types';
import { cssWeight } from '../model/geometry';

const API = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export interface ServerLimits {
  maxPages: number;
  maxBytes: number;
  compressMaxPages: number;
  compressMaxBytes: number;
}

export interface ServerEdit {
  page: number;
  remove?: { x: number; y: number; w: number; h: number; base: number; size: number };
  text: string;
  x: number;
  baseline: number;
  size: number;
  lineHeight: number;
  color: string;
  opacity: number;
  family: TextObj['font'];
  bold: boolean;
  italic: boolean;
  align: TextObj['align'];
  keepFont: boolean;
  gfamily?: string;
  weight?: number;
}

export interface FontNote {
  edit: number;
  font: string | null;
  original?: boolean;
  note?: string | null;
}

export class ServerError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function checkServer(): Promise<ServerLimits | null> {
  try {
    const r = await fetch(`${API}/api/health`, { cache: 'no-store' });
    if (!r.ok) return null;
    const j = await r.json();
    if (typeof j.maxPages !== 'number' || typeof j.maxBytes !== 'number') return null;
    return {
      maxPages: j.maxPages,
      maxBytes: j.maxBytes,
      compressMaxPages: j.compressMaxPages ?? 100,
      compressMaxBytes: j.compressMaxBytes ?? 30 * 1024 * 1024,
    };
  } catch {
    return null;
  }
}

// Characters the standard PDF fonts can draw (WinAnsi). Anything else needs the server.
const WIN_ANSI_EXTRA = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ');
export const isWinAnsi = (s: string) => [...s].every((c) => c.charCodeAt(0) < 0x100 || WIN_ANSI_EXTRA.has(c));

/**
 * Which text objects the server should draw: every line edited with the
 * edit-text tool (so the original is removed), and any added text the
 * built-in fonts cannot draw.
 */
export function serverTexts(state: DocState): TextObj[] {
  return state.objects.filter((o): o is TextObj => o.type === 'text' && (!!o.source || !isWinAnsi(o.text)));
}

/**
 * `firstBaseline` comes from ./export; it is passed in so that this module, which
 * every page loads, does not pull pdf-lib and fontkit into the first download.
 */
export function toServerEdits(state: DocState, texts: TextObj[], firstBaseline: (t: TextObj) => number): ServerEdit[] {
  const pageIndex = new Map(state.pages.map((p, i) => [p.id, i]));
  return texts.map((t) => ({
    page: pageIndex.get(t.pageId) ?? 0,
    remove: t.source ? { x: t.source.x, y: t.source.y, w: t.source.w, h: t.source.h, base: t.source.base, size: t.source.size } : undefined,
    text: t.text,
    x: t.x,
    baseline: t.y + firstBaseline(t),
    size: t.size,
    lineHeight: t.lineHeight,
    color: /^#[0-9a-f]{6}$/i.test(t.color) ? t.color : '#111111',
    opacity: t.opacity,
    family: t.font,
    bold: t.bold,
    italic: t.italic,
    align: t.align,
    keepFont: !!t.source && sameFont(t),
    gfamily: t.family,
    weight: cssWeight(t),
  }));
}

/** True when the user kept the font the edit-text tool picked for the original line. */
function sameFont(t: TextObj): boolean {
  const s = t.source!;
  if (s.family || t.family) return s.family === t.family && s.weight === t.weight && s.italic === t.italic;
  return s.font === t.font && s.bold === t.bold && s.italic === t.italic;
}

export async function replaceOnServer(pdf: Uint8Array, edits: ServerEdit[]): Promise<{ bytes: Uint8Array; notes: FontNote[] }> {
  const body = new FormData();
  body.append('file', new Blob([pdf], { type: 'application/pdf' }), 'document.pdf');
  body.append('edits', JSON.stringify(edits));
  let r: Response;
  try {
    r = await fetch(`${API}/api/replace-text`, { method: 'POST', body });
  } catch {
    throw new ServerError('The text editing server could not be reached.', 0);
  }
  if (!r.ok) {
    let message = r.status >= 500 ? 'The text editing server is not available right now.' : `The text editing server rejected the file (${r.status}).`;
    try {
      const j = await r.json();
      if (typeof j.error === 'string') message = j.error;
    } catch {
      // Not JSON, for example a proxy error page.
    }
    throw new ServerError(message, r.status);
  }
  let notes: FontNote[] = [];
  try {
    notes = JSON.parse(r.headers.get('X-Editor-Report') || '{}').fonts ?? [];
  } catch {
    notes = [];
  }
  return { bytes: new Uint8Array(await r.arrayBuffer()), notes };
}

export type CompressLevel = 'low' | 'recommended' | 'strong';

export interface CompressResult {
  bytes: Uint8Array;
  before: number;
  after: number;
  unchanged: boolean;
}

/** Compress on the server. Text stays selectable; images are downsampled.
 * `onUpload` reports real upload progress (0–100); after 100 the server is compressing. */
export function compressOnServer(file: Blob, level: CompressLevel, onUpload?: (percent: number) => void): Promise<CompressResult> {
  return new Promise((resolve, reject) => {
    const body = new FormData();
    body.append('file', file, 'document.pdf');
    body.append('level', level);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API}/api/compress`);
    xhr.responseType = 'arraybuffer';
    xhr.upload.onprogress = (e) => e.lengthComputable && onUpload?.(Math.round((e.loaded / e.total) * 100));
    xhr.upload.onload = () => onUpload?.(100);
    xhr.onerror = () => reject(new ServerError('The compression server could not be reached.', 0));
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        let message = xhr.status >= 500 && xhr.status !== 503 ? 'The compression server is not available right now.' : `Compression failed (${xhr.status}).`;
        try {
          const j = JSON.parse(new TextDecoder().decode(xhr.response as ArrayBuffer));
          if (typeof j.error === 'string') message = j.error;
        } catch {
          // Not JSON, for example a proxy error page.
        }
        reject(new ServerError(message, xhr.status));
        return;
      }
      const bytes = new Uint8Array(xhr.response as ArrayBuffer);
      let info = { before: file.size, after: bytes.byteLength, unchanged: false };
      try {
        info = { ...info, ...JSON.parse(xhr.getResponseHeader('X-Editor-Compress') || '{}') };
      } catch {
        // Sizes from the bytes themselves are good enough.
      }
      resolve({ bytes, before: info.before, after: info.after, unchanged: info.unchanged });
    };
    xhr.send(body);
  });
}

/**
 * For downloads built entirely in the browser: the server applies the same
 * preparation time as server-side downloads. Never blocks the download for
 * long: gives up after 15 seconds or on any error.
 */
export async function prepareOnServer(): Promise<void> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15_000);
  try {
    await fetch(`${API}/api/prepare`, { method: 'POST', signal: ctrl.signal });
  } catch {
    // Offline or slow: carry on with the download.
  } finally {
    clearTimeout(timer);
  }
}
