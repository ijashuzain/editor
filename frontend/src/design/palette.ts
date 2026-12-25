// Color palettes: five colors built from one base color by a color-wheel rule,
// plus tints, shades and the text each palette is copied as. Works in HSL so the
// results match what designers expect from a color wheel.

import { fromHsl, parseColor, toHex, toHsl } from '../dev/color';
import type { Rgba } from '../dev/color';

export type Harmony = 'analogous' | 'complementary' | 'triadic' | 'split' | 'tetradic' | 'shades';

export const HARMONIES: { id: Harmony; label: string; hint: string }[] = [
  { id: 'analogous', label: 'Analogous', hint: 'Neighbours on the color wheel. Calm and close together.' },
  { id: 'complementary', label: 'Complementary', hint: 'The base and its opposite. Strong contrast.' },
  { id: 'triadic', label: 'Triadic', hint: 'Three hues evenly spaced. Lively but balanced.' },
  { id: 'split', label: 'Split', hint: 'The base and the two hues beside its opposite.' },
  { id: 'tetradic', label: 'Tetradic', hint: 'Two pairs of opposites. Rich, needs one main color.' },
  { id: 'shades', label: 'Shades', hint: 'One hue from light to dark.' },
];

export const PALETTE_SIZE = 5;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lighter = (l: number, d: number) => clamp(l + d, 0.08, 0.95);

/** Five colors from the base by a color-wheel rule. The base is always one of them. */
export function harmony(base: Rgba, kind: Harmony): Rgba[] {
  const { h, s, l } = toHsl(base);
  const c = (hue: number, sat = s, light = l) => fromHsl(hue, sat, light);
  const b = { ...base, a: 1 };
  // Light colors get darker partners and dark ones lighter partners, so they stay apart.
  const d = l > 0.6 ? -0.22 : 0.22;
  switch (kind) {
    case 'analogous':
      return [c(h - 60), c(h - 30), b, c(h + 30), c(h + 60)];
    case 'complementary':
      return [c(h, s, lighter(l, d)), b, c(h, s * 0.35, lighter(l, d * 1.6)), c(h + 180), c(h + 180, s, lighter(l, d))];
    case 'triadic':
      return [b, c(h, s, lighter(l, d)), c(h + 120), c(h + 240), c(h + 240, s, lighter(l, d))];
    case 'split':
      return [b, c(h, s, lighter(l, d)), c(h + 150), c(h + 210), c(h + 210, s, lighter(l, d))];
    case 'tetradic':
      return [b, c(h + 90), c(h + 180), c(h + 270), c(h, s * 0.3, lighter(l, d * 1.6))];
    case 'shades': {
      const steps = [0.9, 0.72, 0.54, 0.36, 0.18];
      // Put the base where its own lightness fits best.
      const at = steps.reduce((best, v, i) => (Math.abs(v - l) < Math.abs(steps[best] - l) ? i : best), 0);
      return steps.map((v, i) => (i === at ? b : c(h, s, v)));
    }
  }
}

/** A pleasant random base color: not too grey, not too dark or pale. */
export function randomBase(rand: () => number = Math.random): Rgba {
  return fromHsl(rand() * 360, 0.45 + rand() * 0.45, 0.35 + rand() * 0.3);
}

/** A new palette that keeps the locked colors where they are. */
export function regenerate(base: Rgba, kind: Harmony, current: Rgba[], locked: boolean[]): Rgba[] {
  const fresh = harmony(base, kind);
  return fresh.map((col, i) => (locked[i] && current[i] ? current[i] : col));
}

/** Mixes two colors; t = 0 gives a, t = 1 gives b. */
export function mix(a: Rgba, b: Rgba, t: number): Rgba {
  const m = (x: number, y: number) => Math.round(x + (y - x) * t);
  return { r: m(a.r, b.r), g: m(a.g, b.g), b: m(a.b, b.b), a: 1 };
}

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };

/** Tints (mixed with white) from 10% to 90%, lightest last. */
export const tints = (c: Rgba, steps = 9) => Array.from({ length: steps }, (_, i) => mix(c, WHITE, (i + 1) / (steps + 1)));
/** Shades (mixed with black) from 10% to 90%, darkest last. */
export const shades = (c: Rgba, steps = 9) => Array.from({ length: steps }, (_, i) => mix(c, BLACK, (i + 1) / (steps + 1)));

export type PaletteFormat = 'hex' | 'rgb' | 'hsl' | 'css' | 'tailwind';

export function colorText(c: Rgba, format: 'hex' | 'rgb' | 'hsl'): string {
  if (format === 'hex') return toHex(c, false);
  if (format === 'rgb') return `rgb(${c.r} ${c.g} ${c.b})`;
  const { h, s, l } = toHsl(c);
  return `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
}

/** The palette as text to paste: one color per line, CSS variables or a Tailwind colors object. */
export function paletteText(colors: Rgba[], format: PaletteFormat, name = 'color'): string {
  const n = name.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'color';
  if (format === 'css') return `:root {\n${colors.map((c, i) => `  --${n}-${i + 1}: ${toHex(c, false)};`).join('\n')}\n}`;
  if (format === 'tailwind') return `${JSON.stringify(n)}: {\n${colors.map((c, i) => `  ${(i + 1) * 100}: '${toHex(c, false)}',`).join('\n')}\n}`;
  return colors.map((c) => colorText(c, format)).join('\n');
}

/** Reads a palette back from a link's #hash: "2383e2-0f7b6c-…". */
export function paletteFromHash(hash: string): Rgba[] | null {
  const parts = hash.replace(/^#/, '').split('-');
  if (parts.length !== PALETTE_SIZE) return null;
  const colors = parts.map((p) => (/^[0-9a-f]{6}$/i.test(p) ? parseColor(p) : null));
  return colors.every(Boolean) ? (colors as Rgba[]) : null;
}

export const paletteHash = (colors: Rgba[]) => colors.map((c) => toHex(c, false).slice(1)).join('-');
