import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as RPointerEvent, ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  cssFamily,
  cssWeight,
  arrowHead,
  bbox,
  displayDeltaToPage,
  displaySize,
  displayToPage,
  inkPath,
  moveBy,
  resizeBox,
  uid,
} from '../model/geometry';
import type { Handle, Rect } from '../model/geometry';
import type { BoxObj, EditObj, LineObj, PageRef, TextObj } from '../model/types';
import { firstBaseline } from '../pdf/export';
import { ensureFont, matchFor, matchNames, onFontLoaded, prepare } from '../pdf/fonts';
import { getDoc, renderInto, textLines } from '../pdf/pdfjs';
import type { TextLine } from '../pdf/pdfjs';
import { useEditor } from '../store';

/** Whether the last press on a text line came from a finger. */
let touchDown = false;

/* ---------- object rendering ---------- */

const HIT = 10; // screen px of extra grab area around thin strokes

/** SVG in page coordinates, anchored at the page origin, so shapes keep their stacking order. */
const PageSvg = ({ children }: { children: ReactNode }) => (
  <svg width="1" height="1" style={{ left: 0, top: 0 }}>
    {children}
  </svg>
);

interface ObjProps {
  o: EditObj;
  zoom: number;
  editing?: boolean;
  onDown?: (e: RPointerEvent, o: EditObj) => void;
  onDouble?: (o: EditObj) => void;
}

export const ObjectView = memo(function ObjectView({ o, zoom, editing, onDown, onDouble }: ObjProps) {
  const down = onDown ? (e: RPointerEvent) => onDown(e, o) : undefined;
  const dbl = onDouble ? () => onDouble(o) : undefined;
  const hitW = HIT / zoom;

  switch (o.type) {
    case 'text':
      return <TextView o={o} editing={!!editing} onDown={down} onDouble={dbl} />;
    case 'image':
      return (
        <div
          className="obj image"
          data-id={o.id}
          style={{ left: o.x, top: o.y, width: o.w, height: o.h, opacity: o.opacity }}
          onPointerDown={down}
        >
          <img src={o.src} alt="" draggable={false} />
        </div>
      );
    case 'highlight':
    case 'whiteout':
      return (
        <div
          className={`obj ${o.type}`}
          data-id={o.id}
          style={{
            left: o.x,
            top: o.y,
            width: o.w,
            height: o.h,
            background: o.fill ?? 'transparent',
            opacity: o.opacity,
            mixBlendMode: o.type === 'highlight' ? 'multiply' : undefined,
          }}
          onPointerDown={down}
        />
      );
    case 'rect':
    case 'ellipse': {
      const sw = o.stroke ? o.strokeWidth : 0;
      const paint = { fill: o.fill ?? 'none', stroke: o.stroke ?? 'none', strokeWidth: sw };
      const hit = {
        className: 'hit',
        fill: o.fill ? 'transparent' : 'none',
        stroke: 'transparent',
        strokeWidth: sw + hitW,
        style: { pointerEvents: o.fill ? 'all' : 'stroke' } as CSSProperties,
        onPointerDown: down,
      };
      const geo =
        o.type === 'rect'
          ? { x: o.x, y: o.y, width: o.w, height: o.h }
          : { cx: o.x + o.w / 2, cy: o.y + o.h / 2, rx: o.w / 2, ry: o.h / 2 };
      return (
        <div className="obj shape" data-id={o.id} style={{ left: 0, top: 0, opacity: o.opacity }}>
          <PageSvg>
            {o.type === 'rect' ? <rect {...geo} {...paint} /> : <ellipse {...geo} {...paint} />}
            {o.type === 'rect' ? <rect {...geo} {...hit} /> : <ellipse {...geo} {...hit} />}
          </PageSvg>
        </div>
      );
    }
    case 'line':
    case 'arrow': {
      const head = o.type === 'arrow' ? arrowHead(o.x1, o.y1, o.x2, o.y2, o.strokeWidth) : null;
      return (
        <div className="obj shape" data-id={o.id} style={{ left: 0, top: 0, opacity: o.opacity }}>
          <PageSvg>
            <line
              x1={o.x1}
              y1={o.y1}
              x2={o.x2}
              y2={o.y2}
              stroke={o.stroke}
              strokeWidth={o.strokeWidth}
              strokeLinecap="round"
              strokeDasharray={o.dashed ? `${o.strokeWidth * 3} ${o.strokeWidth * 2}` : undefined}
            />
            {head && (
              <polyline points={head.join(' ')} fill="none" stroke={o.stroke} strokeWidth={o.strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
            )}
            <line className="hit" x1={o.x1} y1={o.y1} x2={o.x2} y2={o.y2} stroke="transparent" strokeWidth={o.strokeWidth + hitW} onPointerDown={down} />
          </PageSvg>
        </div>
      );
    }
    case 'ink': {
      const d = inkPath(o.points);
      return (
        <div className="obj shape" data-id={o.id} style={{ left: 0, top: 0, opacity: o.opacity }}>
          <PageSvg>
            <path d={d} fill="none" stroke={o.stroke} strokeWidth={o.strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
            <path className="hit" d={d} fill="none" stroke="transparent" strokeWidth={o.strokeWidth + hitW} strokeLinecap="round" onPointerDown={down} />
          </PageSvg>
        </div>
      );
    }
  }
});

export function textStyle(o: TextObj): CSSProperties {
  return {
    left: o.x,
    top: o.y,
    fontSize: o.size,
    lineHeight: o.lineHeight,
    fontFamily: cssFamily(o),
    fontWeight: cssWeight(o),
    fontStyle: o.italic ? 'italic' : 'normal',
    color: o.color,
    opacity: o.opacity,
    textAlign: o.align,
  };
}

function TextView({ o, editing, onDown, onDouble }: { o: TextObj; editing: boolean; onDown?: (e: RPointerEvent) => void; onDouble?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);

  // Load the Google font for preview; until it arrives the generic fallback shows.
  useEffect(() => {
    if (o.family) ensureFont(o.family, cssWeight(o), o.italic);
  }, [o.family, o.weight, o.bold, o.italic]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!editing) {
      // Editing ended (Escape, a click elsewhere, undo): give the keyboard back to the editor.
      if (document.activeElement === el) el.blur();
      return;
    }
    el.textContent = o.text;
    el.focus({ preventScroll: true });
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    // Runs on entering edit mode only; while editing, the DOM owns the text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  return (
    <div
      ref={ref}
      className={`obj text${editing ? ' editing' : ''}`}
      data-id={o.id}
      style={textStyle(o)}
      // React types contentEditable as boolean; 'plaintext-only' keeps pasted formatting out.
      contentEditable={(editing ? 'plaintext-only' : 'false') as unknown as boolean}
      suppressContentEditableWarning
      spellCheck={editing}
      onPointerDown={onDown}
      onDoubleClick={onDouble}
      onInput={(e) => {
        const text = (e.currentTarget.innerText ?? '').replace(/\n$/, '');
        useEditor.getState().patchObjects([o.id], (x) => ({ ...x, text }) as TextObj, false);
      }}
      onKeyDown={(e) => {
        // Only a box being edited handles keys; otherwise shortcuts must reach the editor.
        if (!editing) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          useEditor.getState().setEditing(null);
        }
        // When the caret cannot move, browsers scroll the canvas instead. Move it ourselves.
        if ((e.key === 'Home' || e.key === 'End') && !e.metaKey && !e.ctrlKey) {
          e.preventDefault();
          const sel = window.getSelection() as Selection & { modify?: (a: string, d: string, g: string) => void };
          sel.modify?.(e.shiftKey ? 'extend' : 'move', e.key === 'End' ? 'forward' : 'backward', 'lineboundary');
        }
        if (e.key === 'PageUp' || e.key === 'PageDown') e.preventDefault();
        e.stopPropagation();
      }}
      onBlur={() => {
        // Leaving the box ends editing, unless focus moved into the inspector.
        setTimeout(() => {
          const active = document.activeElement;
          if (active && active.closest('.inspector')) return;
          if (useEditor.getState().editingId === o.id) useEditor.getState().setEditing(null);
        }, 0);
      }}
    >
      {editing ? null : o.text}
    </div>
  );
}

/** Read-only stack of objects, used by thumbnails. */
export function ObjectsLayer({ objects, zoom }: { objects: EditObj[]; zoom: number }) {
  return (
    <>
      {objects.map((o) => (
        <ObjectView key={o.id} o={o} zoom={zoom} />
      ))}
    </>
  );
}

/* ---------- helpers ---------- */

export function innerTransform(p: PageRef, zoom: number): string {
  const W = p.width * zoom;
  const H = p.height * zoom;
  switch (p.rotation) {
    case 90:
      return `translate(${H}px, 0) rotate(90deg)`;
    case 180:
      return `translate(${W}px, ${H}px) rotate(180deg)`;
    case 270:
      return `translate(0, ${W}px) rotate(270deg)`;
    default:
      return 'none';
  }
}

/** Most common colour in a region (background) and the colour furthest from it (text). */
function sampleColors(canvas: HTMLCanvasElement | null, page: PageRef, r: Rect): { text: string; bg: string } {
  const fallback = { text: '#111111', bg: '#ffffff' };
  if (!canvas || !canvas.width) return fallback;
  const k = canvas.width / page.width;
  const x = Math.max(0, Math.floor(r.x * k));
  const y = Math.max(0, Math.floor(r.y * k));
  const w = Math.min(canvas.width - x, Math.ceil(r.w * k));
  const h = Math.min(canvas.height - y, Math.ceil(r.h * k));
  if (w <= 0 || h <= 0) return fallback;
  try {
    const data = canvas.getContext('2d')!.getImageData(x, y, w, h).data;
    const counts = new Map<number, number>();
    for (let i = 0; i < data.length; i += 4) {
      const key = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    let bgKey = 0;
    let best = -1;
    counts.forEach((c, key) => {
      if (c > best) {
        best = c;
        bgKey = key;
      }
    });
    const br = ((bgKey >> 10) << 3) + 4;
    const bg2 = (((bgKey >> 5) & 31) << 3) + 4;
    const bb = ((bgKey & 31) << 3) + 4;
    let far = 0;
    let t = [17, 17, 17];
    for (let i = 0; i < data.length; i += 4) {
      const d = Math.abs(data[i] - br) + Math.abs(data[i + 1] - bg2) + Math.abs(data[i + 2] - bb);
      if (d > far) {
        far = d;
        t = [data[i], data[i + 1], data[i + 2]];
      }
    }
    const hex = (c: number[]) => '#' + c.map((v) => Math.min(255, v).toString(16).padStart(2, '0')).join('');
    const bgHex = br > 248 && bg2 > 248 && bb > 248 ? '#ffffff' : hex([br, bg2, bb]);
    return { text: far > 60 ? hex(t) : '#111111', bg: bgHex };
  } catch {
    return fallback;
  }
}

const lineCache = new Map<string, Promise<TextLine[]>>();

function drag(e: RPointerEvent, move: (ev: PointerEvent) => void, up: (ev: PointerEvent) => void) {
  try {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  } catch {
    // Synthetic events cannot be captured; window listeners still work.
  }
  const onUp = (ev: PointerEvent) => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    up(ev);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
}

/* ---------- page ---------- */

export const PageView = memo(function PageView({ page, index }: { page: PageRef; index: number }) {
  const zoom = useEditor((s) => s.zoom);
  const tool = useEditor((s) => s.tool);
  const objects = useEditor(useShallow((s) => s.doc.objects.filter((o) => o.pageId === page.id)));
  const selection = useEditor(useShallow((s) => s.selection.filter((id) => s.doc.objects.some((o) => o.id === id && o.pageId === page.id))));
  const editingId = useEditor((s) => s.editingId);
  const source = useEditor((s) => (page.src ? s.sources.find((x) => x.id === page.src!.sourceId) : undefined));

  const outer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(index < 3);
  const [marquee, setMarquee] = useState<Rect | null>(null);
  const [lines, setLines] = useState<TextLine[] | null>(null);
  const [, fontsLoaded] = useState(0);

  // Text boxes measure their size from the font; re-measure when a font arrives.
  useEffect(() => onFontLoaded(() => fontsLoaded((n) => n + 1)), []);

  const ds = displaySize(page);
  const W = page.width * zoom;
  const H = page.height * zoom;

  // Render only pages near the viewport.
  useEffect(() => {
    const el = outer.current;
    if (!el) return;
    const io = new IntersectionObserver(([en]) => setVisible(en.isIntersecting), { rootMargin: '1200px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !source || !page.src || !canvas.current) return;
    let cancelled = false;
    let cancel = () => {};
    const t = setTimeout(async () => {
      try {
        const doc = await getDoc(source.id, source.bytes);
        const p = await doc.getPage(page.src!.index + 1);
        if (cancelled || !canvas.current) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const scale = Math.min(zoom * dpr, 4096 / Math.max(page.width, page.height));
        const job = renderInto(p, canvas.current, scale);
        cancel = job.cancel;
        await job.promise;
      } catch (err) {
        if ((err as { name?: string })?.name !== 'RenderingCancelledException') console.warn(err);
      }
    }, 60);
    return () => {
      cancelled = true;
      clearTimeout(t);
      cancel();
    };
  }, [visible, source, page.src, page.width, page.height, zoom]);

  // Load the original text layout for the edit-text tool.
  useEffect(() => {
    if (tool !== 'edit-text' || !visible || !source || !page.src) {
      setLines(null);
      return;
    }
    let alive = true;
    const key = `${source.id}:${page.src.index}`;
    if (!lineCache.has(key)) {
      lineCache.set(
        key,
        getDoc(source.id, source.bytes)
          .then((d) => d.getPage(page.src!.index + 1))
          .then(textLines),
      );
    }
    lineCache
      .get(key)!
      .then(async (l) => {
        if (alive) setLines(l);
        // Find the Google Fonts match for each original font and fetch it ahead of the click.
        await matchNames(l.map((x) => x.fontName));
        const seen = new Set<string>();
        for (const x of l) {
          const m = matchFor(x.fontName);
          const k = m && `${m.family}|${m.weight}|${m.italic}`;
          if (m && k && !seen.has(k)) {
            seen.add(k);
            prepare(m.family, m.weight, m.italic);
          }
        }
      })
      .catch(() => alive && setLines([]));
    return () => {
      alive = false;
    };
  }, [tool, visible, source, page.src]);

  const toPage = (ev: { clientX: number; clientY: number }) => {
    const r = outer.current!.getBoundingClientRect();
    return displayToPage(page, (ev.clientX - r.left) / zoom, (ev.clientY - r.top) / zoom);
  };
  const delta = (ev: { clientX: number; clientY: number }, start: { clientX: number; clientY: number }) =>
    displayDeltaToPage(page, (ev.clientX - start.clientX) / zoom, (ev.clientY - start.clientY) / zoom);

  /* ----- creating objects ----- */
  const onPageDown = (e: RPointerEvent) => {
    if (e.button !== 0) return;
    const s = useEditor.getState();
    s.setActivePage(page.id);
    const pt = toPage(e);
    const base = { id: uid(), pageId: page.id, opacity: 1 };
    const st = s.style;

    // While typing on a phone, a finger on the page may be scrolling or pinching: keep the
    // text (and the keyboard) open, and finish editing only on a plain tap.
    if (s.editingId && e.pointerType === 'touch') {
      const sx = e.clientX;
      const sy = e.clientY;
      let pinched = false;
      const onTouch = (ev: TouchEvent) => {
        if (ev.touches.length > 1) pinched = true;
      };
      const onUp = (ev: PointerEvent) => {
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        window.removeEventListener('touchstart', onTouch);
        if (pinched || ev.type === 'pointercancel' || Math.hypot(ev.clientX - sx, ev.clientY - sy) >= 8) return;
        const now = useEditor.getState();
        now.setEditing(null);
        if (tool === 'select' || tool === 'edit-text') now.select([]);
      };
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
      window.addEventListener('touchstart', onTouch);
      return;
    }

    if (s.editingId) {
      s.setEditing(null);
      if (tool === 'select' || tool === 'edit-text') {
        s.select([]);
        return;
      }
    }

    switch (tool) {
      case 'select': {
        if (e.pointerType === 'touch') {
          const sx = e.clientX;
          const sy = e.clientY;
          const onUp = (ev: PointerEvent) => {
            window.removeEventListener('pointerup', onUp);
            if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) useEditor.getState().select([]);
          };
          window.addEventListener('pointerup', onUp);
          return;
        }
        e.preventDefault();
        const prevSel = e.shiftKey ? s.selection : [];
        if (!e.shiftKey) s.select([]);
        drag(
          e,
          (ev) => {
            const p2 = toPage(ev);
            const r = { x: Math.min(pt.x, p2.x), y: Math.min(pt.y, p2.y), w: Math.abs(p2.x - pt.x), h: Math.abs(p2.y - pt.y) };
            setMarquee(r);
            const hits = useEditor
              .getState()
              .doc.objects.filter((o) => o.pageId === page.id)
              .filter((o) => {
                const b = bbox(o);
                return b.x < r.x + r.w && b.x + b.w > r.x && b.y < r.y + r.h && b.y + b.h > r.y;
              })
              .map((o) => o.id);
            useEditor.getState().select([...new Set([...prevSel, ...hits])]);
          },
          () => setMarquee(null),
        );
        return;
      }
      case 'text': {
        e.preventDefault();
        const t: TextObj = {
          ...base,
          type: 'text',
          x: pt.x,
          y: pt.y - (st.text.size * 1.2) / 2,
          text: '',
          ...st.text,
          lineHeight: 1.2,
        };
        s.checkpoint();
        s.live((d) => ({ ...d, objects: [...d.objects, t] }));
        useEditor.setState({ selection: [t.id], tool: 'select' });
        s.setEditing(t.id);
        return;
      }
      case 'edit-text':
        s.select([]);
        return;
      case 'rect':
      case 'ellipse':
      case 'highlight':
      case 'whiteout': {
        e.preventDefault();
        const shape = tool === 'rect' || tool === 'ellipse';
        const o: BoxObj = {
          ...base,
          type: tool,
          x: pt.x,
          y: pt.y,
          w: 0,
          h: 0,
          fill: tool === 'highlight' ? st.highlight : tool === 'whiteout' ? '#ffffff' : st.fill,
          stroke: shape ? st.stroke : null,
          strokeWidth: shape ? st.strokeWidth : 0,
          opacity: tool === 'highlight' ? 0.55 : 1,
        };
        s.checkpoint();
        s.live((d) => ({ ...d, objects: [...d.objects, o] }));
        let moved = false;
        drag(
          e,
          (ev) => {
            const p2 = toPage(ev);
            let w = Math.abs(p2.x - pt.x);
            let h = Math.abs(p2.y - pt.y);
            if (ev.shiftKey && tool !== 'highlight') w = h = Math.max(w, h);
            const x = p2.x < pt.x ? pt.x - w : pt.x;
            const y = p2.y < pt.y ? pt.y - h : pt.y;
            moved ||= w > 2 || h > 2;
            useEditor.getState().patchObjects([o.id], (x0) => ({ ...x0, x, y, w, h }) as BoxObj, false);
          },
          () => {
            const st2 = useEditor.getState();
            if (!moved) {
              const dh = tool === 'highlight' ? 18 : tool === 'whiteout' ? 40 : 90;
              st2.patchObjects([o.id], (x0) => ({ ...x0, x: pt.x, y: pt.y, w: 140, h: dh }) as BoxObj, false);
            }
            st2.endGesture();
            if (tool === 'highlight') return;
            st2.setTool('select');
            st2.select([o.id]);
          },
        );
        return;
      }
      case 'line':
      case 'arrow': {
        e.preventDefault();
        const o: LineObj = {
          ...base,
          type: tool,
          x1: pt.x,
          y1: pt.y,
          x2: pt.x,
          y2: pt.y,
          stroke: st.stroke,
          strokeWidth: st.strokeWidth,
          dashed: false,
        };
        s.checkpoint();
        s.live((d) => ({ ...d, objects: [...d.objects, o] }));
        let moved = false;
        drag(
          e,
          (ev) => {
            let { x, y } = toPage(ev);
            if (ev.shiftKey) {
              const a = Math.round(Math.atan2(y - pt.y, x - pt.x) / (Math.PI / 4)) * (Math.PI / 4);
              const len = Math.hypot(x - pt.x, y - pt.y);
              x = pt.x + len * Math.cos(a);
              y = pt.y + len * Math.sin(a);
            }
            moved ||= Math.hypot(x - pt.x, y - pt.y) > 3;
            useEditor.getState().patchObjects([o.id], (x0) => ({ ...x0, x2: x, y2: y }) as LineObj, false);
          },
          () => {
            const st2 = useEditor.getState();
            if (!moved) st2.patchObjects([o.id], (x0) => ({ ...x0, x2: pt.x + 120, y2: pt.y }) as LineObj, false);
            st2.endGesture();
            st2.setTool('select');
            st2.select([o.id]);
          },
        );
        return;
      }
      case 'ink': {
        e.preventDefault();
        const o: EditObj = { ...base, type: 'ink', points: [pt.x, pt.y], stroke: st.ink, strokeWidth: st.inkWidth };
        s.checkpoint();
        s.live((d) => ({ ...d, objects: [...d.objects, o] }));
        let pts = [pt.x, pt.y];
        drag(
          e,
          (ev) => {
            const p2 = toPage(ev);
            if (Math.hypot(p2.x - pts[pts.length - 2], p2.y - pts[pts.length - 1]) < 1.5 / zoom) return;
            pts = [...pts, p2.x, p2.y];
            useEditor.getState().patchObjects([o.id], (x0) => ({ ...x0, points: pts }) as EditObj, false);
          },
          () => useEditor.getState().endGesture(),
        );
        return;
      }
    }
  };

  /* ----- moving and resizing ----- */
  const onObjDown = (e: RPointerEvent, o: EditObj) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    const s = useEditor.getState();
    s.setActivePage(page.id);
    if (s.tool !== 'select') return;
    if (s.editingId === o.id) return; // caret placement inside the text being edited
    if (s.editingId) s.setEditing(null);
    if (e.pointerType === 'touch' && o.type === 'text' && s.selection.length === 1 && s.selection[0] === o.id) {
      const sx = e.clientX;
      const sy = e.clientY;
      const onUp = (ev: PointerEvent) => {
        window.removeEventListener('pointerup', onUp);
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) {
          useEditor.getState().checkpoint();
          useEditor.getState().setEditing(o.id);
        }
      };
      window.addEventListener('pointerup', onUp);
    }
    e.preventDefault();

    let ids: string[];
    if (e.shiftKey) {
      ids = s.selection.includes(o.id) ? s.selection.filter((x) => x !== o.id) : [...s.selection, o.id];
      s.select(ids);
      if (!ids.includes(o.id)) return;
    } else {
      ids = s.selection.includes(o.id) ? s.selection : [o.id];
      s.select(ids);
    }
    const starts = new Map(s.doc.objects.filter((x) => ids.includes(x.id)).map((x) => [x.id, x]));
    const start = { clientX: e.clientX, clientY: e.clientY };
    let began = false;
    drag(
      e,
      (ev) => {
        if (!began) {
          if (Math.hypot(ev.clientX - start.clientX, ev.clientY - start.clientY) < 3) return;
          began = true;
          useEditor.getState().checkpoint();
        }
        const d = delta(ev, start);
        useEditor.getState().patchObjects(ids, (x) => moveBy(starts.get(x.id) ?? x, d.x, d.y), false);
      },
      () => {
        if (began) useEditor.getState().endGesture();
      },
    );
  };

  const onDouble = (o: EditObj) => {
    const s = useEditor.getState();
    if (o.type !== 'text' || s.tool !== 'select') return;
    s.checkpoint();
    s.select([o.id]);
    s.setEditing(o.id);
  };

  const onHandleDown = (e: RPointerEvent, o: EditObj, h: Handle | 'p1' | 'p2') => {
    e.stopPropagation();
    e.preventDefault();
    useEditor.getState().checkpoint();
    const start = { clientX: e.clientX, clientY: e.clientY };
    const b0 = bbox(o);
    drag(
      e,
      (ev) => {
        const d = delta(ev, start);
        useEditor.getState().patchObjects(
          [o.id],
          () => {
            if (o.type === 'line' || o.type === 'arrow') {
              return h === 'p1' ? { ...o, x1: o.x1 + d.x, y1: o.y1 + d.y } : { ...o, x2: o.x2 + d.x, y2: o.y2 + d.y };
            }
            if (o.type === 'text') {
              const r = resizeBox(b0, h as Handle, d.x, d.y, true);
              return { ...o, x: r.x, y: r.y, size: Math.max(4, Math.round(o.size * (r.w / b0.w) * 10) / 10) };
            }
            if (o.type === 'ink') {
              const r = resizeBox(b0, h as Handle, d.x, d.y, ev.shiftKey);
              const kx = r.w / b0.w;
              const ky = r.h / b0.h;
              return { ...o, points: o.points.map((v, i) => (i % 2 ? r.y + (v - b0.y) * ky : r.x + (v - b0.x) * kx)) };
            }
            const keep = o.type === 'image' ? !ev.shiftKey : ev.shiftKey;
            return { ...o, ...resizeBox(b0, h as Handle, d.x, d.y, keep) };
          },
          false,
        );
      },
      () => useEditor.getState().endGesture(),
    );
  };

  /* ----- edit existing text: cover the original line and type over it ----- */
  const replaceLine = async (line: TextLine) => {
    const s = useEditor.getState();
    // Use the Google Fonts match for the original font when it can be loaded.
    let match = matchFor(line.fontName) ?? null;
    if (match && !(await prepare(match.family, match.weight, match.italic))) match = null;
    const pad = Math.max(0.6, line.size * 0.06);
    const coverH = line.base - line.y + line.size * 0.26;
    const colors = sampleColors(canvas.current, page, { x: line.x, y: line.y, w: line.w, h: coverH });
    const t: TextObj = {
      id: uid(),
      pageId: page.id,
      type: 'text',
      x: line.x,
      y: 0,
      text: line.text,
      font: line.font,
      size: Math.round(line.size * 10) / 10,
      color: colors.text,
      bold: line.bold,
      italic: line.italic,
      align: 'left',
      lineHeight: 1.2,
      opacity: 1,
      origin: lineKey(line),
      ...(match ? { family: match.family, weight: match.weight, bold: match.weight >= 600, italic: match.italic } : {}),
    };
    t.y = line.base - firstBaseline(t);
    const coverId = uid();
    t.source = {
      x: line.x,
      y: line.y,
      w: line.w,
      h: coverH,
      base: line.base,
      size: line.size,
      font: line.font,
      bold: t.bold,
      italic: t.italic,
      family: t.family,
      weight: t.weight,
      coverId,
    };
    const cover: BoxObj = {
      id: coverId,
      pageId: page.id,
      type: 'whiteout',
      x: line.x - pad,
      y: line.y - pad,
      w: line.w + pad * 2,
      h: coverH + pad * 2,
      fill: colors.bg,
      stroke: null,
      strokeWidth: 0,
      opacity: 1,
    };
    s.setEditing(null);
    s.checkpoint();
    s.live((d) => ({ ...d, objects: [...d.objects, cover, t] }));
    useEditor.setState({ selection: [t.id] });
    s.setEditing(t.id);
  };

  const replaced = new Set(objects.map((o) => (o.type === 'text' ? o.origin : undefined)).filter(Boolean));
  const single = selection.length === 1 ? objects.find((o) => o.id === selection[0]) : undefined;
  const hs = 8 / zoom;

  return (
    <div
      ref={outer}
      id={`page-${page.id}`}
      className="page"
      data-tool={tool}
      data-page={index + 1}
      style={{ width: ds.w * zoom, height: ds.h * zoom }}
      onPointerDown={onPageDown}
    >
      <span className="page-label mono">{index + 1}</span>
      <div className="page-inner" style={{ width: W, height: H, transform: innerTransform(page, zoom) }}>
        {page.src && <canvas ref={canvas} className="page-canvas" />}
        <div className="layer" style={{ width: page.width, height: page.height, transform: `scale(${zoom})` }}>
          {objects.map((o) => (
            <ObjectView key={o.id} o={o} zoom={zoom} editing={editingId === o.id} onDown={onObjDown} onDouble={onDouble} />
          ))}

          {lines?.map((l, i) =>
            replaced.has(lineKey(l)) ? null : (
              <div
                key={i}
                className="text-hit"
                title="Click to edit this text"
                style={{ left: l.x - 1, top: l.y - 1, width: l.w + 2, height: l.base - l.y + l.size * 0.26 + 2 }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  touchDown = e.pointerType === 'touch';
                  if (touchDown) return;
                  e.preventDefault();
                  replaceLine(l);
                }}
                // On touch, open the line on click: it fires only for a tap (not a scroll), and
                // after iOS's emulated mousedown, which would otherwise steal focus from the new box.
                onClick={(e) => {
                  e.stopPropagation();
                  if (touchDown) replaceLine(l);
                }}
              />
            ),
          )}

          {tool === 'select' &&
            selection.map((id) => {
              const o = objects.find((x) => x.id === id);
              if (!o) return null;
              const b = bbox(o);
              const pad = 2 / zoom;
              return (
                <div
                  key={id}
                  className="sel-box"
                  style={{ left: b.x - pad, top: b.y - pad, width: b.w + pad * 2, height: b.h + pad * 2, borderWidth: 1 / zoom }}
                />
              );
            })}

          {tool === 'select' && single && editingId !== single.id && <Handles o={single} size={hs} onDown={onHandleDown} zoom={zoom} />}

          {marquee && (
            <div className="marquee" style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h, borderWidth: 1 / zoom }} />
          )}
        </div>
      </div>
    </div>
  );
});

const lineKey = (l: TextLine) => `${l.x.toFixed(1)},${l.base.toFixed(1)}`;

function Handles({
  o,
  size,
  zoom,
  onDown,
}: {
  o: EditObj;
  size: number;
  zoom: number;
  onDown: (e: RPointerEvent, o: EditObj, h: Handle | 'p1' | 'p2') => void;
}) {
  const style = (x: number, y: number, cursor: string): CSSProperties => ({
    left: x - size / 2,
    top: y - size / 2,
    width: size,
    height: size,
    borderWidth: 1 / zoom,
    cursor,
  });
  if (o.type === 'line' || o.type === 'arrow') {
    return (
      <>
        <div className="handle" style={{ ...style(o.x1, o.y1, 'crosshair'), borderRadius: '50%' }} onPointerDown={(e) => onDown(e, o, 'p1')} />
        <div className="handle" style={{ ...style(o.x2, o.y2, 'crosshair'), borderRadius: '50%' }} onPointerDown={(e) => onDown(e, o, 'p2')} />
      </>
    );
  }
  const b = bbox(o);
  const pad = 2 / zoom;
  const x0 = b.x - pad;
  const y0 = b.y - pad;
  const x1 = b.x + b.w + pad;
  const y1 = b.y + b.h + pad;
  const xm = (x0 + x1) / 2;
  const ym = (y0 + y1) / 2;
  const all: [Handle, number, number, string][] = [
    ['nw', x0, y0, 'nwse-resize'],
    ['ne', x1, y0, 'nesw-resize'],
    ['se', x1, y1, 'nwse-resize'],
    ['sw', x0, y1, 'nesw-resize'],
    ['n', xm, y0, 'ns-resize'],
    ['e', x1, ym, 'ew-resize'],
    ['s', xm, y1, 'ns-resize'],
    ['w', x0, ym, 'ew-resize'],
  ];
  const list = o.type === 'text' ? all.slice(0, 4) : all;
  return (
    <>
      {list.map(([h, x, y, c]) => (
        <div key={h} className="handle" data-handle={h} style={style(x, y, c)} onPointerDown={(e) => onDown(e, o, h)} />
      ))}
    </>
  );
}
