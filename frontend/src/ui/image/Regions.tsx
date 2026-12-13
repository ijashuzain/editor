// Draw, move and resize rectangles on an image (crop box, areas to blur).
// Rectangles are in image pixels; the display is scaled to fit the page.

import { useRef } from 'react';
import type { PointerEvent as RPointerEvent, ReactNode } from 'react';
import type { Rect } from '../../image/pixels';

type Handle = 'move' | 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw' | 'new';
const HANDLES: Handle[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

/** Resize a rect by dragging one handle to (x, y), keeping `aspect` (w/h) if given, inside W×H. */
export function dragHandle(r: Rect, handle: Handle, x: number, y: number, W: number, H: number, aspect?: number | null): Rect {
  let left = r.x;
  let top = r.y;
  let right = r.x + r.w;
  let bottom = r.y + r.h;
  if (handle.includes('w')) left = Math.min(x, right - 1);
  if (handle.includes('e')) right = Math.max(x, left + 1);
  if (handle.includes('n')) top = Math.min(y, bottom - 1);
  if (handle.includes('s')) bottom = Math.max(y, top + 1);
  left = Math.max(0, left);
  top = Math.max(0, top);
  right = Math.min(W, right);
  bottom = Math.min(H, bottom);
  let w = right - left;
  let h = bottom - top;
  if (aspect) {
    if (handle === 'n' || handle === 's') {
      w = h * aspect;
      const cx = r.x + r.w / 2;
      left = cx - w / 2;
    } else {
      h = w / aspect;
      if (handle.includes('n')) top = bottom - h;
    }
    // Shrink to fit inside the image, keeping the shape.
    const k = Math.min(1, left < 0 ? (w + left) / w : 1, top < 0 ? (h + top) / h : 1, left + w > W ? (W - Math.max(0, left)) / w : 1, top + h > H ? (H - Math.max(0, top)) / h : 1);
    if (k < 1) {
      const nw = w * k;
      const nh = h * k;
      if (handle.includes('w')) left = right - nw;
      if (handle.includes('n')) top = bottom - nh;
      w = nw;
      h = nh;
    }
    left = Math.max(0, Math.min(W - w, left));
    top = Math.max(0, Math.min(H - h, top));
  }
  return { x: Math.round(left), y: Math.round(top), w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(h)) };
}

/** The largest centred rect of a given aspect inside W×H (the full image when no aspect). */
export function fullRect(W: number, H: number, aspect?: number | null, fill = 1): Rect {
  let w = W * fill;
  let h = H * fill;
  if (aspect) {
    if (w / h > aspect) w = h * aspect;
    else h = w / aspect;
  }
  return { x: Math.round((W - w) / 2), y: Math.round((H - h) / 2), w: Math.round(w), h: Math.round(h) };
}

export function Regions({
  width,
  height,
  rects,
  onChange,
  selected,
  onSelect,
  multi,
  aspect,
  dim,
  children,
}: {
  width: number;
  height: number;
  rects: Rect[];
  onChange: (rects: Rect[]) => void;
  selected: number;
  onSelect: (i: number) => void;
  /** Multi: drag on empty space to add a rectangle. */
  multi?: boolean;
  aspect?: number | null;
  /** Darken everything outside the first rect (crop). */
  dim?: boolean;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ handle: Handle; index: number; start: Rect; px: number; py: number } | null>(null);

  const toImage = (e: RPointerEvent) => {
    const b = box.current!.getBoundingClientRect();
    return { x: ((e.clientX - b.left) / b.width) * width, y: ((e.clientY - b.top) / b.height) * height };
  };

  const begin = (e: RPointerEvent, handle: Handle, index: number) => {
    e.stopPropagation();
    e.preventDefault();
    box.current!.setPointerCapture(e.pointerId);
    const p = toImage(e);
    if (handle === 'new') {
      const r = { x: Math.round(p.x), y: Math.round(p.y), w: 1, h: 1 };
      onChange([...rects, r]);
      onSelect(rects.length);
      drag.current = { handle: 'se', index: rects.length, start: r, px: p.x, py: p.y };
      return;
    }
    onSelect(index);
    drag.current = { handle, index, start: rects[index], px: p.x, py: p.y };
  };

  const moveTo = (e: RPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = toImage(e);
    let r: Rect;
    if (d.handle === 'move') {
      r = {
        ...d.start,
        x: Math.round(Math.max(0, Math.min(width - d.start.w, d.start.x + p.x - d.px))),
        y: Math.round(Math.max(0, Math.min(height - d.start.h, d.start.y + p.y - d.py))),
      };
    } else r = dragHandle(d.start, d.handle, p.x, p.y, width, height, aspect);
    const next = [...rects];
    next[d.index] = r;
    onChange(next);
  };

  const end = () => {
    const d = drag.current;
    drag.current = null;
    // Drop rectangles too small to mean anything (a click rather than a drag).
    if (d && multi && rects[d.index] && (rects[d.index].w < 4 || rects[d.index].h < 4)) {
      onChange(rects.filter((_, i) => i !== d.index));
      onSelect(-1);
    }
  };

  const pct = (v: number, of: number) => `${(v / of) * 100}%`;

  return (
    <div
      className={`regions checker${multi ? ' multi' : ''}`}
      ref={box}
      style={{ aspectRatio: `${width} / ${height}`, width: `min(100%, calc(70vh * ${width / height}))` }}
      onPointerDown={(e) => (multi ? begin(e, 'new', -1) : onSelect(-1))}
      onPointerMove={moveTo}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div className="regions-base">{children}</div>
      {dim && rects[0] && (
        <svg className="regions-dim" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
          <path fillRule="evenodd" d={`M0 0H${width}V${height}H0Z M${rects[0].x} ${rects[0].y}h${rects[0].w}v${rects[0].h}h${-rects[0].w}Z`} />
        </svg>
      )}
      {rects.map((r, i) => (
        <div
          key={i}
          className={`region${i === selected || !multi ? ' selected' : ''}${dim ? ' crop' : ''}`}
          style={{ left: pct(r.x, width), top: pct(r.y, height), width: pct(r.w, width), height: pct(r.h, height) }}
          onPointerDown={(e) => begin(e, 'move', i)}
        >
          {dim && <div className="crop-grid" />}
          {(i === selected || !multi) &&
            HANDLES.map((h) => <span key={h} className={`handle h-${h}`} onPointerDown={(e) => begin(e, h, i)} />)}
        </div>
      ))}
    </div>
  );
}
