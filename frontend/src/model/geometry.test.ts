import { describe, expect, it } from 'vitest';
import { bbox, displayDeltaToPage, displaySize, displayToPage, moveBy, resizeBox } from './geometry';

const page = (rotation: number) => ({ width: 600, height: 800, rotation });

describe('rotation mapping', () => {
  it('maps the top-left of the screen to the matching page corner', () => {
    expect(displayToPage(page(0), 0, 0)).toEqual({ x: 0, y: 0 });
    expect(displayToPage(page(90), 0, 0)).toEqual({ x: 0, y: 800 });
    expect(displayToPage(page(180), 0, 0)).toEqual({ x: 600, y: 800 });
    expect(displayToPage(page(270), 0, 0)).toEqual({ x: 600, y: 0 });
  });

  it('keeps deltas consistent with point mapping', () => {
    for (const r of [0, 90, 180, 270]) {
      const p = page(r);
      const a = displayToPage(p, 10, 20);
      const b = displayToPage(p, 13, 27);
      const d = displayDeltaToPage(p, 3, 7);
      expect(b.x - a.x).toBeCloseTo(d.x);
      expect(b.y - a.y).toBeCloseTo(d.y);
    }
  });

  it('swaps display size for quarter turns', () => {
    expect(displaySize(page(90))).toEqual({ w: 800, h: 600 });
    expect(displaySize(page(180))).toEqual({ w: 600, h: 800 });
  });
});

describe('resizeBox', () => {
  const start = { x: 10, y: 10, w: 100, h: 50 };
  it('resizes from the south-east corner', () => {
    expect(resizeBox(start, 'se', 20, 10, false)).toEqual({ x: 10, y: 10, w: 120, h: 60 });
  });
  it('keeps the opposite edge fixed from the north-west corner', () => {
    expect(resizeBox(start, 'nw', 10, 10, false)).toEqual({ x: 20, y: 20, w: 90, h: 40 });
  });
  it('keeps the aspect ratio when asked', () => {
    const r = resizeBox(start, 'se', 100, 0, true);
    expect(r.w / r.h).toBeCloseTo(2);
  });
  it('never collapses below the minimum size', () => {
    expect(resizeBox(start, 'e', -500, 0, false).w).toBeGreaterThanOrEqual(4);
  });
});

describe('moveBy and bbox', () => {
  it('moves lines and ink by their points', () => {
    const line = { id: 'l', pageId: 'p', opacity: 1, type: 'line' as const, x1: 0, y1: 0, x2: 10, y2: 5, stroke: '#000', strokeWidth: 1, dashed: false };
    expect(bbox(moveBy(line, 5, 5))).toEqual({ x: 5, y: 5, w: 10, h: 5 });
    const ink = { id: 'i', pageId: 'p', opacity: 1, type: 'ink' as const, points: [0, 0, 10, 10], stroke: '#000', strokeWidth: 2 };
    expect(moveBy(ink, 1, 2).points).toEqual([1, 2, 11, 12]);
  });
});
