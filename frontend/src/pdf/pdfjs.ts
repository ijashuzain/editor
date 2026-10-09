import * as pdfjs from 'pdfjs-dist';
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { FontFamily } from '../model/types';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

/** Font data and character maps copied into public/ by scripts/copy-pdfjs-assets.mjs. */
const ASSETS = `${import.meta.env.BASE_URL}pdfjs/`;

const docs = new Map<string, Promise<PDFDocumentProxy>>();

export class PasswordError extends Error {
  constructor() {
    super('This PDF is password-protected. Remove the password, then open it again.');
  }
}

/** Open (or reuse) a pdf.js document for a source. pdf.js takes ownership of the buffer, so it gets a copy. */
export function getDoc(sourceId: string, bytes: Uint8Array): Promise<PDFDocumentProxy> {
  let p = docs.get(sourceId);
  if (!p) {
    p = pdfjs
      .getDocument({
        data: bytes.slice(),
        isEvalSupported: false,
        standardFontDataUrl: `${ASSETS}standard_fonts/`,
        cMapUrl: `${ASSETS}cmaps/`,
        cMapPacked: true,
      })
      .promise.catch((e: unknown) => {
      docs.delete(sourceId);
      if ((e as { name?: string })?.name === 'PasswordException') throw new PasswordError();
      throw new Error('This file could not be opened. It may be damaged or not a PDF.');
    });
    docs.set(sourceId, p);
  }
  return p;
}

export function closeDoc(sourceId: string) {
  docs.get(sourceId)?.then((d) => d.destroy()).catch(() => {});
  docs.delete(sourceId);
}

export interface PageInfo {
  width: number;
  height: number;
  rotation: number;
}

export async function pageInfos(doc: PDFDocumentProxy): Promise<PageInfo[]> {
  const out: PageInfo[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const p = await doc.getPage(i);
    const vp = p.getViewport({ scale: 1, rotation: 0 });
    out.push({ width: vp.width, height: vp.height, rotation: p.rotate });
  }
  return out;
}

/** Render a page unrotated into a canvas at the given scale. Returns a cancel function. */
export function renderInto(
  page: PDFPageProxy,
  canvas: HTMLCanvasElement,
  scale: number,
): { promise: Promise<void>; cancel: () => void } {
  const vp = page.getViewport({ scale, rotation: 0 });
  const w = Math.max(1, Math.floor(vp.width));
  const h = Math.max(1, Math.floor(vp.height));
  // Draw into an offscreen canvas first so the visible one never flashes blank.
  const tmp = document.createElement('canvas');
  tmp.width = w;
  tmp.height = h;
  const ctx = tmp.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  const task = page.render({ canvasContext: ctx, viewport: vp });
  const promise = task.promise.then(() => {
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d')!.drawImage(tmp, 0, 0);
  });
  return { promise, cancel: () => task.cancel() };
}

export interface TextLine {
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Baseline y. */
  base: number;
  size: number;
  font: FontFamily;
  bold: boolean;
  italic: boolean;
  /** The font's name in the PDF, such as "ABCDEF+Calibri-Bold", when pdf.js knows it. */
  fontName: string;
}

/** Text lines on a page in unrotated page coordinates (points, top-left origin). Rotated text is skipped. */
export async function textLines(page: PDFPageProxy): Promise<TextLine[]> {
  const vp = page.getViewport({ scale: 1, rotation: 0 });
  const content = await page.getTextContent();
  const runs: TextLine[] = [];
  for (const item of content.items) {
    if (!('str' in item) || !item.str.trim()) continue;
    const t = pdfjs.Util.transform(vp.transform, item.transform);
    if (Math.abs(t[1]) > 0.01 || Math.abs(t[2]) > 0.01) continue;
    const size = Math.abs(t[3]) || Math.hypot(t[2], t[3]);
    const style = content.styles[item.fontName];
    const asc = style?.ascent && style.ascent > 0.4 ? style.ascent : 0.8;
    const meta = fontMeta(page, item.fontName, style?.fontFamily);
    runs.push({
      text: item.str,
      x: t[4],
      y: t[5] - size * asc,
      w: item.width,
      h: size * (asc + 0.22),
      size,
      base: t[5],
      ...meta,
    });
  }
  // Merge runs that sit on the same baseline with a small gap.
  runs.sort((a, b) => a.base - b.base || a.x - b.x);
  const lines: TextLine[] = [];
  for (const r of runs) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.base - r.base) < r.size * 0.3 && r.x - (last.x + last.w) < r.size * 1.2 && r.x >= last.x) {
      const gap = r.x - (last.x + last.w);
      last.text += (gap > r.size * 0.15 && !last.text.endsWith(' ') && !r.text.startsWith(' ') ? ' ' : '') + r.text;
      last.w = r.x + r.w - last.x;
      last.h = Math.max(last.h, r.h);
      last.size = Math.max(last.size, r.size);
    } else {
      lines.push({ ...r });
    }
  }
  return lines;
}

function fontMeta(page: PDFPageProxy, fontName: string, generic?: string): { font: FontFamily; bold: boolean; italic: boolean; fontName: string } {
  let name = '';
  let font: FontFamily = generic === 'serif' ? 'times' : generic === 'monospace' ? 'courier' : 'helvetica';
  try {
    if (page.commonObjs.has(fontName)) {
      const f = page.commonObjs.get(fontName) as { name?: string; isSerifFont?: boolean; isMonospace?: boolean };
      name = f.name || '';
      if (f.isMonospace) font = 'courier';
      else if (f.isSerifFont) font = 'times';
    }
  } catch {
    // Font not loaded yet; fall back to the generic family.
  }
  const n = name.toLowerCase();
  if (/courier|mono|consol/.test(n)) font = 'courier';
  else if (/times|serif|georgia|garamond|cambria|book/.test(n) && !/sans/.test(n)) font = 'times';
  return { font, bold: /bold|black|heavy|semibold/.test(n), italic: /italic|oblique/.test(n), fontName: name };
}

export { pdfjs };
