// The PDF page tools: split, rotate, reorder, page numbers and watermarks. All of it
// runs in the browser with pdf-lib; nothing is uploaded.
//
// Page numbers and watermarks are placed as the reader sees the page. A page with a
// /Rotate of 90 is shown turned, so "bottom centre" on screen is a side of the page in
// the PDF's own coordinates; visualToUser() does that conversion.

import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import type { PDFFont, PDFImage, PDFPage } from 'pdf-lib';

export class PdfOpenError extends Error {}

/** Open a PDF with pdf-lib, with messages fit to show. */
export async function loadPdf(bytes: Uint8Array): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (e) {
    const msg = String((e as Error)?.message ?? e);
    if (/encrypt/i.test(msg)) throw new PdfOpenError('This PDF is password-protected. Remove the password, then try again.');
    throw new PdfOpenError('This file could not be opened. It may be damaged or not a PDF.');
  }
}

const norm = (a: number) => (((Math.round(a / 90) * 90) % 360) + 360) % 360;

/** A page's /Rotate, as 0, 90, 180 or 270. */
export const pageRotation = (page: PDFPage) => norm(page.getRotation().angle);

/** One page in an output file: which source page, and how many degrees to turn it (clockwise). */
export interface PagePick {
  index: number;
  turn?: number;
}

/** A new PDF from pages of `src`, in the given order, each turned as asked. */
export async function buildPdf(src: PDFDocument, picks: PagePick[]): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  const copied = await out.copyPages(
    src,
    picks.map((p) => p.index),
  );
  copied.forEach((page, i) => {
    const turn = picks[i].turn ?? 0;
    if (turn) page.setRotation(degrees(norm(pageRotation(page) + turn)));
    out.addPage(page);
  });
  out.setProducer('editor');
  return out.save({ useObjectStreams: true });
}

/** Several PDFs from one: one per group of pages. */
export async function splitPdf(src: PDFDocument, groups: number[][]): Promise<Uint8Array[]> {
  const out: Uint8Array[] = [];
  for (const g of groups) out.push(await buildPdf(src, g.map((index) => ({ index }))));
  return out;
}

/* ---------- placing things as the reader sees the page ---------- */

/** The page's visible box: the crop box, with width and height swapped when it is turned sideways. */
export function visualBox(page: PDFPage) {
  const box = page.getCropBox();
  const r = pageRotation(page);
  const sideways = r === 90 || r === 270;
  return { x: box.x, y: box.y, w: box.width, h: box.height, rotation: r, vw: sideways ? box.height : box.width, vh: sideways ? box.width : box.height };
}

/**
 * A point given from the bottom-left of the page as shown (u to the right, v up),
 * in the PDF's own coordinates, plus the angle that makes text read left to right on screen.
 */
export function visualToUser(page: PDFPage, u: number, v: number): { x: number; y: number; angle: number } {
  const b = visualBox(page);
  switch (b.rotation) {
    case 90:
      return { x: b.x + b.w - v, y: b.y + u, angle: 90 };
    case 180:
      return { x: b.x + b.w - u, y: b.y + b.h - v, angle: 180 };
    case 270:
      return { x: b.x + v, y: b.y + b.h - u, angle: 270 };
    default:
      return { x: b.x + u, y: b.y + v, angle: 0 };
  }
}

/** Bottom-left corner (as shown, before turning by `angle`) of a w × h box centred on (cu, cv). */
function centredOrigin(cu: number, cv: number, w: number, h: number, angle: number) {
  const a = (angle * Math.PI) / 180;
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  return { u: cu - (dx * w) / 2 + (dy * h) / 2, v: cv - (dy * w) / 2 - (dx * h) / 2 };
}

/** Pages a tool should change: all of them, or the 0-based indices given. */
const targets = (doc: PDFDocument, pages?: number[]) => (pages ?? doc.getPageIndices()).map((i) => doc.getPage(i));

/** Can the built-in Helvetica write this text? (It covers Western European letters only.) */
export function standardFontCovers(text: string, font?: PDFFont): boolean {
  try {
    if (font) font.widthOfTextAtSize(text, 10);
    else for (const ch of text) if (ch.codePointAt(0)! > 0xff && !'€‘’“”–—•…™'.includes(ch)) return false;
    return true;
  } catch {
    return false;
  }
}

export const hexColor = (hex: string) => {
  const n = parseInt(hex.replace('#', ''), 16) || 0;
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

/* ---------- page numbers ---------- */

export type NumberPosition = 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';
export type NumberFormat = 'n' | 'page-n' | 'page-n-of-total' | 'n-of-total';

export interface PageNumberOptions {
  position: NumberPosition;
  format: NumberFormat;
  /** The number printed on the first numbered page. */
  start: number;
  /** 0-based index of the first page that gets a number; earlier pages (a cover) stay blank. */
  firstPage: number;
  /** 0-based index of the last page that gets a number. Defaults to the last page. */
  lastPage?: number;
  size: number;
  /** Distance from the page edge, in points. */
  margin: number;
  color: string;
  bold?: boolean;
  /** The "of N" number, when it isn't the last number printed (used for one-page previews). */
  total?: number;
}

export function numberLabel(format: NumberFormat, n: number, total: number): string {
  switch (format) {
    case 'page-n':
      return `Page ${n}`;
    case 'page-n-of-total':
      return `Page ${n} of ${total}`;
    case 'n-of-total':
      return `${n} / ${total}`;
    default:
      return `${n}`;
  }
}

export async function addPageNumbers(doc: PDFDocument, o: PageNumberOptions): Promise<Uint8Array> {
  const font = await doc.embedFont(o.bold ? StandardFonts.HelveticaBold : StandardFonts.Helvetica);
  const count = doc.getPageCount();
  const first = Math.max(0, Math.min(count - 1, o.firstPage));
  const last = Math.max(first, Math.min(count - 1, o.lastPage ?? count - 1));
  const total = o.total ?? o.start + (last - first);
  const color = hexColor(o.color);
  const cap = font.heightAtSize(o.size, { descender: false });
  for (let i = first; i <= last; i++) {
    const page = doc.getPage(i);
    const label = numberLabel(o.format, o.start + (i - first), total);
    const w = font.widthOfTextAtSize(label, o.size);
    const b = visualBox(page);
    const [vert, horiz] = o.position.split('-');
    const u = horiz === 'left' ? o.margin : horiz === 'right' ? b.vw - o.margin - w : (b.vw - w) / 2;
    const v = vert === 'top' ? b.vh - o.margin - cap : o.margin;
    const p = visualToUser(page, u, v);
    page.drawText(label, { x: p.x, y: p.y, size: o.size, font, color, rotate: degrees(p.angle) });
  }
  doc.setProducer('editor');
  return doc.save({ useObjectStreams: true });
}

/* ---------- watermark ---------- */

export type MarkPosition = 'center' | 'tile' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export type Mark =
  | { kind: 'text'; text: string; size: number; color: string; bold?: boolean }
  /** A PNG or JPG; `width` in points, or `widthFrac` as a share of the page's visible width. */
  | { kind: 'image'; bytes: Uint8Array; type: 'png' | 'jpg'; aspect: number; width?: number; widthFrac?: number };

export interface WatermarkOptions {
  mark: Mark;
  position: MarkPosition;
  /** Degrees, counter-clockwise as seen on screen. Used for centre and tiled marks. */
  angle: number;
  /** 0 to 1. */
  opacity: number;
  /** 0-based page indices; all pages when left out. */
  pages?: number[];
  margin?: number;
}

export async function addWatermark(doc: PDFDocument, o: WatermarkOptions): Promise<Uint8Array> {
  const margin = o.margin ?? 28;
  let font: PDFFont | null = null;
  let image: PDFImage | null = null;
  const m = o.mark;
  if (m.kind === 'text') {
    font = await doc.embedFont(m.bold === false ? StandardFonts.Helvetica : StandardFonts.HelveticaBold);
    if (!standardFontCovers(m.text, font)) throw new Error('This text has letters the built-in font can’t write.');
  } else {
    image = m.type === 'png' ? await doc.embedPng(m.bytes) : await doc.embedJpg(m.bytes);
  }
  const color = m.kind === 'text' ? hexColor(m.color) : rgb(0, 0, 0);

  for (const page of targets(doc, o.pages)) {
    const b = visualBox(page);
    let w: number;
    let h: number;
    if (m.kind === 'text') {
      w = font!.widthOfTextAtSize(m.text, m.size);
      h = font!.heightAtSize(m.size, { descender: false });
    } else {
      w = m.width ?? (m.widthFrac ?? 0.4) * b.vw;
      h = w / m.aspect;
    }
    const angle = o.position === 'center' || o.position === 'tile' ? o.angle : 0;

    const drawAt = (cu: number, cv: number) => {
      const origin = centredOrigin(cu, cv, w, h, angle);
      const p = visualToUser(page, origin.u, origin.v);
      const rotate = degrees(p.angle + angle);
      if (m.kind === 'text') page.drawText(m.text, { x: p.x, y: p.y, size: m.size, font: font!, color, rotate, opacity: o.opacity });
      else page.drawImage(image!, { x: p.x, y: p.y, width: w, height: h, rotate, opacity: o.opacity });
    };

    if (o.position === 'center') drawAt(b.vw / 2, b.vh / 2);
    else if (o.position === 'tile') {
      // A staggered grid, spaced by the mark's turned size so marks don't touch.
      const a = (angle * Math.PI) / 180;
      const bw = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a));
      const bh = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a));
      const stepX = Math.max(bw * 1.4, 60);
      const stepY = Math.max(bh * 1.8, 60);
      let row = 0;
      for (let cv = stepY / 2; cv < b.vh + stepY / 2; cv += stepY, row++) {
        for (let cu = (row % 2 ? stepX : stepX / 2) - stepX / 2; cu < b.vw + stepX; cu += stepX) drawAt(cu, cv);
      }
    } else {
      const [vert, horiz] = o.position.split('-');
      drawAt(horiz === 'left' ? margin + w / 2 : b.vw - margin - w / 2, vert === 'top' ? b.vh - margin - h / 2 : margin + h / 2);
    }
  }
  doc.setProducer('editor');
  return doc.save({ useObjectStreams: true });
}
