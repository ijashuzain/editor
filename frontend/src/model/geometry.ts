import type { EditObj, FontFamily, PageRef, TextObj } from './types';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export const FONT_CSS: Record<FontFamily, string> = {
  helvetica: 'Helvetica, Arial, "Liberation Sans", sans-serif',
  times: '"Times New Roman", Times, "Liberation Serif", serif',
  courier: '"Courier New", Courier, "Liberation Mono", monospace',
};

/** CSS font-family for a text object: its Google family first, then the generic fallback. */
export function cssFamily(t: { font: FontFamily; family?: string }): string {
  return t.family ? `"${t.family}", ${FONT_CSS[t.font]}` : FONT_CSS[t.font];
}

export const cssWeight = (t: { bold: boolean; family?: string; weight?: number }) => (t.family && t.weight ? t.weight : t.bold ? 700 : 400);

/** Average glyph width relative to font size, used when no canvas is available. */
const AVG_CHAR: Record<FontFamily, number> = { helvetica: 0.5, times: 0.45, courier: 0.6 };

let measureCtx: CanvasRenderingContext2D | null = null;

/** Width of the widest line in points. Uses canvas metrics in the browser, an estimate elsewhere. */
export function textWidth(t: Pick<TextObj, 'text' | 'font' | 'size' | 'bold' | 'italic' | 'family' | 'weight'>): number {
  const lines = t.text.split('\n');
  if (typeof document !== 'undefined') {
    measureCtx ||= document.createElement('canvas').getContext('2d');
    if (measureCtx) {
      measureCtx.font = `${t.italic ? 'italic ' : ''}${cssWeight(t)} ${t.size}px ${cssFamily(t)}`;
      return Math.max(4, ...lines.map((l) => measureCtx!.measureText(l).width));
    }
  }
  return Math.max(4, ...lines.map((l) => l.length * t.size * AVG_CHAR[t.font]));
}

export function textHeight(t: Pick<TextObj, 'text' | 'size' | 'lineHeight'>): number {
  return t.size * t.lineHeight * t.text.split('\n').length;
}

export function bbox(o: EditObj): Rect {
  switch (o.type) {
    case 'text':
      return { x: o.x, y: o.y, w: textWidth(o), h: textHeight(o) };
    case 'line':
    case 'arrow':
      return {
        x: Math.min(o.x1, o.x2),
        y: Math.min(o.y1, o.y2),
        w: Math.abs(o.x2 - o.x1),
        h: Math.abs(o.y2 - o.y1),
      };
    case 'ink': {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < o.points.length; i += 2) {
        x0 = Math.min(x0, o.points[i]); x1 = Math.max(x1, o.points[i]);
        y0 = Math.min(y0, o.points[i + 1]); y1 = Math.max(y1, o.points[i + 1]);
      }
      const pad = o.strokeWidth / 2;
      return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + 2 * pad, h: y1 - y0 + 2 * pad };
    }
    default:
      return { x: o.x, y: o.y, w: o.w, h: o.h };
  }
}

export function moveBy<T extends EditObj>(o: T, dx: number, dy: number): T {
  switch (o.type) {
    case 'line':
    case 'arrow':
      return { ...o, x1: o.x1 + dx, y1: o.y1 + dy, x2: o.x2 + dx, y2: o.y2 + dy };
    case 'ink':
      return { ...o, points: o.points.map((v, i) => v + (i % 2 ? dy : dx)) };
    default:
      return { ...o, x: (o as { x: number }).x + dx, y: (o as { y: number }).y + dy };
  }
}

export type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

/** Resize a box from its start rect by dragging one handle. */
export function resizeBox(start: Rect, handle: Handle, dx: number, dy: number, keepRatio: boolean): Rect {
  let { x, y, w, h } = start;
  if (handle.includes('e')) w = start.w + dx;
  if (handle.includes('s')) h = start.h + dy;
  if (handle.includes('w')) { x = start.x + dx; w = start.w - dx; }
  if (handle.includes('n')) { y = start.y + dy; h = start.h - dy; }
  if (keepRatio && start.w > 0 && start.h > 0) {
    const r = start.w / start.h;
    if (handle === 'n' || handle === 's') w = h * r;
    else h = w / r;
    if (handle.includes('w')) x = start.x + start.w - w;
    if (handle.includes('n')) y = start.y + start.h - h;
  }
  const min = 4;
  if (w < min) { if (handle.includes('w')) x -= min - w; w = min; }
  if (h < min) { if (handle.includes('n')) y -= min - h; h = min; }
  return { x, y, w, h };
}

/** Size of a page as displayed, after rotation. */
export function displaySize(p: Pick<PageRef, 'width' | 'height' | 'rotation'>): { w: number; h: number } {
  return p.rotation % 180 === 0 ? { w: p.width, h: p.height } : { w: p.height, h: p.width };
}

const norm = (r: number) => ((r % 360) + 360) % 360;

/** Convert a point in displayed (clockwise-rotated) page space to unrotated page space. */
export function displayToPage(p: Pick<PageRef, 'width' | 'height' | 'rotation'>, dx: number, dy: number): { x: number; y: number } {
  switch (norm(p.rotation)) {
    case 90: return { x: dy, y: p.height - dx };
    case 180: return { x: p.width - dx, y: p.height - dy };
    case 270: return { x: p.width - dy, y: dx };
    default: return { x: dx, y: dy };
  }
}

/** Rotate a movement vector from display space into page space. */
export function displayDeltaToPage(p: Pick<PageRef, 'rotation'>, dx: number, dy: number): { x: number; y: number } {
  switch (norm(p.rotation)) {
    case 90: return { x: dy, y: -dx };
    case 180: return { x: -dx, y: -dy };
    case 270: return { x: -dy, y: dx };
    default: return { x: dx, y: dy };
  }
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Smooth SVG path through ink points using quadratic curves between midpoints. */
export function inkPath(points: number[]): string {
  if (points.length < 2) return '';
  if (points.length <= 4) return `M${points[0]} ${points[1]}L${points[points.length - 2]} ${points[points.length - 1] + 0.01}`;
  let d = `M${points[0]} ${points[1]}`;
  for (let i = 2; i < points.length - 2; i += 2) {
    const mx = (points[i] + points[i + 2]) / 2;
    const my = (points[i + 1] + points[i + 3]) / 2;
    d += `Q${points[i]} ${points[i + 1]} ${mx} ${my}`;
  }
  const n = points.length;
  return d + `L${points[n - 2]} ${points[n - 1]}`;
}

/** Three points of an open arrowhead at (x2, y2). */
export function arrowHead(x1: number, y1: number, x2: number, y2: number, width: number): number[] {
  const len = Math.max(8, width * 4);
  const a = Math.atan2(y2 - y1, x2 - x1);
  const s = Math.PI / 7;
  return [x2 - len * Math.cos(a - s), y2 - len * Math.sin(a - s), x2, y2, x2 - len * Math.cos(a + s), y2 - len * Math.sin(a + s)];
}
