import { describe, expect, it } from 'vitest';
import type { DocState, TextObj } from '../model/types';
import { firstBaseline } from './export';
import { isWinAnsi, serverTexts, toServerEdits } from './server';

const text = (over: Partial<TextObj>): TextObj => ({
  id: 't',
  pageId: 'p2',
  type: 'text',
  x: 50,
  y: 90,
  text: 'Hello',
  font: 'times',
  size: 12,
  color: '#222222',
  bold: false,
  italic: false,
  align: 'left',
  lineHeight: 1.2,
  opacity: 1,
  ...over,
});

const source = { x: 50, y: 89, w: 120, h: 14, base: 100, size: 12, font: 'times' as const, bold: false, italic: false, coverId: 'c' };

const state = (objects: TextObj[]): DocState => ({
  pages: [
    { id: 'p1', src: null, width: 600, height: 800, rotation: 0 },
    { id: 'p2', src: null, width: 600, height: 800, rotation: 0 },
  ],
  objects,
});

describe('server routing', () => {
  it('sends edited lines and text the built-in fonts cannot draw', () => {
    const edited = text({ id: 'a', source });
    const plain = text({ id: 'b' });
    const malayalam = text({ id: 'c', text: 'മലയാളം' });
    expect(serverTexts(state([edited, plain, malayalam])).map((t) => t.id)).toEqual(['a', 'c']);
  });

  it('maps page, baseline, removal box and font choice', () => {
    const t = text({ source });
    const [e] = toServerEdits(state([t]), [t], firstBaseline);
    expect(e.page).toBe(1);
    expect(e.baseline).toBeCloseTo(90 + firstBaseline(t));
    expect(e.remove).toEqual({ x: 50, y: 89, w: 120, h: 14, base: 100, size: 12 });
    expect(e.keepFont).toBe(true);
    const [bolded] = toServerEdits(state([t]), [{ ...t, bold: true }], firstBaseline);
    expect(bolded.keepFont).toBe(false);
  });

  it('knows which characters WinAnsi covers', () => {
    expect(isWinAnsi('Café “quoted” – €5')).toBe(true);
    expect(isWinAnsi('₹500')).toBe(false);
  });
});
