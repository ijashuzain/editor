// Bounds, hit testing, moving, scaling and attached connectors. Pure functions on
// elements; nothing here touches the DOM.

import type { Box, El, LineEl, PenEl } from './types';

const penBoxes = new WeakMap<PenEl, Box>();

export function bounds(el: El): Box {
  switch (el.type) {
    case 'line':
    case 'arrow':
      return {
        x: Math.min(el.x1, el.x2),
        y: Math.min(el.y1, el.y2),
        w: Math.abs(el.x2 - el.x1),
        h: Math.abs(el.y2 - el.y1),
      };
    case 'pen': {
      const hit = penBoxes.get(el);
      if (hit) return hit;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < el.points.length; i += 3) {
        const x = el.points[i], y = el.points[i + 1];
        if (x < x0) x0 = x;
        if (y < y0) y0 = y;
        if (x > x1) x1 = x;
        if (y > y1) y1 = y;
      }
      const r = el.size / 2;
      const box = el.points.length ? { x: x0 - r, y: y0 - r, w: x1 - x0 + r * 2, h: y1 - y0 + r * 2 } : { x: 0, y: 0, w: 0, h: 0 };
      penBoxes.set(el, box);
      return box;
    }
    default:
      return { x: el.x, y: el.y, w: el.w, h: el.h };
  }
}

export function union(boxes: Box[]): Box | null {
  if (!boxes.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const b of boxes) {
    x0 = Math.min(x0, b.x);
    y0 = Math.min(y0, b.y);
    x1 = Math.max(x1, b.x + b.w);
    y1 = Math.max(y1, b.y + b.h);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export const boundsOf = (els: El[]) => union(els.map(bounds));

/** A box from two corners, in any order. */
export const boxFrom = (ax: number, ay: number, bx: number, by: number): Box => ({
  x: Math.min(ax, bx),
  y: Math.min(ay, by),
  w: Math.abs(bx - ax),
  h: Math.abs(by - ay),
});

export const contains = (outer: Box, inner: Box) =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;

export const inBox = (b: Box, x: number, y: number, pad = 0) =>
  x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad;

export function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Whether a point (board coordinates) touches an element. `tol` is the slack in board units. */
export function hit(el: El, x: number, y: number, tol: number): boolean {
  switch (el.type) {
    case 'rect': {
      const b = bounds(el);
      if (!inBox(b, x, y, tol + el.size / 2)) return false;
      if (el.fill !== 'none') return true;
      const edge = Math.min(Math.abs(x - b.x), Math.abs(x - b.x - b.w), Math.abs(y - b.y), Math.abs(y - b.y - b.h));
      return edge <= tol + el.size / 2;
    }
    case 'ellipse': {
      const rx = el.w / 2, ry = el.h / 2;
      if (rx < 1 || ry < 1) return inBox(bounds(el), x, y, tol);
      const nx = (x - el.x - rx) / rx, ny = (y - el.y - ry) / ry;
      const d = Math.hypot(nx, ny);
      if (el.fill !== 'none') return d <= 1 + tol / Math.min(rx, ry);
      return Math.abs(d - 1) * Math.min(rx, ry) <= tol + el.size / 2;
    }
    case 'line':
    case 'arrow':
      return distToSegment(x, y, el.x1, el.y1, el.x2, el.y2) <= tol + el.size / 2;
    case 'pen': {
      if (!inBox(bounds(el), x, y, tol)) return false;
      const p = el.points;
      if (p.length <= 3) return Math.hypot(x - p[0], y - p[1]) <= tol + el.size / 2;
      for (let i = 3; i < p.length; i += 3) {
        if (distToSegment(x, y, p[i - 3], p[i - 2], p[i], p[i + 1]) <= tol + el.size / 2) return true;
      }
      return false;
    }
    default:
      return inBox(bounds(el), x, y, tol);
  }
}

/** The topmost element under a point. */
export function topAt(els: El[], x: number, y: number, tol: number, only?: (el: El) => boolean): El | null {
  for (let i = els.length - 1; i >= 0; i--) {
    const el = els[i];
    if ((!only || only(el)) && hit(el, x, y, tol)) return el;
  }
  return null;
}

export function move<T extends El>(el: T, dx: number, dy: number): T {
  switch (el.type) {
    case 'line':
    case 'arrow':
      return { ...el, x1: el.x1 + dx, y1: el.y1 + dy, x2: el.x2 + dx, y2: el.y2 + dy };
    case 'pen': {
      const points = el.points.slice();
      for (let i = 0; i < points.length; i += 3) {
        points[i] += dx;
        points[i + 1] += dy;
      }
      return { ...el, points };
    }
    default:
      return { ...el, x: (el as { x: number }).x + dx, y: (el as { y: number }).y + dy };
  }
}

/** Map an element from one box to another (used when resizing a selection). */
export function scale<T extends El>(el: T, from: Box, to: Box): T {
  const sx = from.w ? to.w / from.w : 1;
  const sy = from.h ? to.h / from.h : 1;
  const X = (x: number) => to.x + (x - from.x) * sx;
  const Y = (y: number) => to.y + (y - from.y) * sy;
  switch (el.type) {
    case 'line':
    case 'arrow':
      return { ...el, x1: X(el.x1), y1: Y(el.y1), x2: X(el.x2), y2: Y(el.y2) };
    case 'pen': {
      const points = el.points.slice();
      for (let i = 0; i < points.length; i += 3) {
        points[i] = X(points[i]);
        points[i + 1] = Y(points[i + 1]);
      }
      return { ...el, points };
    }
    case 'text': {
      // Text keeps its shape: its size follows the height of the box.
      const k = Math.abs(sy) || 1;
      const x = Math.min(X(el.x), X(el.x + el.w)), y = Math.min(Y(el.y), Y(el.y + el.h));
      return { ...el, x, y, w: el.w * k, h: el.h * k, fontSize: Math.max(4, el.fontSize * k) };
    }
    default: {
      const ax = X(el.x), bx = X(el.x + el.w), ay = Y(el.y), by = Y(el.y + el.h);
      return { ...el, ...boxFrom(ax, ay, bx, by) };
    }
  }
}

/* ---------- attached connectors ---------- */

export const canAttach = (el: El) => el.type !== 'line' && el.type !== 'arrow' && el.type !== 'pen';

const GAP = 6;

/**
 * The point where a connector meets an element: on the element's outline, on the
 * way from `fx, fy` to its centre, a few pixels short so the arrowhead stays visible.
 */
export function edgePoint(target: El, fx: number, fy: number): [number, number] {
  const b = bounds(target);
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const hw = Math.max(b.w / 2, 1), hh = Math.max(b.h / 2, 1);
  const dx = fx - cx, dy = fy - cy;
  const k = target.type === 'ellipse' ? Math.hypot(dx / hw, dy / hh) : Math.max(Math.abs(dx) / hw, Math.abs(dy) / hh);
  if (k <= 1) return [cx, cy];
  const len = Math.hypot(dx, dy);
  const t = 1 / k + GAP / len;
  return [cx + dx * Math.min(t, 1), cy + dy * Math.min(t, 1)];
}

const centre = (el: El): [number, number] => {
  const b = bounds(el);
  return [b.x + b.w / 2, b.y + b.h / 2];
};

/** A connector with its attached ends moved onto the elements they are attached to. */
export function settleLine(line: LineEl, byId: Map<string, El>): LineEl {
  const a = line.from ? byId.get(line.from) : undefined;
  const b = line.to ? byId.get(line.to) : undefined;
  if (!a && !b) return line.from || line.to ? { ...line, from: undefined, to: undefined } : line;
  const [ax, ay] = a ? centre(a) : [line.x1, line.y1];
  const [bx, by] = b ? centre(b) : [line.x2, line.y2];
  const [x1, y1] = a ? edgePoint(a, bx, by) : [line.x1, line.y1];
  const [x2, y2] = b ? edgePoint(b, ax, ay) : [line.x2, line.y2];
  const next = { ...line, x1, y1, x2, y2, from: a ? line.from : undefined, to: b ? line.to : undefined };
  return next.x1 === line.x1 && next.y1 === line.y1 && next.x2 === line.x2 && next.y2 === line.y2 && next.from === line.from && next.to === line.to
    ? line
    : next;
}

/** Re-settle every attached connector. Returns the same array when nothing moved. */
export function settle(els: El[]): El[] {
  if (!els.some((e) => (e.type === 'line' || e.type === 'arrow') && (e.from || e.to))) return els;
  const byId = new Map(els.map((e) => [e.id, e]));
  let changed = false;
  const out = els.map((e) => {
    if ((e.type !== 'line' && e.type !== 'arrow') || (!e.from && !e.to)) return e;
    const s = settleLine(e, byId);
    if (s !== e) changed = true;
    return s;
  });
  return changed ? out : els;
}
