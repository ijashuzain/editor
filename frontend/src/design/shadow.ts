// CSS box shadows: one or more layers, each with an offset, blur, spread, color
// and an inset switch. Plain data and text, so the page and the tests share it.

import { parseColor, toHex } from '../dev/color';
import type { Rgba } from '../dev/color';

export interface ShadowLayer {
  id: number;
  /** Offsets, blur and spread in pixels. */
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: Rgba;
  inset: boolean;
}

export const BLACK = (a: number): Rgba => ({ r: 0, g: 0, b: 0, a });

export const DEFAULT_LAYER: Omit<ShadowLayer, 'id'> = { x: 0, y: 8, blur: 24, spread: -4, color: BLACK(0.18), inset: false };

type L = [x: number, y: number, blur: number, spread: number, alpha: number, inset?: boolean];
const layers = (list: L[], color: Rgba = BLACK(1)): ShadowLayer[] =>
  list.map(([x, y, blur, spread, a, inset = false], i) => ({ id: i + 1, x, y, blur, spread, color: { ...color, a }, inset }));

export const PRESETS: { name: string; layers: ShadowLayer[] }[] = [
  { name: 'Subtle', layers: layers([[0, 1, 2, 0, 0.08], [0, 1, 3, 0, 0.1]]) },
  { name: 'Soft', layers: layers([[0, 8, 24, -4, 0.18]]) },
  { name: 'Card', layers: layers([[0, 2, 4, -1, 0.08], [0, 4, 12, -2, 0.1], [0, 12, 24, -6, 0.12]]) },
  { name: 'Floating', layers: layers([[0, 24, 48, -12, 0.25]]) },
  { name: 'Sharp', layers: layers([[6, 6, 0, 0, 1]]) },
  { name: 'Glow', layers: layers([[0, 0, 24, 4, 0.55]], { r: 35, g: 131, b: 226, a: 1 }) },
  { name: 'Inset', layers: layers([[0, 2, 6, 0, 0.18, true]]) },
  { name: 'Outline', layers: layers([[0, 0, 0, 2, 1]], { r: 35, g: 131, b: 226, a: 1 }) },
];

const r2 = (v: number) => Math.round(v * 100) / 100;
const px = (v: number) => (v === 0 ? '0' : `${r2(v)}px`);

/** A color as CSS: rgba() when see-through (easier to read in a shadow), HEX otherwise. */
export function colorCss(c: Rgba): string {
  if (c.a >= 1) return toHex(c, false);
  return `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${r2(Math.max(0, c.a))})`;
}

export function layerCss(l: ShadowLayer): string {
  const parts = [px(l.x), px(l.y), px(Math.max(0, l.blur))];
  if (l.spread) parts.push(px(l.spread));
  return `${l.inset ? 'inset ' : ''}${parts.join(' ')} ${colorCss(l.color)}`;
}

/** The box-shadow value, layers in order (the first is drawn on top). */
export function shadowCss(list: ShadowLayer[]): string {
  return list.length ? list.map(layerCss).join(', ') : 'none';
}

/** A rule to paste, with long values split one layer per line. */
export function shadowRule(list: ShadowLayer[], selector = '.box'): string {
  if (list.length < 2) return `${selector} {\n  box-shadow: ${shadowCss(list)};\n}`;
  return `${selector} {\n  box-shadow:\n    ${list.map(layerCss).join(',\n    ')};\n}`;
}

/** Splits on commas that are not inside brackets, as in rgba(0, 0, 0, 0.2). */
function splitTop(s: string, sep: RegExp): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (depth === 0 && sep.test(ch)) {
      if (cur.trim()) out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

const LENGTH = /^(-?(?:\d+\.?\d*|\.\d+))(px|rem|em)?$/i;

/**
 * Reads a box-shadow someone already has, with or without "box-shadow:" in
 * front. Lengths in rem or em count 16px each. Null when any layer can't be read.
 */
export function parseShadow(input: string): ShadowLayer[] | null {
  const s = input
    .trim()
    .replace(/^[^{]*\{/, '')
    .replace(/\}\s*$/, '')
    .replace(/^\s*(-webkit-)?box-shadow\s*:/i, '')
    .replace(/!important/i, '')
    .replace(/;\s*$/, '')
    .trim();
  if (!s) return null;
  if (s.toLowerCase() === 'none') return [];
  const out: ShadowLayer[] = [];
  for (const [i, part] of splitTop(s, /,/).entries()) {
    const nums: number[] = [];
    let color: Rgba | null = null;
    let inset = false;
    for (const tok of splitTop(part, /\s/)) {
      const m = LENGTH.exec(tok);
      if (m) {
        // A bare number other than 0 is not a valid length in CSS.
        if (!m[2] && Number(m[1]) !== 0) return null;
        nums.push(Number(m[1]) * (m[2] && m[2].toLowerCase() !== 'px' ? 16 : 1));
      } else if (tok.toLowerCase() === 'inset') inset = true;
      else {
        if (color) return null;
        color = parseColor(tok);
        if (!color) return null;
      }
    }
    if (nums.length < 2 || nums.length > 4) return null;
    const [x, y, blur = 0, spread = 0] = nums;
    if (blur < 0) return null;
    out.push({ id: i + 1, x, y, blur, spread, color: color ?? BLACK(1), inset });
  }
  return out;
}

export const nextId = (list: ShadowLayer[]) => Math.max(0, ...list.map((l) => l.id)) + 1;

export const colorText = (c: Rgba) => toHex(c);
