// Shared drawing for the invoice and resume PDFs: pdf-lib with Noto Sans embedded
// (public/fonts, Latin plus currency signs such as ₹, about 110 KB per weight,
// fetched from this site only when a PDF is made). Text is real, selectable text.
// Letters the font doesn't have (Malayalam, Hindi, Arabic, emoji …) can't be
// drawn; `missingChars` finds them so the screen can suggest Print instead, and
// they come out as "?" rather than as blank boxes.

import { PDFDocument, rgb } from 'pdf-lib';
import type { PDFFont, PDFPage, RGB } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import type { Paper } from './invoice';

export { missingChars, pdfName, pdfSafe } from './chars';
import { pdfSafe } from './chars';

export const PAPER: Record<Paper, [number, number]> = { a4: [595.28, 841.89], letter: [612, 792] };

export function hexColor(hex: string): RGB {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  const n = m ? parseInt(m[1], 16) : 0x111111;
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

export const INK = rgb(0.13, 0.13, 0.12);
export const MUTED = rgb(0.42, 0.42, 0.4);
export const RULE = rgb(0.87, 0.87, 0.85);

let fontBytes: Promise<[ArrayBuffer, ArrayBuffer]> | null = null;

function loadFontBytes(): Promise<[ArrayBuffer, ArrayBuffer]> {
  const get = (name: string) =>
    fetch(`/fonts/${name}.ttf`).then((r) => {
      if (!r.ok) throw new Error('The PDF font couldn’t be loaded. Check your connection and try again.');
      return r.arrayBuffer();
    });
  fontBytes ||= Promise.all([get('NotoSans-Regular'), get('NotoSans-Bold')]).catch((e) => {
    fontBytes = null;
    throw e;
  });
  return fontBytes;
}

export interface Fonts {
  regular: PDFFont;
  bold: PDFFont;
}

/** A new PDF with the fonts embedded. Font bytes can be passed in (tests read them from disk). */
export async function newDoc(title: string, bytes?: [ArrayBuffer | Uint8Array, ArrayBuffer | Uint8Array]): Promise<{ doc: PDFDocument; fonts: Fonts }> {
  const [r, b] = bytes ?? (await loadFontBytes());
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const regular = await doc.embedFont(r, { subset: true });
  const bold = await doc.embedFont(b, { subset: true });
  doc.setTitle(pdfSafe(title) || 'Document');
  doc.setCreator('editor (editor.is-live.dev)');
  doc.setProducer('editor');
  return { doc, fonts: { regular, bold } };
}

/** Split text into lines that fit `width`, breaking at spaces and, for very long words, inside them. */
export function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = [];
  for (const para of pdfSafe(text).split(/\r?\n/)) {
    if (!para.trim()) {
      out.push('');
      continue;
    }
    let line = '';
    for (const word of para.split(/ +/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= width) {
        line = candidate;
        continue;
      }
      if (line) out.push(line);
      // A word wider than the line is cut into pieces.
      let rest = word;
      while (font.widthOfTextAtSize(rest, size) > width && rest.length > 1) {
        let cut = rest.length - 1;
        while (cut > 1 && font.widthOfTextAtSize(rest.slice(0, cut), size) > width) cut--;
        out.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      line = rest;
    }
    out.push(line);
  }
  // Drop blank lines at the end.
  while (out.length && !out[out.length - 1]) out.pop();
  return out;
}

/** Draws top-down on pages of one size, starting a new page when the next block won't fit. */
export class Writer {
  page: PDFPage;
  /** Distance from the top of the page to the next line's top. */
  y: number;
  readonly width: number;
  readonly height: number;
  pages: PDFPage[] = [];
  /** Called after a new page is started (for example to repeat a table header). */
  onNewPage?: () => void;

  constructor(
    readonly doc: PDFDocument,
    readonly fonts: Fonts,
    paper: Paper,
    readonly margin = 48,
    readonly bottom = 56,
  ) {
    [this.width, this.height] = PAPER[paper];
    this.page = this.addPage();
    this.y = margin;
  }

  private addPage() {
    const p = this.doc.addPage([this.width, this.height]);
    this.pages.push(p);
    return p;
  }

  get contentWidth() {
    return this.width - this.margin * 2;
  }

  /** Make room for `h` points, starting a new page when needed. Returns true when it did. */
  need(h: number): boolean {
    if (this.y + h <= this.height - this.bottom || this.y <= this.margin + 1) return false;
    this.page = this.addPage();
    this.y = this.margin;
    this.onNewPage?.();
    return true;
  }

  /** Draw one line with its top at `top` (from the page top). */
  text(s: string, x: number, top: number, size: number, opts: { font?: PDFFont; color?: RGB; align?: 'left' | 'right' | 'center'; width?: number } = {}) {
    const font = opts.font ?? this.fonts.regular;
    const t = pdfSafe(s);
    if (!t) return;
    let dx = x;
    if (opts.align && opts.align !== 'left') {
      const w = font.widthOfTextAtSize(t, size);
      dx = opts.align === 'right' ? x + (opts.width ?? 0) - w : x + ((opts.width ?? 0) - w) / 2;
    }
    // pdf-lib puts text on its baseline; place the baseline about 0.8 em below the top.
    this.page.drawText(t, { x: dx, y: this.height - top - size * 0.82, size, font, color: opts.color ?? INK });
  }

  /** Draw wrapped lines at the cursor, moving it down; returns the lines' height. */
  paragraph(s: string, size: number, opts: { font?: PDFFont; color?: RGB; x?: number; width?: number; lineHeight?: number } = {}) {
    const font = opts.font ?? this.fonts.regular;
    const lh = size * (opts.lineHeight ?? 1.4);
    const lines = wrap(s, font, size, opts.width ?? this.contentWidth);
    for (const line of lines) {
      this.need(lh);
      this.text(line, opts.x ?? this.margin, this.y, size, { font, color: opts.color });
      this.y += lh;
    }
    return lines.length * lh;
  }

  line(x1: number, top: number, x2: number, color = RULE, thickness = 0.75) {
    this.page.drawLine({ start: { x: x1, y: this.height - top }, end: { x: x2, y: this.height - top }, color, thickness });
  }

  /** "Page 1 of 3" at the bottom of every page, when there is more than one. */
  pageNumbers(size = 8.5) {
    if (this.pages.length < 2) return;
    this.pages.forEach((p, i) => {
      const t = `Page ${i + 1} of ${this.pages.length}`;
      const w = this.fonts.regular.widthOfTextAtSize(t, size);
      p.drawText(t, { x: (this.width - w) / 2, y: 28, size, font: this.fonts.regular, color: MUTED });
    });
  }
}

/** A data URL's bytes and image type, for embedding a logo. */
export function dataUrlBytes(url: string): { bytes: Uint8Array; type: 'png' | 'jpg' } | null {
  const m = /^data:image\/(png|jpeg|jpg);base64,(.+)$/.exec(url);
  if (!m) return null;
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes, type: m[1] === 'png' ? 'png' : 'jpg' };
}
