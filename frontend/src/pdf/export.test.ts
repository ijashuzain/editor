import { describe, expect, it } from 'vitest';
import { PDFDict, PDFDocument, PDFName, StandardFonts, degrees } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { exportPdf, firstBaseline } from './export';
import type { DocState, Source, TextObj } from '../model/types';

// 1x1 transparent PNG.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

async function source(): Promise<Source> {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  d.addPage([600, 800]).drawText('First page', { x: 50, y: 700, size: 20, font: f });
  const p2 = d.addPage([600, 800]);
  p2.drawText('Second page', { x: 50, y: 700, size: 20, font: f });
  p2.setRotation(degrees(90));
  return { id: 's1', name: 'in.pdf', bytes: await d.save() };
}

async function textItems(bytes: Uint8Array, pageNo: number) {
  const doc = await getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
  const page = await doc.getPage(pageNo);
  const content = await page.getTextContent();
  return content.items.filter((i): i is Extract<typeof i, { str: string }> => 'str' in i && !!i.str.trim());
}

const text = (over: Partial<TextObj>): TextObj => ({
  id: 't',
  pageId: 'p1',
  type: 'text',
  x: 100,
  y: 100,
  text: 'Hello',
  font: 'helvetica',
  size: 12,
  color: '#112233',
  bold: false,
  italic: false,
  align: 'left',
  lineHeight: 1.2,
  opacity: 1,
  ...over,
});

const page1 = { id: 'p1', src: { sourceId: 's1', index: 0 }, width: 600, height: 800, rotation: 0 };

describe('exportPdf', () => {
  it('keeps page order, rotation and blank pages', async () => {
    const s = await source();
    const state: DocState = {
      pages: [
        { id: 'p2', src: { sourceId: 's1', index: 1 }, width: 600, height: 800, rotation: 180 },
        { id: 'b', src: null, width: 300, height: 400, rotation: 0 },
        page1,
      ],
      objects: [],
    };
    const { bytes } = await exportPdf([s], state);
    const out = await PDFDocument.load(bytes);
    expect(out.getPageCount()).toBe(3);
    expect(out.getPage(0).getRotation().angle).toBe(180);
    expect(out.getPage(1).getSize()).toEqual({ width: 300, height: 400 });
    expect((await textItems(bytes, 1))[0].str).toBe('Second page');
    expect((await textItems(bytes, 3))[0].str).toBe('First page');
  });

  it('places text with its baseline where the screen shows it', async () => {
    const s = await source();
    const t = text({ x: 100, y: 100, size: 12 });
    const { bytes } = await exportPdf([s], { pages: [page1], objects: [t] });
    const hello = (await textItems(bytes, 1)).find((i) => i.str === 'Hello')!;
    expect(hello.transform[4]).toBeCloseTo(100, 1);
    // PDF y is measured from the bottom.
    expect(hello.transform[5]).toBeCloseTo(800 - (100 + firstBaseline(t)), 1);
  });

  it('draws multi-line text one line per row', async () => {
    const s = await source();
    const { bytes } = await exportPdf([s], { pages: [page1], objects: [text({ text: 'One\nTwo', size: 10 })] });
    const items = await textItems(bytes, 1);
    const one = items.find((i) => i.str === 'One')!;
    const two = items.find((i) => i.str === 'Two')!;
    expect(one.transform[5] - two.transform[5]).toBeCloseTo(12, 1);
  });

  it('draws every object type without failing', async () => {
    const s = await source();
    const base = { pageId: 'p1', opacity: 0.8 };
    const { bytes, warnings } = await exportPdf([s], {
      pages: [{ ...page1, rotation: 90 }],
      objects: [
        text({ id: 'a', bold: true, italic: true, font: 'times', align: 'center', text: 'Line\nLonger line' }),
        { ...base, id: 'b', type: 'rect', x: 10, y: 10, w: 50, h: 40, fill: '#ff0000', stroke: '#000000', strokeWidth: 2 },
        { ...base, id: 'c', type: 'ellipse', x: 10, y: 60, w: 50, h: 40, fill: null, stroke: '#0000ff', strokeWidth: 1 },
        { ...base, id: 'd', type: 'highlight', x: 10, y: 110, w: 80, h: 14, fill: '#ffe066', stroke: null, strokeWidth: 0 },
        { ...base, id: 'e', type: 'whiteout', x: 10, y: 130, w: 80, h: 14, fill: '#ffffff', stroke: null, strokeWidth: 0 },
        { ...base, id: 'f', type: 'line', x1: 0, y1: 0, x2: 100, y2: 100, stroke: '#333333', strokeWidth: 2, dashed: true },
        { ...base, id: 'g', type: 'arrow', x1: 0, y1: 200, x2: 100, y2: 220, stroke: '#333333', strokeWidth: 2, dashed: false },
        { ...base, id: 'h', type: 'ink', points: [1, 1, 5, 9, 12, 4, 20, 20], stroke: '#2383e2', strokeWidth: 2 },
        { ...base, id: 'i', type: 'image', x: 200, y: 200, w: 40, h: 40, src: PNG },
      ],
    });
    expect(warnings).toEqual([]);
    const out = await PDFDocument.load(bytes);
    expect(out.getPage(0).getRotation().angle).toBe(90);
  });

  it('replaces characters the standard fonts cannot encode and warns', async () => {
    const s = await source();
    const { bytes, warnings } = await exportPdf([s], { pages: [page1], objects: [text({ text: 'Hi മലയാളം' })] });
    expect(warnings.length).toBe(1);
    expect((await textItems(bytes, 1)).some((i) => i.str.startsWith('Hi ?'))).toBe(true);
  });
});

describe('exportPdf with Google Fonts', () => {
  it('embeds the family file and places the baseline with its metrics', async () => {
    const { readFileSync } = await import('node:fs');
    const ttf = readFileSync(new URL('../../../backend/editing/fonts/LiberationSerif-Bold.ttf', import.meta.url));
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response(ttf)) as typeof fetch;
    try {
      const s = await source();
      const t = text({ text: 'Gelasio text', family: 'Gelasio', weight: 700, bold: true });
      const { bytes, warnings } = await exportPdf([s], { pages: [page1], objects: [t] });
      expect(warnings).toEqual([]);
      const doc = await getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
      const page = await doc.getPage(1);
      const item = (await page.getTextContent()).items.find((i) => 'str' in i && i.str === 'Gelasio text') as { transform: number[] };
      expect(item).toBeTruthy();
      // Metrics now come from the font file (Liberation Serif: ascent 0.891, descent 0.216).
      expect(item.transform[5]).toBeCloseTo(800 - (100 + firstBaseline(t)), 1);
      // The embedded font is the file that was served (a subset, named after it).
      const out = await PDFDocument.load(bytes);
      const baseFonts = out.context
        .enumerateIndirectObjects()
        .map(([, obj]) => (obj instanceof PDFDict ? obj.get(PDFName.of('BaseFont'))?.toString() : undefined))
        .filter(Boolean);
      expect(baseFonts.join(" ")).toContain("/LiberationSerif-Bold");
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  it('falls back to a standard font when the family cannot be loaded', async () => {
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response('nope', { status: 503 })) as typeof fetch;
    try {
      const s = await source();
      const { warnings } = await exportPdf([s], { pages: [page1], objects: [text({ text: 'Fallback', family: 'Unavailable Family', weight: 400 })] });
      expect(warnings[0]).toMatch(/could not be loaded/);
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});
