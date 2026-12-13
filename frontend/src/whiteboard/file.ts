// The board file people download and open again, and the clipboard format used to
// copy elements between boards. Anything read in is checked element by element, so
// a damaged or hand-edited file can't break the board.

import { move } from './geometry';
import { uid } from './types';
import type { El } from './types';

export const FORMAT = 'editor-whiteboard';
export const CLIP_FORMAT = 'editor-whiteboard-clip';
export const VERSION = 1;

export interface BoardFile {
  format: typeof FORMAT;
  version: number;
  name: string;
  elements: El[];
  files: Record<string, string>;
}

export function toFile(name: string, elements: El[], files: Record<string, string>): string {
  const used = usedFiles(elements, files);
  return JSON.stringify({ format: FORMAT, version: VERSION, name, elements, files: used } satisfies BoardFile);
}

/** Only the images the elements still use. */
export function usedFiles(elements: El[], files: Record<string, string>) {
  const out: Record<string, string> = {};
  for (const e of elements) if (e.type === 'image' && files[e.file]) out[e.file] = files[e.file];
  return out;
}

const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const str = (v: unknown) => typeof v === 'string';
const color = (v: unknown) => str(v) && (v as string).length < 40 && !/[<>"&]/.test(v as string);

/** A checked copy of one element, or null if it isn't a valid element. */
export function cleanElement(v: unknown): El | null {
  if (!v || typeof v !== 'object') return null;
  const e = v as Record<string, unknown>;
  if (!str(e.id) || !color(e.color)) return null;
  const box = num(e.x) && num(e.y) && num(e.w) && num(e.h);
  const base = { id: e.id as string, color: e.color as string };
  switch (e.type) {
    case 'rect':
    case 'ellipse':
      if (!box || !color(e.fill) || !num(e.size)) return null;
      return { ...base, type: e.type, x: e.x, y: e.y, w: e.w, h: e.h, fill: e.fill, size: e.size, dash: e.dash === true } as El;
    case 'line':
    case 'arrow':
      if (![e.x1, e.y1, e.x2, e.y2, e.size].every(num)) return null;
      return {
        ...base,
        type: e.type,
        x1: e.x1,
        y1: e.y1,
        x2: e.x2,
        y2: e.y2,
        size: e.size,
        dash: e.dash === true,
        from: str(e.from) ? e.from : undefined,
        to: str(e.to) ? e.to : undefined,
      } as El;
    case 'pen':
      if (!Array.isArray(e.points) || e.points.length % 3 || !e.points.every(num) || !num(e.size)) return null;
      return { ...base, type: 'pen', points: e.points as number[], size: e.size as number, pressure: e.pressure === true, highlight: e.highlight === true };
    case 'text':
      if (!box || !str(e.text) || !num(e.fontSize)) return null;
      return { ...base, type: 'text', x: e.x, y: e.y, w: e.w, h: e.h, text: e.text, fontSize: e.fontSize } as El;
    case 'sticky':
      if (!box || !str(e.text) || !color(e.fill)) return null;
      return { ...base, type: 'sticky', x: e.x, y: e.y, w: e.w, h: e.h, text: e.text, fill: e.fill } as El;
    case 'image':
      if (!box || !str(e.file)) return null;
      return { ...base, type: 'image', x: e.x, y: e.y, w: e.w, h: e.h, file: e.file } as El;
    default:
      return null;
  }
}

const isImageUrl = (v: unknown) => str(v) && /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(v as string);

export function cleanFiles(v: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!v || typeof v !== 'object') return out;
  for (const [k, src] of Object.entries(v as Record<string, unknown>)) if (isImageUrl(src)) out[k] = src as string;
  return out;
}

/** Read a board file. Throws with a message people can act on. */
export function parseFile(text: string): Omit<BoardFile, 'format' | 'version'> {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file isn’t a whiteboard file.');
  }
  if (!data || data.format !== FORMAT || !Array.isArray(data.elements)) throw new Error('This file isn’t a whiteboard file.');
  if (typeof data.version === 'number' && data.version > VERSION) throw new Error('This board was saved by a newer version. Reload the page and try again.');
  const elements = (data.elements as unknown[]).map(cleanElement).filter((e): e is El => !!e);
  const files = cleanFiles(data.files);
  return { name: typeof data.name === 'string' && data.name.trim() ? data.name.slice(0, 120) : 'Imported board', elements, files };
}

/* ---------- copy and paste ---------- */

export function toClip(elements: El[], files: Record<string, string>) {
  return JSON.stringify({ format: CLIP_FORMAT, elements, files: usedFiles(elements, files) });
}

export function parseClip(text: string): { elements: El[]; files: Record<string, string> } | null {
  if (!text.startsWith('{') || !text.includes(CLIP_FORMAT)) return null;
  try {
    const data = JSON.parse(text);
    if (data?.format !== CLIP_FORMAT || !Array.isArray(data.elements)) return null;
    return { elements: data.elements.map(cleanElement).filter(Boolean), files: cleanFiles(data.files) };
  } catch {
    return null;
  }
}

/**
 * Copies of elements with new ids, moved by dx, dy. Connectors stay attached only to
 * elements copied with them.
 */
export function cloneElements(els: El[], dx: number, dy: number): El[] {
  const ids = new Map(els.map((e) => [e.id, uid()]));
  return els.map((e) => {
    const c = { ...e, id: ids.get(e.id)! } as El;
    if (c.type === 'line' || c.type === 'arrow') {
      c.from = c.from ? ids.get(c.from) : undefined;
      c.to = c.to ? ids.get(c.to) : undefined;
    }
    if (c.type === 'pen') c.points = c.points.slice();
    return c;
  }).map((e) => (dx || dy ? move(e, dx, dy) : e));
}

