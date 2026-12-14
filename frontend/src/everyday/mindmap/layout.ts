// Places every visible topic. The central idea sits at (0, 0); its branches go out
// to the right and to the left, and each branch is laid out as a tidy tree with
// its topics stacked and centred on their parent.

import type { Topic } from './model';
import { branchColor, colorHex } from './model';

export const FONT = "ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

export interface Box {
  id: string;
  /** Top-left corner and size, in map units. */
  x: number;
  y: number;
  w: number;
  h: number;
  depth: number;
  side: 1 | -1;
  lines: string[];
  fontSize: number;
  bold: boolean;
  color: string;
  /** Number of hidden topics under a collapsed one. */
  hidden: number;
  hasChildren: boolean;
  parent: string | null;
}

export interface Edge {
  from: string;
  to: string;
  d: string;
  color: string;
  width: number;
}

export interface Layout {
  boxes: Box[];
  byId: Map<string, Box>;
  edges: Edge[];
  bounds: { x: number; y: number; w: number; h: number };
}

/** Measures text width at a font size; the browser uses a canvas, tests use an estimate. */
export type Measure = (text: string, size: number, bold: boolean) => number;

export const estimate: Measure = (text, size) => text.length * size * 0.56;

let ctx: CanvasRenderingContext2D | null | undefined;
export const canvasMeasure: Measure = (text, size, bold) => {
  if (ctx === undefined) ctx = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  if (!ctx) return estimate(text, size, bold);
  ctx.font = `${bold ? 600 : 400} ${size}px ${FONT}`;
  return ctx.measureText(text).width;
};

const MAX_TEXT = 260;
const H_GAP = 56;
const V_GAP = 12;
const PAD = { x: 12, y: 7 };

export const style = (depth: number) =>
  depth === 0 ? { size: 18, bold: true, line: 26, padX: 20, padY: 12 } : depth === 1 ? { size: 15, bold: true, line: 22, padX: 14, padY: 8 } : { size: 14, bold: false, line: 20, padX: PAD.x, padY: PAD.y };

/** Breaks text into lines no wider than `max`, keeping the author's own line breaks. */
export function wrap(text: string, size: number, bold: boolean, measure: Measure, max = MAX_TEXT): string[] {
  const out: string[] = [];
  for (const para of (text || '').split('\n')) {
    const words = para.split(/(\s+)/).filter((w) => w.length);
    let line = '';
    for (const w of words) {
      const trial = line + w;
      if (!line || measure(trial.trimEnd(), size, bold) <= max) {
        line = trial;
        continue;
      }
      out.push(line.trimEnd());
      line = w.trimStart();
      // A single word longer than the line is cut where it must be.
      while (line && measure(line, size, bold) > max) {
        let n = line.length - 1;
        while (n > 1 && measure(line.slice(0, n), size, bold) > max) n--;
        out.push(line.slice(0, n));
        line = line.slice(n);
      }
    }
    out.push(line.trimEnd());
  }
  return out.length ? out : [''];
}

interface Sized {
  t: Topic;
  w: number;
  h: number;
  lines: string[];
  depth: number;
  /** Height of this topic's visible subtree. */
  span: number;
  kids: Sized[];
}

function size(t: Topic, depth: number, measure: Measure): Sized {
  const s = style(depth);
  const lines = wrap(t.text || (depth === 0 ? 'Central idea' : ''), s.size, s.bold, measure);
  const textW = Math.max(...lines.map((l) => measure(l, s.size, s.bold)), depth === 0 ? 80 : 36);
  const w = Math.ceil(textW + s.padX * 2);
  const h = lines.length * s.line + s.padY * 2;
  const kids = t.collapsed ? [] : t.children.map((c) => size(c, depth + 1, measure));
  const kidsSpan = kids.reduce((a, k) => a + k.span, 0) + Math.max(0, kids.length - 1) * V_GAP;
  return { t, w, h, lines, depth, span: Math.max(h, kidsSpan), kids };
}

/** Which side each main branch goes on: about half the height on each side, in order. */
export function sides(spans: number[]): (1 | -1)[] {
  const total = spans.reduce((a, b) => a + b, 0);
  let acc = 0;
  return spans.map((s) => {
    const side: 1 | -1 = spans.length < 2 || acc + s / 2 <= total / 2 ? 1 : -1;
    acc += s;
    return side;
  });
}

export function edgePath(a: Box, b: Box): string {
  const x1 = b.side === 1 ? a.x + a.w : a.x;
  const y1 = a.y + a.h / 2;
  const x2 = b.side === 1 ? b.x : b.x + b.w;
  const y2 = b.y + b.h / 2;
  const mx = (x1 + x2) / 2;
  return `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
}

export function layout(root: Topic, measure: Measure = canvasMeasure): Layout {
  const tree = size(root, 0, measure);
  const boxes: Box[] = [];
  const hiddenCount = (t: Topic): number => t.children.reduce((a, c) => a + 1 + hiddenCount(c), 0);

  const place = (n: Sized, x: number, cy: number, side: 1 | -1, parent: string | null) => {
    const color = colorHex(branchColor(root, n.t.id));
    const s = style(n.depth);
    const box: Box = {
      id: n.t.id,
      x: side === 1 ? x : x - n.w,
      y: cy - n.h / 2,
      w: n.w,
      h: n.h,
      depth: n.depth,
      side,
      lines: n.lines,
      fontSize: s.size,
      bold: s.bold,
      color,
      hidden: n.t.collapsed ? hiddenCount(n.t) : 0,
      hasChildren: n.t.children.length > 0,
      parent,
    };
    boxes.push(box);
    const kidsSpan = n.kids.reduce((a, k) => a + k.span, 0) + Math.max(0, n.kids.length - 1) * V_GAP;
    let y = cy - kidsSpan / 2;
    const nx = side === 1 ? box.x + box.w + H_GAP : box.x - H_GAP;
    for (const k of n.kids) {
      place(k, nx, y + k.span / 2, side, n.t.id);
      y += k.span + V_GAP;
    }
  };

  // The root, then each side's branches stacked and centred on it.
  const rootBox: Box = {
    id: root.id,
    x: -tree.w / 2,
    y: -tree.h / 2,
    w: tree.w,
    h: tree.h,
    depth: 0,
    side: 1,
    lines: tree.lines,
    fontSize: style(0).size,
    bold: true,
    color: '',
    hidden: root.collapsed ? hiddenCount(root) : 0,
    hasChildren: root.children.length > 0,
    parent: null,
  };
  boxes.push(rootBox);
  const side = sides(tree.kids.map((k) => k.span));
  for (const dir of [1, -1] as const) {
    const kids = tree.kids.filter((_, i) => side[i] === dir);
    const span = kids.reduce((a, k) => a + k.span, 0) + Math.max(0, kids.length - 1) * V_GAP;
    let y = -span / 2;
    const x = dir === 1 ? rootBox.x + rootBox.w + H_GAP * 1.3 : rootBox.x - H_GAP * 1.3;
    for (const k of kids) {
      place(k, x, y + k.span / 2, dir, root.id);
      y += k.span + V_GAP;
    }
  }

  const byId = new Map(boxes.map((b) => [b.id, b]));
  const edges: Edge[] = [];
  for (const b of boxes) {
    if (!b.parent) continue;
    const p = byId.get(b.parent)!;
    edges.push({ from: p.id, to: b.id, d: edgePath(p, b), color: b.color, width: b.depth === 1 ? 2.5 : 1.75 });
  }
  const minX = Math.min(...boxes.map((b) => b.x));
  const minY = Math.min(...boxes.map((b) => b.y));
  const maxX = Math.max(...boxes.map((b) => b.x + b.w));
  const maxY = Math.max(...boxes.map((b) => b.y + b.h));
  return { boxes, byId, edges, bounds: { x: minX, y: minY, w: maxX - minX, h: maxY - minY } };
}

/** The topic in a direction from the selected one, for arrow-key moves. */
export function neighbour(l: Layout, id: string, key: 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown'): string | null {
  const b = l.byId.get(id);
  if (!b) return null;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const dir = key === 'ArrowRight' ? [1, 0] : key === 'ArrowLeft' ? [-1, 0] : key === 'ArrowDown' ? [0, 1] : [0, -1];
  // Sideways: the parent when going back toward the centre, otherwise the child nearest in height.
  if (dir[0] !== 0 && b.depth > 0 && dir[0] === -b.side) return b.parent;
  if (dir[0] !== 0) {
    const kids = l.boxes.filter((k) => k.parent === id && (b.depth > 0 || k.side === dir[0]));
    if (!kids.length) return null;
    return kids.reduce((best, k) => (Math.abs(k.y + k.h / 2 - cy) < Math.abs(best.y + best.h / 2 - cy) ? k : best)).id;
  }
  // Up and down: the nearest topic above or below on the same side, preferring the same depth.
  let best: Box | null = null;
  let bestScore = Infinity;
  for (const o of l.boxes) {
    if (o.id === id || o.depth === 0 || (b.depth > 0 && o.side !== b.side)) continue;
    const oy = o.y + o.h / 2;
    if ((oy - cy) * dir[1] <= 1) continue;
    const score = Math.abs(oy - cy) + Math.abs(o.x + o.w / 2 - cx) * 0.6 + (o.depth === b.depth ? 0 : 400);
    if (score < bestScore) {
      bestScore = score;
      best = o;
    }
  }
  return best?.id ?? null;
}
