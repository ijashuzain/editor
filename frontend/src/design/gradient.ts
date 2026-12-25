// CSS gradients: linear, radial and conic, from a list of color stops. Everything
// here is plain data and text, so the page and the tests share it.

import { parseColor, toHex } from '../dev/color';
import type { Rgba } from '../dev/color';
import { mix } from './palette';

export type GradientType = 'linear' | 'radial' | 'conic';

export interface Stop {
  id: number;
  /** Any CSS color this site reads; written out as HEX (with alpha when below 100%). */
  color: string;
  /** Where the stop sits, 0–100%. */
  pos: number;
}

export interface Gradient {
  type: GradientType;
  /** Direction for linear, starting angle for conic, in degrees. */
  angle: number;
  /** Radial only. */
  shape: 'circle' | 'ellipse';
  /** Centre for radial and conic, in percent. */
  x: number;
  y: number;
  repeating: boolean;
  stops: Stop[];
}

export const DEFAULT_GRADIENT: Gradient = {
  type: 'linear',
  angle: 90,
  shape: 'circle',
  x: 50,
  y: 50,
  repeating: false,
  stops: [
    { id: 1, color: '#2383e2', pos: 0 },
    { id: 2, color: '#9b51e0', pos: 100 },
  ],
};

export const PRESETS: { name: string; stops: [string, number][]; angle: number }[] = [
  { name: 'Ocean', stops: [['#2383e2', 0], ['#0f7b6c', 100]], angle: 135 },
  { name: 'Sunset', stops: [['#ff7e5f', 0], ['#feb47b', 100]], angle: 90 },
  { name: 'Berry', stops: [['#8e2de2', 0], ['#e94057', 100]], angle: 120 },
  { name: 'Mint', stops: [['#d4fc79', 0], ['#96e6a1', 100]], angle: 120 },
  { name: 'Peach', stops: [['#ffecd2', 0], ['#fcb69f', 100]], angle: 135 },
  { name: 'Night', stops: [['#0f2027', 0], ['#203a43', 50], ['#2c5364', 100]], angle: 180 },
  { name: 'Rainbow', stops: [['#ff0000', 0], ['#ffa500', 20], ['#ffff00', 40], ['#008000', 60], ['#0000ff', 80], ['#8b00ff', 100]], angle: 90 },
  { name: 'Silver', stops: [['#e0e0e0', 0], ['#f5f5f5', 50], ['#bdbdbd', 100]], angle: 180 },
];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const r1 = (v: number) => Math.round(v * 10) / 10;

export const sortStops = (stops: Stop[]) => [...stops].sort((a, b) => a.pos - b.pos || a.id - b.id);

const stopColor = (s: Stop): Rgba => parseColor(s.color) ?? { r: 0, g: 0, b: 0, a: 1 };

function stopList(stops: Stop[]): string {
  return sortStops(stops)
    .map((s) => {
      const c = stopColor(s);
      return `${toHex(c)} ${r1(clamp(s.pos, 0, 100))}%`;
    })
    .join(', ');
}

/** The gradient as a CSS image, e.g. "linear-gradient(90deg, #2383e2 0%, #9b51e0 100%)". */
export function gradientCss(g: Gradient): string {
  const rep = g.repeating ? 'repeating-' : '';
  const stops = stopList(g.stops);
  const at = `at ${r1(g.x)}% ${r1(g.y)}%`;
  if (g.type === 'linear') return `${rep}linear-gradient(${Math.round(g.angle)}deg, ${stops})`;
  if (g.type === 'radial') return `${rep}radial-gradient(${g.shape} ${at}, ${stops})`;
  return `${rep}conic-gradient(from ${Math.round(g.angle)}deg ${at}, ${stops})`;
}

/** A CSS rule to paste: a solid fallback for very old browsers, then the gradient. */
export function gradientRule(g: Gradient, selector = '.gradient'): string {
  const first = sortStops(g.stops)[0];
  const fallback = first ? toHex(stopColor(first), false) : '#000000';
  return `${selector} {\n  background: ${fallback};\n  background: ${gradientCss(g)};\n}`;
}

/** The color a gradient shows at a point between its stops, for a new stop placed there. */
export function colorAt(stops: Stop[], pos: number): Rgba {
  const s = sortStops(stops);
  if (!s.length) return { r: 0, g: 0, b: 0, a: 1 };
  if (pos <= s[0].pos) return stopColor(s[0]);
  if (pos >= s[s.length - 1].pos) return stopColor(s[s.length - 1]);
  const i = s.findIndex((x) => x.pos >= pos);
  const a = s[i - 1];
  const b = s[i];
  const t = b.pos === a.pos ? 0 : (pos - a.pos) / (b.pos - a.pos);
  const ca = stopColor(a);
  const cb = stopColor(b);
  return { ...mix(ca, cb, t), a: Math.round((ca.a + (cb.a - ca.a) * t) * 1000) / 1000 };
}

/** Adds a stop at a position, colored to match the gradient there. */
export function addStop(stops: Stop[], pos: number): { stops: Stop[]; id: number } {
  const id = Math.max(0, ...stops.map((s) => s.id)) + 1;
  const p = Math.round(clamp(pos, 0, 100));
  return { stops: [...stops, { id, color: toHex(colorAt(stops, p)), pos: p }], id };
}

/** Removes a stop; a gradient keeps at least two. */
export function removeStop(stops: Stop[], id: number): Stop[] {
  return stops.length <= 2 ? stops : stops.filter((s) => s.id !== id);
}

export function moveStop(stops: Stop[], id: number, pos: number): Stop[] {
  return stops.map((s) => (s.id === id ? { ...s, pos: Math.round(clamp(pos, 0, 100)) } : s));
}

/** Turns the stop order around, keeping the positions mirrored. */
export function reverseStops(stops: Stop[]): Stop[] {
  return stops.map((s) => ({ ...s, pos: 100 - s.pos }));
}

export function fromPreset(p: (typeof PRESETS)[number], base: Gradient): Gradient {
  return { ...base, angle: p.angle, stops: p.stops.map(([color, pos], i) => ({ id: i + 1, color, pos })) };
}
