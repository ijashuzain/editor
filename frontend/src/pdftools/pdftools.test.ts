import { describe, expect, it } from 'vitest';
import { PDFDocument, degrees } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PageRangeError, chunks, flatPages, formatPages, parseRanges } from './ranges';
import { addPageNumbers, addWatermark, buildPdf, loadPdf, numberLabel, splitPdf, standardFontCovers, visualToUser } from './ops';

async function makePdf(pages: { w: number; h: number; rotate?: number }[]) {
  const doc = await PDFDocument.create();
  pages.forEach((p, i) => {
    const page = doc.addPage([p.w, p.h]);
    page.drawText(`P${i + 1}`, { x: 20, y: 20, size: 12 });
    if (p.rotate) page.setRotation(degrees(p.rotate));
  });
  return doc.save();
}

/** Where pdf.js shows each text item on the page as the reader sees it (top-left origin). */
async function shown(bytes: Uint8Array, pageNo = 1) {
  const doc = await getDocument({ data: bytes.slice(), isEvalSupported: false, verbosity: 0 }).promise;
  const page = await doc.getPage(pageNo);
  const vp = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const items = content.items
    .filter((i): i is typeof i & { str: string; transform: number[] } => 'str' in i)
    .map((i) => {
      const t = [
        vp.transform[0] * i.transform[0] + vp.transform[2] * i.transform[1],
        vp.transform[1] * i.transform[0] + vp.transform[3] * i.transform[1],
        0,
        0,
        vp.transform[0] * i.transform[4] + vp.transform[2] * i.transform[5] + vp.transform[4],
        vp.transform[1] * i.transform[4] + vp.transform[3] * i.transform[5] + vp.transform[5],
      ];
      // Text runs to the right on screen when its x direction is (+, 0).
      return { str: i.str, x: t[4], y: t[5], horizontal: t[0] > 0 && Math.abs(t[1]) < 1e-6 };
    });
  const out = { width: vp.width, height: vp.height, items };
  await doc.destroy();
  return out;
}

describe('page ranges', () => {
  it('reads singles, ranges and open ends', () => {
    expect(parseRanges('1-3, 5, 8-', 9)).toEqual([[0, 1, 2], [4], [7, 8]]);
    expect(parseRanges('-2; 4 to 5', 6)).toEqual([[0, 1], [3, 4]]);
    expect(parseRanges('3-1', 3)).toEqual([[2, 1, 0]]);
    expect(flatPages(parseRanges('1-3, 2, 5', 5))).toEqual([0, 1, 2, 4]);
  });

  it('explains what is wrong', () => {
    expect(() => parseRanges('', 3)).toThrow(PageRangeError);
    expect(() => parseRanges('a', 3)).toThrow(/isn’t a page/);
    expect(() => parseRanges('2-9', 3)).toThrow(/has 3 pages/);
    expect(() => parseRanges('0', 3)).toThrow(/start at 1/);
  });

  it('writes pages back as text and makes chunks', () => {
    expect(formatPages([4, 0, 1, 2, 7])).toBe('1-3, 5, 8');
    expect(chunks(5, 2)).toEqual([[0, 1], [2, 3], [4]]);
  });
});

describe('PDF page tools', () => {
  it('split, reorder and turn pages', async () => {
    const src = await loadPdf(await makePdf([{ w: 200, h: 300 }, { w: 300, h: 200 }, { w: 200, h: 300, rotate: 90 }]));
    const parts = await splitPdf(src, [[0], [1, 2]]);
    expect(parts).toHaveLength(2);
    expect((await PDFDocument.load(parts[1])).getPageCount()).toBe(2);

    const out = await PDFDocument.load(await buildPdf(src, [{ index: 2, turn: 90 }, { index: 0, turn: -90 }, { index: 1 }]));
    expect(out.getPages().map((p) => p.getRotation().angle)).toEqual([180, 270, 0]);
    expect(out.getPage(2).getWidth()).toBe(300);
  });

  it('refuses password-protected and broken files with a clear message', async () => {
    await expect(loadPdf(new TextEncoder().encode('not a pdf'))).rejects.toThrow(/could not be opened/);
  });

  it('maps visible positions on turned pages', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([200, 300]);
    page.setRotation(degrees(90));
    // Shown 300 wide, 200 high. The visible bottom-left corner is the PDF's bottom-right.
    expect(visualToUser(page, 0, 0)).toEqual({ x: 200, y: 0, angle: 90 });
    page.setRotation(degrees(270));
    expect(visualToUser(page, 10, 0)).toEqual({ x: 0, y: 290, angle: 270 });
  });

  it('numbers pages where the reader sees them, even on turned pages', async () => {
    const bytes = await makePdf([{ w: 200, h: 300 }, { w: 200, h: 300 }, { w: 200, h: 300, rotate: 90 }, { w: 200, h: 300, rotate: 180 }]);
    const doc = await loadPdf(bytes);
    const out = await addPageNumbers(doc, { position: 'bottom-center', format: 'page-n-of-total', start: 1, firstPage: 1, size: 10, margin: 20, color: '#000000' });

    const cover = await shown(out, 1);
    expect(cover.items.map((i) => i.str)).toEqual(['P1']);

    for (const [pageNo, label] of [
      [2, 'Page 1 of 3'],
      [3, 'Page 2 of 3'],
      [4, 'Page 3 of 3'],
    ] as const) {
      const p = await shown(out, pageNo);
      const n = p.items.find((i) => i.str === label);
      expect(n, `${label}`).toBeTruthy();
      expect(n!.horizontal, `${label} reads left to right`).toBe(true);
      // Baseline near the bottom edge, text roughly centred.
      expect(p.height - n!.y).toBeCloseTo(20, 0);
      expect(n!.x).toBeGreaterThan(p.width * 0.25);
      expect(n!.x).toBeLessThan(p.width * 0.5);
    }
  });

  it('labels numbers in each format', () => {
    expect(numberLabel('n', 3, 9)).toBe('3');
    expect(numberLabel('page-n', 3, 9)).toBe('Page 3');
    expect(numberLabel('page-n-of-total', 3, 9)).toBe('Page 3 of 9');
    expect(numberLabel('n-of-total', 3, 9)).toBe('3 / 9');
  });

  it('puts a centred watermark on chosen pages, turned with the page', async () => {
    const doc = await loadPdf(await makePdf([{ w: 200, h: 300 }, { w: 200, h: 300, rotate: 90 }, { w: 200, h: 300 }]));
    const out = await addWatermark(doc, {
      mark: { kind: 'text', text: 'DRAFT', size: 40, color: '#ff0000' },
      position: 'center',
      angle: 0,
      opacity: 0.3,
      pages: [0, 1],
    });
    for (const pageNo of [1, 2]) {
      const p = await shown(out, pageNo);
      const w = p.items.find((i) => i.str === 'DRAFT');
      expect(w, `page ${pageNo}`).toBeTruthy();
      expect(w!.horizontal).toBe(true);
      expect(Math.abs(w!.y - p.height / 2)).toBeLessThan(20);
    }
    expect((await shown(out, 3)).items.map((i) => i.str)).toEqual(['P3']);
  });

  it('tiles a turned watermark across the page', async () => {
    const doc = await loadPdf(await makePdf([{ w: 400, h: 600 }]));
    const out = await addWatermark(doc, { mark: { kind: 'text', text: 'COPY', size: 20, color: '#000000' }, position: 'tile', angle: 45, opacity: 0.2 });
    const count = (await shown(out)).items.filter((i) => i.str === 'COPY').length;
    expect(count).toBeGreaterThan(6);
  });

  it('knows which text the built-in font can write', () => {
    expect(standardFontCovers('Confidential – café')).toBe(true);
    expect(standardFontCovers('രഹസ്യം')).toBe(false);
  });
});
