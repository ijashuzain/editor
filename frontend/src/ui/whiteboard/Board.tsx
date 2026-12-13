// The open board: an endless canvas you can pan and zoom, with drawing, shapes,
// text, sticky notes and images. Works with a mouse, a trackpad, touch and a pen.

import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as RPointerEvent } from 'react';
import { ArrowLeft, Maximize, Minus, Plus, Redo2, Undo2 } from 'lucide-react';
import { bounds, boundsOf, boxFrom, canAttach, contains, hit, inBox, move, scale, topAt } from '../../whiteboard/geometry';
import { elementSvg, exportBox } from '../../whiteboard/render';
import { stickyLayout, textSize, withText } from '../../whiteboard/text';
import { cloneElements, parseClip, parseFile, toClip } from '../../whiteboard/file';
import { readImage } from '../../whiteboard/export';
import { saveBoard } from '../../whiteboard/storage';
import { FONT, LINE_HEIGHT, MARKER_SIZES, PEN_SIZES, STICKY_PAD, STROKE_SIZES, uid } from '../../whiteboard/types';
import type { Box, El, LineEl, PenEl, StickyEl, TextEl, View } from '../../whiteboard/types';
import { useEditor } from '../../store';
import { useBoard } from './state';
import type { Tool } from './state';
import { Toolbar, StylePanel } from './Toolbar';
import { ExportMenu } from './ExportMenu';
import { track } from '../../analytics';

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 8;
const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
const toast = (text: string, kind?: 'error' | 'ok' | 'info') => useEditor.getState().toast(text, kind);

type Act =
  | { kind: 'pan'; sx: number; sy: number; view: View }
  | { kind: 'create'; id: string; ox: number; oy: number; before: El[]; moved: boolean }
  | { kind: 'pen'; id: string; before: El[] }
  | { kind: 'move'; ox: number; oy: number; before: El[]; ids: Set<string>; moved: boolean }
  | { kind: 'resize'; handle: string; box: Box; ox: number; oy: number; before: El[]; ids: Set<string>; keep: boolean }
  | { kind: 'end'; id: string; which: 1 | 2; before: El[] }
  | { kind: 'marquee'; ox: number; oy: number; x: number; y: number; base: string[] }
  | { kind: 'erase'; before: El[] }
  | { kind: 'pinch'; d0: number; mx: number; my: number; view: View }
  | { kind: 'idle' };

const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const;
const CURSORS: Record<string, string> = { nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize' };

function handlePos(b: Box, h: string): [number, number] {
  const x = h.includes('w') ? b.x : h.includes('e') ? b.x + b.w : b.x + b.w / 2;
  const y = h.includes('n') ? b.y : h.includes('s') ? b.y + b.h : b.y + b.h / 2;
  return [x, y];
}

const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/* ---------- element layer ---------- */

const ElementView = memo(function ElementView({ el, files }: { el: El; files: Record<string, string> }) {
  const html = useMemo(() => elementSvg(el, { ink: 'currentColor', files }), [el, files]);
  return <g dangerouslySetInnerHTML={{ __html: html }} />;
});

/* ---------- text editing ---------- */

function TextEditor({ el, view, onDone }: { el: TextEl | StickyEl; view: View; onDone: () => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const opened = useRef(0);
  useLayoutEffect(() => {
    const t = ref.current!;
    opened.current = performance.now();
    t.focus();
    t.setSelectionRange(t.value.length, t.value.length);
  }, []);

  // A tap can end with the browser moving focus away a moment after the box opens.
  // Keep the box open then, and close it only on a real blur.
  const blur = () => {
    if (performance.now() - opened.current < 400) {
      requestAnimationFrame(() => ref.current?.focus());
      return;
    }
    onDone();
  };

  const change = (text: string) => {
    const s = useBoard.getState();
    s.setLive(s.elements.map((e) => (e.id !== el.id ? e : e.type === 'text' ? withText(e, text) : { ...e, text })));
  };

  const z = view.zoom;
  let style: React.CSSProperties;
  if (el.type === 'text') {
    const ink = el.color === 'ink' ? 'var(--text)' : el.color;
    style = {
      left: el.x * z + view.x,
      top: el.y * z + view.y,
      width: (el.w + el.fontSize) * z + 4,
      height: el.h * z + 2,
      fontSize: el.fontSize * z,
      color: ink,
    };
  } else {
    const { fontSize, lines } = stickyLayout(el);
    const lh = fontSize * LINE_HEIGHT;
    const top = Math.max(STICKY_PAD, (el.h - lines.length * lh) / 2);
    style = {
      left: el.x * z + view.x,
      top: el.y * z + view.y,
      width: el.w * z,
      height: el.h * z,
      fontSize: fontSize * z,
      padding: `${top * z}px ${STICKY_PAD * z}px 0`,
      textAlign: 'center',
      color: '#1f1f1f',
    };
  }
  return (
    <textarea
      ref={ref}
      className={`wb-text-edit ${el.type}`}
      style={{ ...style, fontFamily: FONT, lineHeight: LINE_HEIGHT }}
      value={el.text}
      spellCheck={el.type === 'sticky'}
      aria-label={el.type === 'text' ? 'Text' : 'Sticky note text'}
      onChange={(e) => change(e.target.value)}
      onBlur={blur}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) {
          e.preventDefault();
          onDone();
        }
      }}
    />
  );
}

/* ---------- the board ---------- */

export function BoardView({ onClose }: { onClose: () => void }) {
  const elements = useBoard((s) => s.elements);
  const files = useBoard((s) => s.files);
  const view = useBoard((s) => s.view);
  const selected = useBoard((s) => s.selected);
  const tool = useBoard((s) => s.tool);
  const editing = useBoard((s) => s.editing);
  const name = useBoard((s) => s.name);
  const canUndo = useBoard((s) => s.past.length > 0);
  const canRedo = useBoard((s) => s.future.length > 0);

  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const act = useRef<Act | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number; type: string }>());
  const penSeen = useRef(false);
  const space = useRef(false);
  const lastTap = useRef({ t: 0, x: 0, y: 0 });
  const lastWorld = useRef<[number, number] | null>(null);
  const editBefore = useRef<El[] | null>(null);
  const [marquee, setMarquee] = useState<Box | null>(null);
  const [panning, setPanning] = useState(false);
  const [dropping, setDropping] = useState(false);

  const S = useBoard.getState;

  /* ----- coordinates ----- */

  const screenRect = () => svgRef.current!.getBoundingClientRect();
  const toWorld = (cx: number, cy: number): [number, number] => {
    const r = screenRect();
    const v = S().view;
    return [(cx - r.left - v.x) / v.zoom, (cy - r.top - v.y) / v.zoom];
  };
  const viewCentre = (): [number, number] => {
    const r = screenRect();
    const v = S().view;
    return [(r.width / 2 - v.x) / v.zoom, (r.height / 2 - v.y) / v.zoom];
  };

  const zoomAt = (z: number, sx: number, sy: number) => {
    const v = S().view;
    const zoom = clampZoom(z);
    const wx = (sx - v.x) / v.zoom, wy = (sy - v.y) / v.zoom;
    S().setView({ zoom, x: sx - wx * zoom, y: sy - wy * zoom });
  };
  const zoomBy = (k: number) => {
    const r = screenRect();
    zoomAt(S().view.zoom * k, r.width / 2, r.height / 2);
  };

  const fit = (els = S().elements) => {
    const r = screenRect();
    const b = exportBox(els, 48);
    if (!b) return S().setView({ x: r.width / 2, y: r.height / 2, zoom: 1 });
    const zoom = clampZoom(Math.min(r.width / b.w, r.height / b.h, 1));
    S().setView({ zoom, x: r.width / 2 - (b.x + b.w / 2) * zoom, y: r.height / 2 - (b.y + b.h / 2) * zoom });
  };

  // First open: fit the drawing, or put the origin in the middle of an empty board.
  useLayoutEffect(() => {
    const v = S().view;
    if (v.x === 0 && v.y === 0 && v.zoom === 1) fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ----- saving ----- */

  const save = (thumb = true) => {
    const s = S();
    if (!s.id) return Promise.resolve();
    return saveBoard(
      { id: s.id, name: s.name || 'Untitled board', elements: s.elements, files: s.files, view: s.view, createdAt: s.createdAt, updatedAt: Date.now() },
      thumb,
    ).catch(() => toast('Couldn’t save this board on this device. Download a board file to keep it.', 'error'));
  };

  useEffect(() => {
    let timer = 0;
    let pending = false;
    // Whether the drawing changed (not just the view), so the preview needs redrawing.
    let drawn = false;
    let lastRev = S().rev;
    let lastView = S().view;
    const unsub = useBoard.subscribe((s) => {
      if (s.rev === lastRev && s.view === lastView) return;
      const changed = s.rev !== lastRev;
      lastRev = s.rev;
      lastView = s.view;
      drawn = drawn || changed;
      clearTimeout(timer);
      pending = true;
      timer = window.setTimeout(() => {
        pending = false;
        save(drawn);
        drawn = false;
      }, changed ? 500 : 1500);
    });
    const flush = () => {
      clearTimeout(timer);
      if (pending) save(true);
      pending = false;
    };
    const hidden = () => document.visibilityState === 'hidden' && flush();
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      unsub();
      // Leaving with the back button: keep the last change.
      flush();
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', hidden);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = async () => {
    finishEditing();
    await save(true);
    onClose();
  };

  /* ----- editing text ----- */

  const startEditing = (id: string, before: El[]) => {
    editBefore.current = before;
    S().select([id]);
    S().setEditing(id);
  };

  function finishEditing() {
    const s = S();
    const id = s.editing;
    if (!id) return;
    const before = editBefore.current ?? s.elements;
    editBefore.current = null;
    s.setEditing(null);
    const el = s.elements.find((e) => e.id === id);
    if (el?.type === 'text' && !el.text.trim()) {
      s.commit(before, s.elements.filter((e) => e.id !== id));
      s.select([]);
    } else s.commit(before);
  }

  /* ----- adding things ----- */

  const add = (el: El, before = S().elements) => {
    S().setLive([...before, el]);
    return el;
  };

  const newText = (x: number, y: number, text = ''): TextEl => {
    const st = S().style;
    const fontSize = st.fontSize;
    return { id: uid(), type: 'text', color: st.color, x, y: y - (fontSize * LINE_HEIGHT) / 2, text, fontSize, ...textSize(text, fontSize) };
  };

  const insertImages = async (list: File[], at?: [number, number]) => {
    const images = list.filter((f) => f.type.startsWith('image/'));
    if (!images.length) return;
    const r = screenRect();
    const [cx, cy] = at ?? viewCentre();
    const maxW = (r.width * 0.6) / S().view.zoom, maxH = (r.height * 0.6) / S().view.zoom;
    const added: El[] = [];
    for (const [i, file] of images.entries()) {
      try {
        const { src, w, h } = await readImage(file);
        const k = Math.min(1, maxW / w, maxH / h);
        const key = uid();
        S().addFile(key, src);
        added.push({ id: uid(), type: 'image', color: 'ink', file: key, w: w * k, h: h * k, x: cx - (w * k) / 2 + i * 24, y: cy - (h * k) / 2 + i * 24 });
      } catch (e) {
        toast((e as Error).message, 'error');
      }
    }
    if (!added.length) return;
    S().apply((els) => [...els, ...added]);
    S().setTool('select');
    S().select(added.map((e) => e.id));
  };

  const pasteElements = (els: El[], newFiles: Record<string, string>, at?: [number, number]) => {
    if (!els.length) return;
    for (const [k, v] of Object.entries(newFiles)) if (!S().files[k]) S().addFile(k, v);
    const b = boundsOf(els)!;
    const [cx, cy] = at ?? viewCentre();
    const copies = cloneElements(els, cx - (b.x + b.w / 2), cy - (b.y + b.h / 2));
    S().apply((cur) => [...cur, ...copies]);
    S().setTool('select');
    S().select(copies.map((e) => e.id));
  };

  const openBoardFile = async (file: File, at?: [number, number]) => {
    try {
      const data = parseFile(await file.text());
      pasteElements(data.elements, data.files, at);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  /* ----- selection helpers ----- */

  const selectedEls = (s = S()) => {
    const ids = new Set(s.selected);
    return s.elements.filter((e) => ids.has(e.id));
  };

  const deleteSelected = () => {
    const ids = new Set(S().selected);
    if (!ids.size) return;
    S().apply((els) => els.filter((e) => !ids.has(e.id)));
    S().select([]);
  };

  const duplicate = () => {
    const sel = selectedEls();
    if (!sel.length) return;
    const copies = cloneElements(sel, 20 / S().view.zoom, 20 / S().view.zoom);
    S().apply((els) => [...els, ...copies]);
    S().select(copies.map((e) => e.id));
  };

  const reorder = (front: boolean) => {
    const ids = new Set(S().selected);
    if (!ids.size) return;
    S().apply((els) => {
      const sel = els.filter((e) => ids.has(e.id));
      const rest = els.filter((e) => !ids.has(e.id));
      return front ? [...rest, ...sel] : [...sel, ...rest];
    });
  };

  /* ----- pointer input ----- */

  const tol = () => 6 / S().view.zoom;
  const selectionBox = () => boundsOf(selectedEls());
  const singleLine = (): LineEl | null => {
    const sel = selectedEls();
    return sel.length === 1 && (sel[0].type === 'line' || sel[0].type === 'arrow') ? sel[0] : null;
  };
  const keepsShape = (els: El[]) => els.length === 1 && (els[0].type === 'text' || els[0].type === 'image');

  /** The resize handle (or connector end) under a screen point, if any. */
  const handleAt = (sx: number, sy: number, touch: boolean): string | null => {
    const v = S().view;
    const r = touch ? 16 : 8;
    const line = singleLine();
    if (line) {
      if (Math.hypot(line.x1 * v.zoom + v.x - sx, line.y1 * v.zoom + v.y - sy) <= r) return 'end1';
      if (Math.hypot(line.x2 * v.zoom + v.x - sx, line.y2 * v.zoom + v.y - sy) <= r) return 'end2';
      return null;
    }
    const b = selectionBox();
    if (!b) return null;
    const sb = { x: b.x * v.zoom + v.x, y: b.y * v.zoom + v.y, w: b.w * v.zoom, h: b.h * v.zoom };
    const corners = keepsShape(selectedEls());
    for (const h of HANDLES) {
      if (corners && h.length === 1) continue;
      const [hx, hy] = handlePos(sb, h);
      if (Math.abs(hx - sx) <= r && Math.abs(hy - sy) <= r) return h;
    }
    return null;
  };

  /** The shape, note, text or image an arrow end dropped here attaches to (anywhere inside it counts). */
  const attachAt = (x: number, y: number, skip: string) => {
    const els = S().elements;
    for (let i = els.length - 1; i >= 0; i--) {
      const e = els[i];
      if (e.id !== skip && canAttach(e) && (inBox(bounds(e), x, y, tol()) || hit(e, x, y, tol()))) return e.id;
    }
    return undefined;
  };

  const cancelAct = () => {
    const a = act.current;
    if (a && 'before' in a) S().setLive(a.before);
    if (a?.kind === 'marquee') setMarquee(null);
    act.current = null;
  };

  const startPinch = () => {
    const [p1, p2] = [...pointers.current.values()].filter((p) => p.type === 'touch');
    const r = screenRect();
    act.current = {
      kind: 'pinch',
      d0: Math.hypot(p1.x - p2.x, p1.y - p2.y) || 1,
      mx: (p1.x + p2.x) / 2 - r.left,
      my: (p1.y + p2.y) / 2 - r.top,
      view: S().view,
    };
  };

  const onDown = (e: RPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.button !== 1) return;
    const s = S();
    if (s.editing) {
      finishEditing();
      return;
    }
    (document.activeElement as HTMLElement | null)?.blur?.();
    svgRef.current!.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
    if (e.pointerType === 'pen') penSeen.current = true;

    const touches = [...pointers.current.values()].filter((p) => p.type === 'touch').length;
    if (e.pointerType === 'touch' && touches >= 2) {
      cancelAct();
      startPinch();
      return;
    }
    if (act.current) return;

    const [x, y] = toWorld(e.clientX, e.clientY);
    lastWorld.current = [x, y];
    const r = screenRect();
    const sx = e.clientX - r.left, sy = e.clientY - r.top;
    const palm = e.pointerType === 'touch' && penSeen.current && tool !== 'hand';
    const t: Tool = space.current || e.button === 1 || palm ? 'hand' : s.tool;
    const st = s.style;
    const before = s.elements;

    const pan = () => {
      act.current = { kind: 'pan', sx: e.clientX, sy: e.clientY, view: s.view };
      setPanning(true);
    };

    switch (t) {
      case 'hand':
        return pan();
      case 'pen':
      case 'marker': {
        const marker = t === 'marker';
        const pressure = e.pointerType === 'pen';
        const el: PenEl = {
          id: uid(),
          type: 'pen',
          color: marker ? st.marker : st.color,
          size: (marker ? MARKER_SIZES : PEN_SIZES)[st.size],
          points: [x, y, pressure ? e.pressure || 0.5 : 0.5],
          pressure,
          highlight: marker || undefined,
        };
        add(el);
        act.current = { kind: 'pen', id: el.id, before };
        return;
      }
      case 'rect':
      case 'ellipse': {
        const el: El = { id: uid(), type: t, color: st.color, fill: st.fill, size: STROKE_SIZES[st.size], dash: st.dash || undefined, x, y, w: 0, h: 0 };
        add(el);
        act.current = { kind: 'create', id: el.id, ox: x, oy: y, before, moved: false };
        return;
      }
      case 'line':
      case 'arrow': {
        const el: LineEl = { id: uid(), type: t, color: st.color, size: STROKE_SIZES[st.size], dash: st.dash || undefined, x1: x, y1: y, x2: x, y2: y, from: attachAt(x, y, '') };
        add(el);
        act.current = { kind: 'create', id: el.id, ox: x, oy: y, before, moved: false };
        return;
      }
      case 'text': {
        const existing = topAt(s.elements, x, y, tol(), (el) => el.type === 'text' || el.type === 'sticky');
        if (existing) return startEditing(existing.id, before);
        const el = add(newText(x, y));
        s.setTool('select');
        return startEditing(el.id, before);
      }
      case 'sticky': {
        const el: StickyEl = { id: uid(), type: 'sticky', color: 'ink', fill: st.sticky, text: '', x: x - 100, y: y - 100, w: 200, h: 200 };
        add(el);
        s.setTool('select');
        return startEditing(el.id, before);
      }
      case 'eraser': {
        act.current = { kind: 'erase', before };
        eraseAt(x, y);
        return;
      }
      case 'select': {
        const handle = handleAt(sx, sy, e.pointerType !== 'mouse');
        if (handle?.startsWith('end')) {
          act.current = { kind: 'end', id: s.selected[0], which: handle === 'end1' ? 1 : 2, before };
          return;
        }
        if (handle) {
          const sel = selectedEls();
          act.current = { kind: 'resize', handle, box: boundsOf(sel)!, ox: x, oy: y, before, ids: new Set(s.selected), keep: keepsShape(sel) };
          return;
        }
        const target = topAt(s.elements, x, y, tol());
        if (target) {
          let ids = s.selected;
          if (e.shiftKey) ids = ids.includes(target.id) ? ids.filter((i) => i !== target.id) : [...ids, target.id];
          else if (!ids.includes(target.id)) ids = [target.id];
          s.select(ids);
          if (ids.includes(target.id)) act.current = { kind: 'move', ox: x, oy: y, before, ids: new Set(ids), moved: false };
          return;
        }
        const box = selectionBox();
        if (box && s.selected.length > 1 && inBox(box, x, y) && !e.shiftKey) {
          act.current = { kind: 'move', ox: x, oy: y, before, ids: new Set(s.selected), moved: false };
          return;
        }
        // On touch an empty spot pans; with a mouse or pen it starts a selection box.
        if (e.pointerType === 'touch') {
          s.select([]);
          return pan();
        }
        const base = e.shiftKey ? s.selected : [];
        if (!e.shiftKey) s.select([]);
        act.current = { kind: 'marquee', ox: x, oy: y, x, y, base };
        return;
      }
    }
  };

  function eraseAt(x: number, y: number) {
    const s = S();
    const gone = s.elements.filter((el) => hit(el, x, y, 8 / s.view.zoom));
    if (gone.length) {
      const ids = new Set(gone.map((g) => g.id));
      s.setLive(s.elements.filter((el) => !ids.has(el.id)));
    }
  }

  const onMove = (e: RPointerEvent<SVGSVGElement>) => {
    const p = pointers.current.get(e.pointerId);
    if (p) {
      p.x = e.clientX;
      p.y = e.clientY;
    }
    const a = act.current;
    const [x, y] = toWorld(e.clientX, e.clientY);
    lastWorld.current = [x, y];
    if (!a || !p) return;
    const s = S();
    switch (a.kind) {
      case 'pinch': {
        const [p1, p2] = [...pointers.current.values()].filter((q) => q.type === 'touch');
        if (!p1 || !p2) return;
        const r = screenRect();
        const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
        const mx = (p1.x + p2.x) / 2 - r.left, my = (p1.y + p2.y) / 2 - r.top;
        const zoom = clampZoom((a.view.zoom * d) / a.d0);
        const wx = (a.mx - a.view.x) / a.view.zoom, wy = (a.my - a.view.y) / a.view.zoom;
        s.setView({ zoom, x: mx - wx * zoom, y: my - wy * zoom });
        return;
      }
      case 'pan':
        s.setView({ ...a.view, x: a.view.x + e.clientX - a.sx, y: a.view.y + e.clientY - a.sy });
        return;
      case 'pen': {
        const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
        const list = events.length ? events : [e.nativeEvent];
        s.setLive(
          s.elements.map((el) => {
            if (el.id !== a.id || el.type !== 'pen') return el;
            const points = el.points.slice();
            for (const ev of list) {
              const [px, py] = toWorld(ev.clientX, ev.clientY);
              const lx = points[points.length - 3], ly = points[points.length - 2];
              if (Math.hypot(px - lx, py - ly) * s.view.zoom < 1) continue;
              points.push(px, py, el.pressure ? ev.pressure || 0.5 : 0.5);
            }
            return { ...el, points };
          }),
        );
        return;
      }
      case 'create': {
        a.moved = a.moved || Math.hypot(x - a.ox, y - a.oy) * s.view.zoom > 3;
        s.setLive(
          s.elements.map((el) => {
            if (el.id !== a.id) return el;
            if (el.type === 'line' || el.type === 'arrow') {
              let x2 = x, y2 = y;
              if (e.shiftKey) {
                // Snap to 15° steps.
                const ang = Math.round(Math.atan2(y - a.oy, x - a.ox) / (Math.PI / 12)) * (Math.PI / 12);
                const len = Math.hypot(x - a.ox, y - a.oy);
                x2 = a.ox + Math.cos(ang) * len;
                y2 = a.oy + Math.sin(ang) * len;
              }
              return { ...el, x2, y2 };
            }
            let bx = x, by = y;
            if (e.shiftKey) {
              const k = Math.max(Math.abs(x - a.ox), Math.abs(y - a.oy));
              bx = a.ox + Math.sign(x - a.ox || 1) * k;
              by = a.oy + Math.sign(y - a.oy || 1) * k;
            }
            return { ...el, ...boxFrom(a.ox, a.oy, bx, by) };
          }),
        );
        return;
      }
      case 'move': {
        const dx = x - a.ox, dy = y - a.oy;
        a.moved = a.moved || Math.hypot(dx, dy) * s.view.zoom > 2;
        if (!a.moved) return;
        s.setLive(
          a.before.map((el) => {
            if (!a.ids.has(el.id)) return el;
            let m = move(el, dx, dy);
            // A connector moved on its own lets go of what it was attached to.
            if (m.type === 'line' || m.type === 'arrow') {
              if (m.from && !a.ids.has(m.from)) m = { ...m, from: undefined };
              if (m.to && !a.ids.has(m.to)) m = { ...m, to: undefined };
            }
            return m;
          }),
        );
        return;
      }
      case 'resize': {
        const b = a.box;
        let x0 = b.x, y0 = b.y, x1 = b.x + b.w, y1 = b.y + b.h;
        const h = a.handle;
        // Move the grabbed edges by how far the pointer moved, so grabbing a handle doesn't jump.
        const dx = x - a.ox, dy = y - a.oy;
        if (h.includes('w')) x0 += dx;
        if (h.includes('e')) x1 += dx;
        if (h.includes('n')) y0 += dy;
        if (h.includes('s')) y1 += dy;
        if ((a.keep || e.shiftKey) && h.length === 2 && b.w && b.h) {
          const k = Math.max(Math.abs(x1 - x0) / b.w, Math.abs(y1 - y0) / b.h);
          const ax = h.includes('w') ? b.x + b.w : b.x, ay = h.includes('n') ? b.y + b.h : b.y;
          x0 = ax;
          y0 = ay;
          x1 = ax + (h.includes('w') ? -1 : 1) * b.w * k;
          y1 = ay + (h.includes('n') ? -1 : 1) * b.h * k;
        }
        const to = boxFrom(x0, y0, x1, y1);
        to.w = Math.max(to.w, 1);
        to.h = Math.max(to.h, 1);
        s.setLive(a.before.map((el) => (a.ids.has(el.id) ? scale(el, b, to) : el)));
        return;
      }
      case 'end':
        s.setLive(
          a.before.map((el) => {
            if (el.id !== a.id || (el.type !== 'line' && el.type !== 'arrow')) return el;
            return a.which === 1 ? { ...el, x1: x, y1: y, from: undefined } : { ...el, x2: x, y2: y, to: undefined };
          }),
        );
        return;
      case 'marquee': {
        a.x = x;
        a.y = y;
        const box = boxFrom(a.ox, a.oy, x, y);
        setMarquee(box);
        const inside = s.elements.filter((el) => contains(box, bounds(el))).map((el) => el.id);
        s.select([...new Set([...a.base, ...inside])]);
        return;
      }
      case 'erase':
        eraseAt(x, y);
        return;
    }
  };

  const onUp = (e: RPointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    const a = act.current;
    if (!a) return;
    const s = S();
    const [x, y] = toWorld(e.clientX, e.clientY);

    if (a.kind === 'pinch') {
      // Wait until every finger is up before starting anything new.
      act.current = pointers.current.size ? { kind: 'idle' } : null;
      return;
    }
    if (a.kind === 'idle') {
      if (!pointers.current.size) act.current = null;
      return;
    }
    act.current = null;
    switch (a.kind) {
      case 'pan':
        setPanning(false);
        break;
      case 'pen':
        s.commit(a.before);
        break;
      case 'create': {
        const el = s.elements.find((q) => q.id === a.id);
        if (!el) break;
        let done: El = el;
        if (el.type === 'line' || el.type === 'arrow') {
          if (!a.moved) {
            s.setLive(a.before);
            break;
          }
          done = { ...el, to: attachAt(el.x2, el.y2, el.from ?? '') };
          if (done.to && done.to === done.from) done.to = undefined;
        } else if (!a.moved && (el.type === 'rect' || el.type === 'ellipse')) {
          // A click makes a shape of a standard size.
          const w = el.type === 'rect' ? 160 : 120, h = el.type === 'rect' ? 100 : 120;
          done = { ...el, x: a.ox - w / 2, y: a.oy - h / 2, w, h };
        }
        s.commit(a.before, s.elements.map((q) => (q.id === a.id ? done : q)));
        s.setTool('select');
        s.select([done.id]);
        break;
      }
      case 'move':
        if (a.moved) s.commit(a.before);
        else if (!e.shiftKey && s.selected.length > 1) {
          // A click on one of several selected elements selects just that one.
          const target = topAt(s.elements, x, y, tol());
          if (target) s.select([target.id]);
        }
        break;
      case 'resize':
        s.commit(a.before);
        break;
      case 'end': {
        const el = s.elements.find((q) => q.id === a.id);
        if (el && (el.type === 'line' || el.type === 'arrow')) {
          const other = a.which === 1 ? el.to : el.from;
          let id = attachAt(x, y, el.id);
          if (id === other) id = undefined;
          s.commit(a.before, s.elements.map((q) => (q.id !== el.id ? q : a.which === 1 ? { ...el, from: id } : { ...el, to: id })));
        }
        break;
      }
      case 'marquee':
        setMarquee(null);
        break;
      case 'erase':
        s.commit(a.before);
        break;
    }

    // Double tap or double click: edit text, or start new text on an empty spot.
    const now = performance.now();
    const t = lastTap.current;
    const still = a.kind === 'marquee' ? Math.hypot(a.x - a.ox, a.y - a.oy) * s.view.zoom < 4 : a.kind === 'move' ? !a.moved : a.kind === 'pan';
    if (still && s.tool === 'select' && now - t.t < 350 && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 12) {
      lastTap.current = { t: 0, x: 0, y: 0 };
      const target = topAt(S().elements, x, y, tol());
      if (target?.type === 'text' || target?.type === 'sticky') startEditing(target.id, S().elements);
      else if (!target) {
        const before = S().elements;
        const el = add(newText(x, y), before);
        startEditing(el.id, before);
      }
      return;
    }
    lastTap.current = still ? { t: now, x: e.clientX, y: e.clientY } : { t: 0, x: 0, y: 0 };
  };

  const onCancel = (e: RPointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    if (act.current?.kind === 'pen') S().commit(act.current.before);
    else cancelAct();
    act.current = null;
    setPanning(false);
  };

  // Wheel: scroll to pan, pinch on a trackpad or Ctrl + wheel to zoom.
  useEffect(() => {
    const svg = svgRef.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const s = S();
      const r = svg.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) {
        const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
        zoomAt(s.view.zoom * Math.exp(-Math.max(-50, Math.min(50, d)) * 0.01), e.clientX - r.left, e.clientY - r.top);
      } else {
        const k = e.deltaMode === 1 ? 16 : 1;
        const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
        const dy = e.shiftKey && !e.deltaX ? 0 : e.deltaY;
        s.setView({ ...s.view, x: s.view.x - dx * k, y: s.view.y - dy * k });
      }
    };
    // Safari's own pinch gestures would zoom the whole page.
    const gesture = (e: Event) => e.preventDefault();
    svg.addEventListener('wheel', wheel, { passive: false });
    svg.addEventListener('gesturestart', gesture);
    return () => {
      svg.removeEventListener('wheel', wheel);
      svg.removeEventListener('gesturestart', gesture);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ----- keyboard, clipboard ----- */

  useEffect(() => {
    const KEYS: Record<string, Tool> = { v: 'select', 1: 'select', h: 'hand', p: 'pen', m: 'marker', r: 'rect', o: 'ellipse', l: 'line', a: 'arrow', t: 'text', s: 'sticky', e: 'eraser' };
    const down = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const s = S();
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();
      if (e.key === ' ') {
        space.current = true;
        setPanning(true);
        e.preventDefault();
        return;
      }
      if (mod && k === 'z') {
        e.preventDefault();
        return e.shiftKey ? s.redo() : s.undo();
      }
      if (mod && k === 'y') {
        e.preventDefault();
        return s.redo();
      }
      if (mod && k === 'a') {
        e.preventDefault();
        s.setTool('select');
        return s.select(s.elements.map((el) => el.id));
      }
      if (mod && k === 'd') {
        e.preventDefault();
        return duplicate();
      }
      if (mod && (k === '=' || k === '+')) {
        e.preventDefault();
        return zoomBy(1.25);
      }
      if (mod && k === '-') {
        e.preventDefault();
        return zoomBy(0.8);
      }
      if (mod && k === '0') {
        e.preventDefault();
        const r = screenRect();
        return zoomAt(1, r.width / 2, r.height / 2);
      }
      if (mod && (e.key === ']' || e.key === '[')) {
        e.preventDefault();
        return reorder(e.key === ']');
      }
      if (mod) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        return deleteSelected();
      }
      if (e.key === 'Escape') {
        s.select([]);
        return s.setTool('select');
      }
      if (e.key === 'Enter' && s.selected.length === 1) {
        const el = selectedEls()[0];
        if (el.type === 'text' || el.type === 'sticky') {
          e.preventDefault();
          return startEditing(el.id, s.elements);
        }
      }
      if (e.key.startsWith('Arrow') && s.selected.length) {
        e.preventDefault();
        const d = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0;
        const dy = e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0;
        const ids = new Set(s.selected);
        return s.apply((els) => els.map((el) => (ids.has(el.id) ? move(el, dx, dy) : el)));
      }
      if (e.shiftKey && e.key === '!') return fit();
      if (k === 'i' && !e.shiftKey) return pickImages();
      if (KEYS[k] && !e.altKey) s.setTool(KEYS[k]);
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        space.current = false;
        if (!act.current) setPanning(false);
      }
    };
    const copy = (e: ClipboardEvent, cut: boolean) => {
      if (isTyping(e.target) || S().editing) return;
      const sel = selectedEls();
      if (!sel.length) return;
      e.preventDefault();
      e.clipboardData?.setData('text/plain', toClip(sel, S().files));
      if (cut) deleteSelected();
    };
    const onCopy = (e: ClipboardEvent) => copy(e, false);
    const onCut = (e: ClipboardEvent) => copy(e, true);
    const paste = (e: ClipboardEvent) => {
      if (isTyping(e.target) || S().editing) return;
      const data = e.clipboardData;
      if (!data) return;
      const imgs = [...data.files].filter((f) => f.type.startsWith('image/'));
      const at = lastWorld.current ?? undefined;
      if (imgs.length) {
        e.preventDefault();
        insertImages(imgs, at);
        return;
      }
      const text = data.getData('text/plain');
      if (!text) return;
      e.preventDefault();
      const clip = parseClip(text);
      if (clip) return pasteElements(clip.elements, clip.files, at);
      // Plain text becomes a text element.
      const [x, y] = at ?? viewCentre();
      const el = newText(x, y, text.slice(0, 5000));
      S().apply((els) => [...els, el]);
      S().setTool('select');
      S().select([el.id]);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('copy', onCopy);
    window.addEventListener('cut', onCut);
    window.addEventListener('paste', paste);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('copy', onCopy);
      window.removeEventListener('cut', onCut);
      window.removeEventListener('paste', paste);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickImages = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml';
    input.multiple = true;
    input.onchange = () => {
      if (!input.files?.length) return;
      track('file');
      insertImages([...input.files]);
    };
    input.click();
  };

  /* ----- drawing ----- */

  const v = view;
  const sel = useMemo(() => {
    const ids = new Set(selected);
    return elements.filter((e) => ids.has(e.id));
  }, [elements, selected]);
  const selBox = boundsOf(sel);
  const line = sel.length === 1 && (sel[0].type === 'line' || sel[0].type === 'arrow') ? sel[0] : null;
  const shown = editing ? elements.map((e) => (e.id === editing && (e.type === 'text' || e.type === 'sticky') ? { ...e, text: '' } : e)) : elements;
  const editingEl = editing ? (elements.find((e) => e.id === editing) as TextEl | StickyEl | undefined) : undefined;
  const sx = (x: number) => x * v.zoom + v.x;
  const sy = (y: number) => y * v.zoom + v.y;

  // Dot grid that stays between 12 and 48 px apart at any zoom.
  let grid = 24 * v.zoom;
  while (grid < 12) grid *= 2;
  while (grid > 48) grid /= 2;

  const cursor = panning ? 'grabbing' : { select: 'default', hand: 'grab', text: 'text', eraser: 'cell' }[tool as string] ?? 'crosshair';

  return (
    <div
      ref={wrapRef}
      className={`wb${dropping ? ' over' : ''}`}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setDropping(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node)) setDropping(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDropping(false);
        const list = [...e.dataTransfer.files];
        const at = toWorld(e.clientX, e.clientY);
        const boardFile = list.find((f) => /\.json$/i.test(f.name) || f.type === 'application/json');
        if (boardFile) openBoardFile(boardFile, at);
        insertImages(list, at);
      }}
    >
      <svg
        ref={svgRef}
        className="wb-canvas"
        style={{ cursor }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
        // The browser's own mousedown would move focus off a text box that was just opened.
        onMouseDown={(e) => e.preventDefault()}
        onContextMenu={(e) => e.preventDefault()}
        role="application"
        aria-label="Whiteboard canvas"
      >
        <defs>
          <pattern id="wb-dots" width={grid} height={grid} x={v.x % grid} y={v.y % grid} patternUnits="userSpaceOnUse">
            <circle cx={1} cy={1} r={1} className="wb-dot" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#wb-dots)" />
        <g transform={`translate(${v.x} ${v.y}) scale(${v.zoom})`} className="wb-ink">
          {shown.map((el) => (
            <ElementView key={el.id} el={el} files={files} />
          ))}
          {sel.length > 1 &&
            sel.map((el) => {
              const b = bounds(el);
              return <rect key={el.id} className="wb-sel-item" x={b.x} y={b.y} width={b.w} height={b.h} vectorEffect="non-scaling-stroke" />;
            })}
        </g>
        {selBox && !line && !editing && (
          <g className="wb-sel">
            <rect x={sx(selBox.x) - 4} y={sy(selBox.y) - 4} width={selBox.w * v.zoom + 8} height={selBox.h * v.zoom + 8} />
            {HANDLES.filter((h) => !(keepsShape(sel) && h.length === 1)).map((h) => {
              const [hx, hy] = handlePos({ x: sx(selBox.x) - 4, y: sy(selBox.y) - 4, w: selBox.w * v.zoom + 8, h: selBox.h * v.zoom + 8 }, h);
              return <rect key={h} className="wb-handle" x={hx - 4.5} y={hy - 4.5} width={9} height={9} rx={2} style={{ cursor: CURSORS[h] }} />;
            })}
          </g>
        )}
        {line && (
          <g className="wb-sel">
            <circle className={`wb-handle${line.from ? ' on' : ''}`} cx={sx(line.x1)} cy={sy(line.y1)} r={5.5} style={{ cursor: 'move' }} />
            <circle className={`wb-handle${line.to ? ' on' : ''}`} cx={sx(line.x2)} cy={sy(line.y2)} r={5.5} style={{ cursor: 'move' }} />
          </g>
        )}
        {marquee && <rect className="wb-marquee" x={sx(marquee.x)} y={sy(marquee.y)} width={marquee.w * v.zoom} height={marquee.h * v.zoom} />}
      </svg>

      {editingEl && <TextEditor key={editingEl.id} el={editingEl} view={v} onDone={finishEditing} />}

      {!elements.length && !editing && (
        <div className="wb-empty">
          <b>Draw, type or drop an image</b>
          <span>Double-click to write. Paste images with Ctrl+V.</span>
        </div>
      )}

      <header className="wb-top">
        <button className="btn icon" aria-label="All boards" data-tip="All boards" onClick={close}>
          <ArrowLeft size={16} strokeWidth={1.5} />
        </button>
        <input
          className="wb-name"
          value={name}
          aria-label="Board name"
          maxLength={120}
          onChange={(e) => S().setName(e.target.value)}
          onBlur={(e) => !e.target.value.trim() && S().setName('Untitled board')}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <span className="spacer" />
        <button className="btn icon" aria-label="Undo" data-tip="Undo (Ctrl+Z)" disabled={!canUndo} onClick={() => S().undo()}>
          <Undo2 size={16} strokeWidth={1.5} />
        </button>
        <button className="btn icon" aria-label="Redo" data-tip="Redo (Ctrl+Shift+Z)" disabled={!canRedo} onClick={() => S().redo()}>
          <Redo2 size={16} strokeWidth={1.5} />
        </button>
        <ExportMenu />
      </header>

      <Toolbar onImage={pickImages} />
      <StylePanel onDelete={deleteSelected} onDuplicate={duplicate} onReorder={reorder} />

      <div className="wb-zoom">
        <button className="btn icon" aria-label="Zoom out" data-tip="Zoom out" onClick={() => zoomBy(0.8)}>
          <Minus size={15} strokeWidth={1.5} />
        </button>
        <button
          className="btn wb-zoom-val mono"
          aria-label="Reset zoom to 100%"
          onClick={() => {
            const r = screenRect();
            zoomAt(1, r.width / 2, r.height / 2);
          }}
        >
          {Math.round(v.zoom * 100)}%
        </button>
        <button className="btn icon" aria-label="Zoom in" data-tip="Zoom in" onClick={() => zoomBy(1.25)}>
          <Plus size={15} strokeWidth={1.5} />
        </button>
        <button className="btn icon" aria-label="Fit to drawing" data-tip="Fit (Shift+1)" onClick={() => fit()}>
          <Maximize size={14} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}

