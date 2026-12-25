// Contrast checks for text and background colors, by the WCAG 2 rules, and the
// nearest color that passes when a pair doesn't.

import { contrast, fromHsl, toHsl } from '../dev/color';
import type { Rgba } from '../dev/color';

export interface Level {
  id: string;
  label: string;
  /** What the level covers, in plain words. */
  what: string;
  min: number;
}

/** WCAG 2.2 success criteria 1.4.3, 1.4.6 and 1.4.11. */
export const LEVELS: Level[] = [
  { id: 'aa', label: 'AA', what: 'Normal text', min: 4.5 },
  { id: 'aa-large', label: 'AA', what: 'Large text', min: 3 },
  { id: 'aaa', label: 'AAA', what: 'Normal text', min: 7 },
  { id: 'aaa-large', label: 'AAA', what: 'Large text', min: 4.5 },
  { id: 'ui', label: 'AA', what: 'Icons, borders and buttons', min: 3 },
];

/** A see-through color as it looks over an opaque background. */
export function flatten(c: Rgba, bg: Rgba): Rgba {
  if (c.a >= 1) return c;
  const m = (x: number, y: number) => Math.round(x * c.a + y * (1 - c.a));
  return { r: m(c.r, bg.r), g: m(c.g, bg.g), b: m(c.b, bg.b), a: 1 };
}

/** The contrast ratio of text over a background, see-through text included. */
export function ratio(text: Rgba, bg: Rgba): number {
  const back = { ...bg, a: 1 };
  return contrast(flatten(text, back), back);
}

export const passes = (r: number, min: number) => r + 1e-9 >= min;

/** Rounds down to two decimals, so 4.499 never shows as a passing 4.50. */
export const showRatio = (r: number) => (Math.floor(r * 100) / 100).toFixed(2);

/**
 * The closest color to `c` (same hue and saturation, lightness moved as little as
 * possible) that reaches `target` against `other`. Null when no lightness gets there.
 */
export function nearestPassing(c: Rgba, other: Rgba, target: number): Rgba | null {
  const o = { ...other, a: 1 };
  const flat = { ...c, a: 1 };
  if (passes(contrast(flat, o), target)) return flat;
  const { h, s, l } = toHsl(flat);
  let best: Rgba | null = null;
  let bestD = Infinity;
  for (const dir of [-1, 1]) {
    for (let step = 1; step <= 200; step++) {
      const nl = l + (dir * step) / 200;
      if (nl < 0 || nl > 1) break;
      const cand = fromHsl(h, s, nl);
      if (passes(contrast(cand, o), target)) {
        const d = Math.abs(nl - l);
        if (d < bestD) {
          bestD = d;
          best = cand;
        }
        break;
      }
    }
  }
  return best;
}
