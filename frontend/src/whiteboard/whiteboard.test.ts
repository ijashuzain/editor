import { describe, expect, it } from 'vitest';
import { bounds, edgePoint, hit, move, scale, settle, topAt } from './geometry';
import { boardSvg, elementSvg, exportBox } from './render';
import { stickyLayout, textSize, wrap } from './text';
import { cleanElement, cloneElements, parseClip, parseFile, toClip, toFile } from './file';
import type { El, LineEl, ShapeEl, StickyEl } from './types';

const fixed = (t: string, fs: number) => t.length * fs * 0.5;

const rect = (over: Partial<ShapeEl> = {}): ShapeEl => ({ id: 'r', type: 'rect', color: 'ink', fill: 'none', size: 2, x: 0, y: 0, w: 100, h: 50, ...over });
const arrow = (over: Partial<LineEl> = {}): LineEl => ({ id: 'a', type: 'arrow', color: 'ink', size: 2, x1: 0, y1: 0, x2: 100, y2: 0, ...over });

describe('geometry', () => {
  it('finds bounds for every kind of element', () => {
    expect(bounds(rect())).toEqual({ x: 0, y: 0, w: 100, h: 50 });
    expect(bounds(arrow({ x1: 50, y1: 40, x2: 10, y2: 0 }))).toEqual({ x: 10, y: 0, w: 40, h: 40 });
    const pen: El = { id: 'p', type: 'pen', color: 'ink', size: 4, points: [10, 10, 0.5, 30, 20, 0.5] };
    expect(bounds(pen)).toEqual({ x: 8, y: 8, w: 24, h: 14 });
  });

  it('hits outlines of empty shapes and the inside of filled ones', () => {
    expect(hit(rect(), 50, 25, 4)).toBe(false);
    expect(hit(rect(), 50, 1, 4)).toBe(true);
    expect(hit(rect({ fill: '#fff' }), 50, 25, 4)).toBe(true);
    const ellipse: El = { ...rect(), type: 'ellipse' };
    expect(hit(ellipse, 50, 0, 4)).toBe(true);
    expect(hit(ellipse, 2, 2, 4)).toBe(false);
    expect(hit(arrow(), 50, 3, 4)).toBe(true);
    expect(hit(arrow(), 50, 20, 4)).toBe(false);
  });

  it('picks the topmost element', () => {
    const a = rect({ id: 'a', fill: '#fff' });
    const b = rect({ id: 'b', fill: '#fff', x: 50 });
    expect(topAt([a, b], 60, 25, 2)?.id).toBe('b');
    expect(topAt([a, b], 10, 25, 2)?.id).toBe('a');
    expect(topAt([a, b], 500, 25, 2)).toBeNull();
  });

  it('moves and scales elements', () => {
    expect(move(rect(), 5, 6)).toMatchObject({ x: 5, y: 6 });
    expect(move(arrow(), 1, 1)).toMatchObject({ x1: 1, y1: 1, x2: 101, y2: 1 });
    const from = { x: 0, y: 0, w: 100, h: 50 };
    expect(scale(rect(), from, { x: 10, y: 10, w: 200, h: 100 })).toMatchObject({ x: 10, y: 10, w: 200, h: 100 });
    const text: El = { id: 't', type: 'text', color: 'ink', text: 'Hi', fontSize: 20, x: 0, y: 0, w: 100, h: 50 };
    expect(scale(text, from, { x: 0, y: 0, w: 200, h: 100 })).toMatchObject({ fontSize: 40, w: 200, h: 100 });
  });

  it('keeps attached arrows on the edge of the shapes they join', () => {
    const a = rect({ id: 'a', x: 0, y: 0, w: 100, h: 100 });
    const b = rect({ id: 'b', x: 300, y: 0, w: 100, h: 100 });
    const line = arrow({ id: 'l', x1: 0, y1: 0, x2: 0, y2: 0, from: 'a', to: 'b' });
    const [, , settled] = settle([a, b, line]) as [El, El, LineEl];
    expect(settled.x1).toBeCloseTo(106);
    expect(settled.y1).toBeCloseTo(50);
    expect(settled.x2).toBeCloseTo(294);
    // Moving a shape moves the arrow's end with it.
    const [, , after] = settle([a, move(b, 0, 200), settled]) as [El, El, LineEl];
    expect(after.y2).toBeGreaterThan(150);
    // Deleting a shape lets go of it and leaves the arrow where it was.
    const [, loose] = settle([a, settled]) as [El, LineEl];
    expect(loose.to).toBeUndefined();
    expect(loose.x2).toBeCloseTo(294);
  });

  it('meets ellipses on their outline', () => {
    const e: El = { ...rect({ x: -50, y: -50, w: 100, h: 100 }), type: 'ellipse' };
    const [x, y] = edgePoint(e, 200, 200);
    expect(Math.hypot(x, y)).toBeCloseTo(56, 0);
  });

  it('returns the same array when nothing needs to move', () => {
    const els = [rect(), arrow()];
    expect(settle(els)).toBe(els);
  });
});

describe('text', () => {
  it('measures and wraps', () => {
    expect(textSize('ab\nabcd', 10, fixed)).toEqual({ w: 20, h: 25 });
    expect(wrap('one two three', 10, 30, fixed)).toEqual(['one', 'two', 'three']);
    expect(wrap('one two', 10, 100, fixed)).toEqual(['one two']);
    expect(wrap('abcdefghij', 10, 20, fixed)).toEqual(['abcd', 'efgh', 'ij']);
    expect(wrap('a\n\nb', 10, 100, fixed)).toEqual(['a', '', 'b']);
  });

  it('shrinks sticky note text until it fits', () => {
    const note: StickyEl = { id: 's', type: 'sticky', color: 'ink', fill: '#fff3a3', text: 'short', x: 0, y: 0, w: 200, h: 200 };
    expect(stickyLayout(note, fixed).fontSize).toBe(20);
    const long = { ...note, text: 'word '.repeat(40) };
    const { fontSize, lines } = stickyLayout(long, fixed);
    expect(fontSize).toBeLessThan(20);
    expect(lines.length * fontSize * 1.25).toBeLessThanOrEqual(172 + fontSize * 1.25);
  });
});

describe('svg', () => {
  it('escapes text and colours', () => {
    const text: El = { id: 't', type: 'text', color: 'ink', text: '<script>&"', fontSize: 16, x: 0, y: 0, w: 10, h: 10 };
    const svg = elementSvg(text, { ink: '#111', files: {} });
    expect(svg).toContain('&lt;script&gt;&amp;&quot;');
    expect(svg).not.toContain('<script>');
    expect(svg).toContain('fill="#111"');
  });

  it('draws arrowheads, dashes, pen strokes and images', () => {
    const ctx = { ink: '#111', files: { f: 'data:image/png;base64,AAAA' } };
    expect(elementSvg(arrow({ dash: true }), ctx).match(/<path/g)).toHaveLength(2);
    expect(elementSvg(arrow({ dash: true }), ctx)).toContain('stroke-dasharray');
    expect(elementSvg({ id: 'p', type: 'pen', color: '#e03e3e', size: 6, points: [0, 0, 0.5, 20, 20, 0.5, 40, 0, 0.5] }, ctx)).toMatch(/^<path d="M[\d.-]+ [\d.-]+Q/);
    expect(elementSvg({ id: 'i', type: 'image', color: 'ink', file: 'f', x: 0, y: 0, w: 10, h: 10 }, ctx)).toContain('href="data:image/png;base64,AAAA"');
    expect(elementSvg({ id: 'i', type: 'image', color: 'ink', file: 'f', x: 0, y: 0, w: 10, h: 10 }, { ...ctx, noImages: true })).not.toContain('<image');
  });

  it('builds a document that frames every element', () => {
    const els = [rect(), arrow({ x1: 0, y1: 200, x2: 300, y2: 200 })];
    const box = exportBox(els, 10)!;
    expect(box.x).toBeLessThan(0);
    expect(box.x + box.w).toBeGreaterThan(300);
    const { svg, width, height } = boardSvg(els, {}, { background: '#ffffff' });
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg).toContain(`width="${width}" height="${height}"`);
    expect(svg).toContain('fill="#ffffff"');
    expect(boardSvg(els, {}, { background: null }).svg).not.toContain('fill="#ffffff"');
  });
});

describe('board files', () => {
  const els: El[] = [
    rect({ id: 'a' }),
    arrow({ id: 'l', from: 'a' }),
    { id: 'i', type: 'image', color: 'ink', file: 'f1', x: 0, y: 0, w: 10, h: 10 },
  ];
  const files = { f1: 'data:image/png;base64,AAAA', unused: 'data:image/png;base64,BBBB' };

  it('round-trip, keeping only the images in use', () => {
    const back = parseFile(toFile('Plan', els, files));
    expect(back.name).toBe('Plan');
    expect(back.elements).toEqual(els.map((e) => cleanElement(e)));
    expect(Object.keys(back.files)).toEqual(['f1']);
  });

  it('reject other files and drop broken elements', () => {
    expect(() => parseFile('not json')).toThrow();
    expect(() => parseFile('{"format":"other","elements":[]}')).toThrow();
    const text = JSON.stringify({
      format: 'editor-whiteboard',
      version: 1,
      elements: [rect(), { id: 'x', type: 'rect', color: 'ink' }, { id: 'y', type: 'virus' }, rect({ id: 'z', color: '"><script>' })],
      files: { a: 'javascript:alert(1)', b: 'data:image/png;base64,AAAA' },
    });
    const data = parseFile(text);
    expect(data.elements.map((e) => e.id)).toEqual(['r']);
    expect(Object.keys(data.files)).toEqual(['b']);
  });

  it('copy and paste with new ids, keeping arrows attached inside the copy', () => {
    const clip = parseClip(toClip(els, files))!;
    expect(clip.elements).toHaveLength(3);
    const copies = cloneElements(clip.elements, 10, 0);
    const ids = new Set(copies.map((c) => c.id));
    expect(copies.some((c) => els.some((e) => e.id === c.id))).toBe(false);
    const line = copies.find((c) => c.type === 'arrow') as LineEl;
    expect(ids.has(line.from!)).toBe(true);
    expect(line.x1).toBe(10);
    expect(parseClip('hello')).toBeNull();
  });
});
