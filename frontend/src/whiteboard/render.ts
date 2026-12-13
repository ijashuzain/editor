// SVG markup for elements. The same markup draws the board on screen and in the
// SVG, PNG and PDF exports, so what people see is what they get.

import { getStroke } from 'perfect-freehand';
import { boundsOf } from './geometry';
import { stickyLayout } from './text';
import type { Measure } from './text';
import { FONT, INK, LINE_HEIGHT, STICKY_PAD, STICKY_TEXT } from './types';
import type { Box, El, LineEl, PenEl } from './types';

export interface RenderCtx {
  /** What 'ink' becomes: 'currentColor' on screen, a real colour in exports. */
  ink: string;
  files: Record<string, string>;
  measure?: Measure;
  /** Leave images out (thumbnails). */
  noImages?: boolean;
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = (v: number) => (Math.round(v * 100) / 100).toString();
const col = (c: string, ctx: RenderCtx) => esc(c === INK ? ctx.ink : c);

/* ---------- pen strokes ---------- */

const penPaths = new WeakMap<PenEl, string>();

function outlinePath(pts: number[][]) {
  if (pts.length < 2) return '';
  const avg = (a: number, b: number) => (a + b) / 2;
  let d = `M${n(pts[0][0])} ${n(pts[0][1])}Q`;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    d += `${n(x0)} ${n(y0)} ${n(avg(x0, x1))} ${n(avg(y0, y1))} `;
  }
  return d + 'Z';
}

export function penPath(el: PenEl, last = true): string {
  const cached = penPaths.get(el);
  if (cached && last) return cached;
  const input: number[][] = [];
  for (let i = 0; i < el.points.length; i += 3) input.push([el.points[i], el.points[i + 1], el.points[i + 2]]);
  // A tap draws a dot.
  if (input.length === 1) input.push([input[0][0] + 0.1, input[0][1], input[0][2]]);
  const outline = getStroke(input, {
    size: el.size,
    thinning: el.highlight ? 0 : 0.55,
    smoothing: 0.5,
    streamline: 0.4,
    simulatePressure: !el.pressure && !el.highlight,
    last,
    start: { cap: true },
    end: { cap: true },
  });
  const d = outlinePath(outline);
  if (last) penPaths.set(el, d);
  return d;
}

/* ---------- arrows ---------- */

export function arrowHead(l: LineEl) {
  const len = Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
  if (len < 1) return '';
  const size = Math.min(Math.max(10, l.size * 3.2), len * 0.6);
  const a = Math.atan2(l.y2 - l.y1, l.x2 - l.x1);
  const spread = 0.48;
  const p1 = [l.x2 - size * Math.cos(a - spread), l.y2 - size * Math.sin(a - spread)];
  const p2 = [l.x2 - size * Math.cos(a + spread), l.y2 - size * Math.sin(a + spread)];
  return `M${n(p1[0])} ${n(p1[1])}L${n(l.x2)} ${n(l.y2)}L${n(p2[0])} ${n(p2[1])}`;
}

/* ---------- elements ---------- */

function textLines(lines: string[], x: number, top: number, fontSize: number, fill: string, anchor = 'start') {
  const lh = fontSize * LINE_HEIGHT;
  const base = top + (lh - fontSize) / 2 + fontSize * 0.8;
  const spans = lines
    .map((l, i) => `<tspan x="${n(x)}" y="${n(base + i * lh)}">${esc(l) || ' '}</tspan>`)
    .join('');
  return `<text font-family="${esc(FONT)}" font-size="${n(fontSize)}" fill="${fill}" text-anchor="${anchor}" xml:space="preserve">${spans}</text>`;
}

export function elementSvg(el: El, ctx: RenderCtx): string {
  const dash = (on: boolean | undefined, size: number) => (on ? ` stroke-dasharray="${n(size * 3)} ${n(size * 2.5)}"` : '');
  switch (el.type) {
    case 'rect': {
      const r = Math.min(8, Math.abs(el.w) / 4, Math.abs(el.h) / 4);
      return `<rect x="${n(el.x)}" y="${n(el.y)}" width="${n(el.w)}" height="${n(el.h)}" rx="${n(r)}" fill="${col(el.fill, ctx)}" stroke="${col(
        el.color,
        ctx,
      )}" stroke-width="${n(el.size)}" stroke-linejoin="round"${dash(el.dash, el.size)}/>`;
    }
    case 'ellipse':
      return `<ellipse cx="${n(el.x + el.w / 2)}" cy="${n(el.y + el.h / 2)}" rx="${n(el.w / 2)}" ry="${n(el.h / 2)}" fill="${col(
        el.fill,
        ctx,
      )}" stroke="${col(el.color, ctx)}" stroke-width="${n(el.size)}"${dash(el.dash, el.size)}/>`;
    case 'line':
    case 'arrow': {
      const c = col(el.color, ctx);
      const line = `<path d="M${n(el.x1)} ${n(el.y1)}L${n(el.x2)} ${n(el.y2)}" fill="none" stroke="${c}" stroke-width="${n(el.size)}" stroke-linecap="round"${dash(
        el.dash,
        el.size,
      )}/>`;
      if (el.type === 'line') return line;
      return `${line}<path d="${arrowHead(el)}" fill="none" stroke="${c}" stroke-width="${n(el.size)}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    case 'pen':
      return `<path d="${penPath(el)}" fill="${col(el.color, ctx)}"${el.highlight ? ' fill-opacity="0.45"' : ''}/>`;
    case 'text':
      return textLines(el.text.split('\n'), el.x, el.y, el.fontSize, col(el.color, ctx));
    case 'sticky': {
      const { fontSize, lines } = stickyLayout(el, ctx.measure);
      const lh = fontSize * LINE_HEIGHT;
      const top = el.y + Math.max(STICKY_PAD, (el.h - lines.length * lh) / 2);
      return `<rect x="${n(el.x)}" y="${n(el.y)}" width="${n(el.w)}" height="${n(el.h)}" rx="6" fill="${col(el.fill, ctx)}"/>${textLines(
        lines,
        el.x + el.w / 2,
        top,
        fontSize,
        STICKY_TEXT,
        'middle',
      )}`;
    }
    case 'image': {
      const src = ctx.files[el.file];
      if (!src || ctx.noImages)
        return `<rect x="${n(el.x)}" y="${n(el.y)}" width="${n(el.w)}" height="${n(el.h)}" fill="#9b9a97" fill-opacity="0.25"/>`;
      return `<image href="${esc(src)}" x="${n(el.x)}" y="${n(el.y)}" width="${n(el.w)}" height="${n(el.h)}" preserveAspectRatio="none"/>`;
    }
  }
}

/** The area an export covers: every element (strokes and arrowheads included) plus a margin. */
export function exportBox(els: El[], margin = 32): Box | null {
  const b = boundsOf(els);
  if (!b) return null;
  const pad = margin + Math.max(0, ...els.map((e) => ('size' in e && e.type !== 'pen' ? e.size * 2 : 0)));
  return { x: Math.floor(b.x - pad), y: Math.floor(b.y - pad), w: Math.ceil(b.w + pad * 2), h: Math.ceil(b.h + pad * 2) };
}

export interface SvgOptions {
  /** Background colour, or null for transparent. */
  background: string | null;
  ink?: string;
  margin?: number;
  measure?: Measure;
  noImages?: boolean;
}

/** A standalone SVG document of the given elements. */
export function boardSvg(els: El[], files: Record<string, string>, opts: SvgOptions) {
  const box = exportBox(els, opts.margin) ?? { x: 0, y: 0, w: 320, h: 200 };
  const ctx: RenderCtx = { ink: opts.ink ?? '#1f1f1f', files, measure: opts.measure, noImages: opts.noImages };
  const bg = opts.background ? `<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" fill="${esc(opts.background)}"/>` : '';
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${box.w}" height="${box.h}" viewBox="${box.x} ${box.y} ${box.w} ${box.h}">` +
    bg +
    els.map((e) => elementSvg(e, ctx)).join('') +
    '</svg>';
  return { svg, width: box.w, height: box.h };
}
