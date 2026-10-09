import {
  BlendMode,
  LineCapStyle,
  PDFDocument,
  PDFFont,
  PDFImage,
  PDFPage,
  StandardFonts,
  degrees,
  rgb,
} from 'pdf-lib';
import { arrowHead, cssWeight, inkPath } from '../model/geometry';
import { covers, fontBytes, fontMetrics, fontkit } from './fonts';
import type { DocState, EditObj, FontFamily, Source, TextObj } from '../model/types';

export interface ExportResult {
  bytes: Uint8Array;
  warnings: string[];
}

/** Font ascent and descent as fractions of the size, matching the CSS fallbacks used on screen. */
const METRICS: Record<FontFamily, { a: number; d: number }> = {
  helvetica: { a: 0.905, d: 0.212 },
  times: { a: 0.891, d: 0.216 },
  courier: { a: 0.833, d: 0.3 },
};

const STD: Record<FontFamily, [StandardFonts, StandardFonts, StandardFonts, StandardFonts]> = {
  // regular, bold, italic, bold italic
  helvetica: [StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.HelveticaOblique, StandardFonts.HelveticaBoldOblique],
  times: [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold, StandardFonts.TimesRomanItalic, StandardFonts.TimesRomanBoldItalic],
  courier: [StandardFonts.Courier, StandardFonts.CourierBold, StandardFonts.CourierOblique, StandardFonts.CourierBoldOblique],
};

export function hexToRgb(hex: string) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0');
  const n = parseInt(full.slice(0, 6), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/** Baseline offset of the first line from the top of a text box, as on screen. */
export function firstBaseline(t: Pick<TextObj, 'font' | 'size' | 'lineHeight' | 'family' | 'weight' | 'bold' | 'italic'>): number {
  const m = (t.family && fontMetrics(t.family, cssWeight(t), t.italic)) || METRICS[t.font];
  return ((t.lineHeight - (m.a + m.d)) / 2 + m.a) * t.size;
}

function dataUrlBytes(url: string): { bytes: Uint8Array; mime: string } {
  const [head, body] = url.split(',', 2);
  const mime = head.slice(5).split(';')[0];
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes, mime };
}

export async function exportPdf(sources: Source[], state: DocState, title?: string): Promise<ExportResult> {
  const out = await PDFDocument.create();
  out.registerFontkit(fontkit);
  const warnings = new Set<string>();
  const loaded = new Map<string, PDFDocument>();
  const fonts = new Map<string, PDFFont>();
  const images = new Map<string, PDFImage>();

  const font = async (t: TextObj) => {
    if (t.family) {
      const w = cssWeight(t);
      const gkey = `g:${t.family}:${w}:${t.italic ? 1 : 0}`;
      if (!fonts.has(gkey)) {
        try {
          const bytes = await fontBytes(t.family, w, t.italic);
          fonts.set(gkey, await out.embedFont(bytes, { subset: true }));
        } catch {
          warnings.add(`The font ${t.family} could not be loaded, so a standard font was used instead.`);
        }
      }
      if (fonts.has(gkey) && covers(t.family, w, t.italic, t.text)) return fonts.get(gkey)!;
      if (fonts.has(gkey)) warnings.add(`${t.family} has no glyphs for some characters, so a standard font was used for that text.`);
    }
    const key = `${t.font}:${t.bold ? 1 : 0}${t.italic ? 1 : 0}`;
    if (!fonts.has(key)) {
      const idx = (t.bold ? 1 : 0) + (t.italic ? 2 : 0);
      fonts.set(key, await out.embedFont(STD[t.font][idx]));
    }
    return fonts.get(key)!;
  };

  const image = async (src: string) => {
    if (!images.has(src)) {
      const { bytes, mime } = dataUrlBytes(src);
      images.set(src, mime === 'image/jpeg' ? await out.embedJpg(bytes) : await out.embedPng(bytes));
    }
    return images.get(src)!;
  };

  for (const ref of state.pages) {
    let page: PDFPage;
    if (ref.src) {
      let doc = loaded.get(ref.src.sourceId);
      if (!doc) {
        const s = sources.find((x) => x.id === ref.src!.sourceId);
        if (!s) throw new Error('A page refers to a file that is no longer open.');
        doc = await PDFDocument.load(s.bytes, { updateMetadata: false });
        loaded.set(s.id, doc);
      }
      [page] = await out.copyPages(doc, [ref.src.index]);
      out.addPage(page);
    } else {
      page = out.addPage([ref.width, ref.height]);
    }
    page.setRotation(degrees(ref.rotation));

    const box = page.getCropBox();
    const X = (x: number) => box.x + x;
    const Y = (y: number) => box.y + box.height - y;

    for (const o of state.objects.filter((x) => x.pageId === ref.id)) {
      await draw(page, o, { X, Y, box, font, image, warnings });
    }
  }

  out.setProducer('editor');
  out.setCreator('editor');
  if (title) out.setTitle(title);
  const bytes = await out.save({ useObjectStreams: true });
  return { bytes, warnings: [...warnings] };
}

interface Ctx {
  X: (x: number) => number;
  Y: (y: number) => number;
  box: { x: number; y: number; width: number; height: number };
  font: (t: TextObj) => Promise<PDFFont>;
  image: (src: string) => Promise<PDFImage>;
  warnings: Set<string>;
}

/** Replace characters the standard fonts cannot encode. */
function encodable(f: PDFFont, s: string, warnings: Set<string>): string {
  let out = '';
  for (const ch of s) {
    try {
      f.encodeText(ch);
      out += ch;
    } catch {
      out += '?';
      warnings.add('Some characters are not supported by the built-in PDF fonts and were replaced with "?".');
    }
  }
  return out;
}

async function draw(page: PDFPage, o: EditObj, c: Ctx) {
  const { X, Y } = c;
  switch (o.type) {
    case 'text': {
      const f = await c.font(o);
      const lines = o.text.split('\n').map((l) => encodable(f, l, c.warnings));
      const widths = lines.map((l) => f.widthOfTextAtSize(l, o.size));
      const W = Math.max(0, ...widths);
      const base = firstBaseline(o);
      lines.forEach((line, i) => {
        if (!line) return;
        const shift = o.align === 'center' ? (W - widths[i]) / 2 : o.align === 'right' ? W - widths[i] : 0;
        page.drawText(line, {
          x: X(o.x + shift),
          y: Y(o.y + base + i * o.size * o.lineHeight),
          size: o.size,
          font: f,
          color: hexToRgb(o.color),
          opacity: o.opacity,
        });
      });
      return;
    }
    case 'rect':
    case 'whiteout':
    case 'highlight':
      page.drawRectangle({
        x: X(o.x),
        y: Y(o.y + o.h),
        width: o.w,
        height: o.h,
        color: o.fill ? hexToRgb(o.fill) : undefined,
        opacity: o.opacity,
        borderColor: o.stroke && o.strokeWidth > 0 ? hexToRgb(o.stroke) : undefined,
        borderWidth: o.stroke ? o.strokeWidth : 0,
        borderOpacity: o.opacity,
        blendMode: o.type === 'highlight' ? BlendMode.Multiply : undefined,
      });
      return;
    case 'ellipse':
      page.drawEllipse({
        x: X(o.x + o.w / 2),
        y: Y(o.y + o.h / 2),
        xScale: o.w / 2,
        yScale: o.h / 2,
        color: o.fill ? hexToRgb(o.fill) : undefined,
        opacity: o.opacity,
        borderColor: o.stroke && o.strokeWidth > 0 ? hexToRgb(o.stroke) : undefined,
        borderWidth: o.stroke ? o.strokeWidth : 0,
        borderOpacity: o.opacity,
      });
      return;
    case 'line':
    case 'arrow': {
      const opts = { thickness: o.strokeWidth, color: hexToRgb(o.stroke), opacity: o.opacity, lineCap: LineCapStyle.Round };
      page.drawLine({
        start: { x: X(o.x1), y: Y(o.y1) },
        end: { x: X(o.x2), y: Y(o.y2) },
        dashArray: o.dashed ? [o.strokeWidth * 3, o.strokeWidth * 2] : undefined,
        ...opts,
      });
      if (o.type === 'arrow') {
        const h = arrowHead(o.x1, o.y1, o.x2, o.y2, o.strokeWidth);
        page.drawLine({ start: { x: X(h[0]), y: Y(h[1]) }, end: { x: X(h[2]), y: Y(h[3]) }, ...opts });
        page.drawLine({ start: { x: X(h[4]), y: Y(h[5]) }, end: { x: X(h[2]), y: Y(h[3]) }, ...opts });
      }
      return;
    }
    case 'ink':
      if (o.points.length < 2) return;
      // drawSvgPath uses SVG coordinates (y down) from the given origin.
      page.drawSvgPath(inkPath(o.points), {
        x: c.box.x,
        y: c.box.y + c.box.height,
        borderColor: hexToRgb(o.stroke),
        borderWidth: o.strokeWidth,
        borderOpacity: o.opacity,
        borderLineCap: LineCapStyle.Round,
      });
      return;
    case 'image': {
      const img = await c.image(o.src);
      page.drawImage(img, { x: X(o.x), y: Y(o.y + o.h), width: o.w, height: o.h, opacity: o.opacity });
      return;
    }
  }
}
