// The open mind map, full screen. Topics are placed by layout.ts; this file draws
// them, handles selecting, typing, dragging topics onto others, panning and
// zooming, and saves every change in this browser.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  ArrowLeft,
  ChevronsDownUp,
  CornerDownRight,
  Download,
  ListTree,
  Maximize,
  Minus,
  Palette,
  Plus,
  Redo2,
  Trash2,
  Undo2,
} from 'lucide-react';
import { saveBytes } from '../../../actions';
import { FONT, layout, neighbour } from '../../../everyday/mindmap/layout';
import type { Box, Layout } from '../../../everyday/mindmap/layout';
import type { MindMap, Topic } from '../../../everyday/mindmap/model';
import {
  BRANCH_COLORS,
  addChild,
  addSibling,
  branchColor,
  find,
  isInside,
  move,
  remove,
  setColor,
  setText,
  shift,
  toggleCollapsed,
} from '../../../everyday/mindmap/model';
import { parseOutline, toFile, toMarkdown, toText } from '../../../everyday/mindmap/file';
import { pdfBlob, pngBlob, svgBlob } from '../../../everyday/mindmap/export';
import { saveMap } from '../../../everyday/mindmap/storage';
import { copyText, toast } from '../copy';

interface View {
  x: number;
  y: number;
  zoom: number;
}

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 3;
const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
const safeName = (s: string) => s.replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'mind-map';

function hit(l: Layout, x: number, y: number, skip?: (id: string) => boolean): Box | null {
  for (let i = l.boxes.length - 1; i >= 0; i--) {
    const b = l.boxes[i];
    if (skip?.(b.id)) continue;
    if (x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 4 && y <= b.y + b.h + 4) return b;
  }
  return null;
}

type Drag =
  | { kind: 'pan'; id: number; sx: number; sy: number; vx: number; vy: number }
  | { kind: 'topic'; id: number; topic: string; sx: number; sy: number; moved: boolean; wx: number; wy: number; target: string | null }
  | { kind: 'pinch'; dist: number; zoom: number; cx: number; cy: number; vx: number; vy: number };

export function MapView({ initial, onClose }: { initial: MindMap; onClose: () => void }) {
  const [map, setMap] = useState<MindMap>(initial);
  const [selected, setSelected] = useState<string | null>(initial.root.id);
  const [editing, setEditing] = useState<{ id: string; text: string; isNew: boolean } | null>(null);
  const [view, setView] = useState<View | null>(initial.view ?? null);
  const [menu, setMenu] = useState<'export' | 'color' | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const undo = useRef<Topic[]>([]);
  const redo = useRef<Topic[]>([]);
  const host = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const lay = useMemo(() => layout(map.root), [map.root]);
  const mapRef = useRef(map);
  mapRef.current = map;

  /* ---------- saving ---------- */

  const saveTimer = useRef<ReturnType<typeof setTimeout>>();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveMap(mapRef.current).catch(() => toast('This browser isn’t letting the page save mind maps. Export a mind map file to keep your work.', 'error'));
    }, 400);
  }, [map]);
  // Save what's pending when the map closes.
  useEffect(
    () => () => {
      clearTimeout(saveTimer.current);
      void saveMap(mapRef.current).catch(() => {});
    },
    [],
  );

  /** Changes the topics, remembering the old tree for undo. */
  const commit = (root: Topic) => {
    if (root === mapRef.current.root) return;
    undo.current.push(mapRef.current.root);
    if (undo.current.length > 200) undo.current.shift();
    redo.current = [];
    mapRef.current = { ...mapRef.current, root };
    setMap((m) => ({ ...m, root, updatedAt: Date.now() }));
  };
  const setViewSaved = (v: View) => {
    setView(v);
    setMap((m) => ({ ...m, view: v }));
  };

  /* ---------- view ---------- */

  const size = () => {
    const r = host.current?.getBoundingClientRect();
    return { w: r?.width ?? 800, h: r?.height ?? 600 };
  };
  const fit = (l: Layout = lay) => {
    const { w, h } = size();
    const zoom = clampZoom(Math.min(1.2, (w - 80) / l.bounds.w, (h - 150) / l.bounds.h));
    const v = { zoom, x: w / 2 - (l.bounds.x + l.bounds.w / 2) * zoom, y: h / 2 + 20 - (l.bounds.y + l.bounds.h / 2) * zoom };
    setViewSaved(v);
  };
  useLayoutEffect(() => {
    if (!view) fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const v = view ?? { x: 0, y: 0, zoom: 1 };

  const zoomAt = (factor: number, cx?: number, cy?: number) => {
    const { w, h } = size();
    const px = cx ?? w / 2;
    const py = cy ?? h / 2;
    const zoom = clampZoom(v.zoom * factor);
    const k = zoom / v.zoom;
    setViewSaved({ zoom, x: px - (px - v.x) * k, y: py - (py - v.y) * k });
  };

  /** Pans just enough to show a topic. */
  const reveal = (id: string, l: Layout) => {
    const b = l.byId.get(id);
    if (!b || !view) return;
    const { w, h } = size();
    const pad = 60;
    const sx = b.x * v.zoom + v.x;
    const sy = b.y * v.zoom + v.y;
    const sw = b.w * v.zoom;
    const sh = b.h * v.zoom;
    let dx = 0;
    let dy = 0;
    if (sx < pad) dx = pad - sx;
    else if (sx + sw > w - pad) dx = w - pad - sx - sw;
    if (sy < pad + 40) dy = pad + 40 - sy;
    else if (sy + sh > h - pad) dy = h - pad - sy - sh;
    if (dx || dy) setViewSaved({ ...v, x: v.x + dx, y: v.y + dy });
  };
  useEffect(() => {
    if (selected) reveal(selected, lay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, lay]);

  /* ---------- edits ---------- */

  // The topic being typed in, also kept in a ref so a blur that fires right after
  // Enter or a click can't apply the same edit twice.
  const editRef = useRef(editing);
  editRef.current = editing;

  const startEdit = (id: string, text?: string, isNew = false) => {
    const f = find(mapRef.current.root, id);
    if (!f) return;
    setSelected(id);
    const e = { id, text: text ?? f.t.text, isNew };
    editRef.current = e;
    setEditing(e);
  };
  /** Applies (or drops) the text being typed. Returns the tree after it. */
  const finishEdit = (keep = true): Topic => {
    const cur = editRef.current;
    editRef.current = null;
    if (!cur) return mapRef.current.root;
    setEditing(null);
    const { id, isNew } = cur;
    const text = cur.text.trim();
    let root = mapRef.current.root;
    if (!keep || !text) {
      // A new topic left empty goes away again; an old one keeps its text.
      if (isNew) {
        const parent = find(root, id)?.parent;
        const sibs = parent?.children ?? [];
        const back = sibs[sibs.findIndex((c) => c.id === id) - 1] ?? parent;
        root = remove(root, id);
        undo.current.pop();
        mapRef.current = { ...mapRef.current, root };
        setMap((m) => ({ ...m, root, updatedAt: Date.now() }));
        setSelected(back?.id ?? root.id);
      }
      return root;
    }
    root = setText(root, id, text);
    if (isNew) {
      // The text of a new topic belongs to the same undo step as adding it.
      mapRef.current = { ...mapRef.current, root };
      setMap((m) => ({ ...m, root, updatedAt: Date.now() }));
    } else {
      commit(root);
      mapRef.current = { ...mapRef.current, root };
    }
    return root;
  };

  const addUnder = (parentId: string, root = mapRef.current.root) => {
    const r = addChild(root, parentId);
    commitFrom(root, r.root);
    startEditNew(r.id, r.root);
  };
  const addNext = (id: string, root = mapRef.current.root) => {
    const r = addSibling(root, id);
    commitFrom(root, r.root);
    startEditNew(r.id, r.root);
  };
  /** Like commit, but from a tree that may be newer than the one on screen (after an edit in the same step). */
  const commitFrom = (from: Topic, root: Topic) => {
    undo.current.push(from);
    redo.current = [];
    mapRef.current = { ...mapRef.current, root };
    setMap((m) => ({ ...m, root, updatedAt: Date.now() }));
  };
  const startEditNew = (id: string, root: Topic) => {
    setSelected(id);
    const e = { id, text: find(root, id)?.t.text ?? '', isNew: true };
    editRef.current = e;
    setEditing(e);
  };

  const del = (id: string) => {
    const root = mapRef.current.root;
    if (id === root.id) return toast('The central idea can’t be deleted. Type over it instead.', 'info');
    const f = find(root, id);
    if (!f?.parent) return;
    const sibs = f.parent.children;
    const i = sibs.findIndex((c) => c.id === id);
    const next = sibs[i + 1] ?? sibs[i - 1] ?? f.parent;
    commit(remove(root, id));
    setSelected(next.id);
  };

  const doUndo = () => {
    const prev = undo.current.pop();
    if (!prev) return;
    redo.current.push(mapRef.current.root);
    setEditing(null);
    setMap((m) => ({ ...m, root: prev, updatedAt: Date.now() }));
    if (selected && !find(prev, selected)) setSelected(prev.id);
  };
  const doRedo = () => {
    const next = redo.current.pop();
    if (!next) return;
    undo.current.push(mapRef.current.root);
    setEditing(null);
    setMap((m) => ({ ...m, root: next, updatedAt: Date.now() }));
    if (selected && !find(next, selected)) setSelected(next.id);
  };

  /* ---------- keyboard ---------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (editing) return;
      const el = e.target as HTMLElement;
      if (el?.closest?.('input, textarea, select, [contenteditable]')) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        return e.shiftKey ? doRedo() : doUndo();
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        return doRedo();
      }
      if (mod && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        return zoomAt(1.2);
      }
      if (mod && e.key === '-') {
        e.preventDefault();
        return zoomAt(1 / 1.2);
      }
      if (mod && e.key === '0') {
        e.preventDefault();
        return fit();
      }
      if (e.key === 'Escape') {
        if (menu) setMenu(null);
        else setSelected(null);
        return;
      }
      if (!selected) {
        if (e.key === 'Tab' || e.key === 'Enter' || e.key.startsWith('Arrow')) {
          e.preventDefault();
          setSelected(mapRef.current.root.id);
        }
        return;
      }
      if (el?.closest?.('button') && (e.key === 'Enter' || e.key === ' ')) return;
      if (e.key === 'Tab') {
        e.preventDefault();
        return addUnder(selected);
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        return e.shiftKey ? addUnder(selected) : addNext(selected);
      }
      if (e.key === 'F2') {
        e.preventDefault();
        return startEdit(selected);
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        return del(selected);
      }
      if (e.key === ' ') {
        e.preventDefault();
        return commit(toggleCollapsed(mapRef.current.root, selected));
      }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) return commit(shift(mapRef.current.root, selected, e.key === 'ArrowUp' ? -1 : 1));
        const n = neighbour(lay, selected, e.key);
        if (n) setSelected(n);
        return;
      }
      // Typing a letter starts writing over the selected topic.
      if (e.key.length === 1 && !mod && !e.altKey) {
        e.preventDefault();
        startEdit(selected, e.key);
      }
    };
    const onPaste = (e: ClipboardEvent) => {
      if (editing || !selected) return;
      const el = e.target as HTMLElement;
      if (el?.closest?.('input, textarea, [contenteditable]')) return;
      const text = e.clipboardData?.getData('text/plain') ?? '';
      const topics = parseOutline(text);
      if (!topics.length) return;
      e.preventDefault();
      let root = mapRef.current.root;
      for (const t of topics) root = addChild(root, selected, t).root;
      commit(root);
      toast(`Added ${topics.length === 1 ? 'a topic' : `${topics.length} topics`}`, 'ok');
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('paste', onPaste);
    };
  });

  /* ---------- pointer ---------- */

  const local = (e: { clientX: number; clientY: number }) => {
    const r = host.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const toWorld = (p: { x: number; y: number }) => ({ x: (p.x - v.x) / v.zoom, y: (p.y - v.y) / v.zoom });

  const onDown = (e: ReactPointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    setMenu(null);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      setDrag({ kind: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: v.zoom, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, vx: v.x, vy: v.y });
      return;
    }
    const target = (e.target as Element).closest('[data-fold]');
    if (target) {
      const id = target.getAttribute('data-fold')!;
      commit(toggleCollapsed(mapRef.current.root, id));
      return;
    }
    const w = toWorld(p);
    const b = hit(lay, w.x, w.y);
    if (b) {
      setSelected(b.id);
      setDrag({ kind: 'topic', id: e.pointerId, topic: b.id, sx: p.x, sy: p.y, moved: false, wx: w.x, wy: w.y, target: null });
    } else {
      setDrag({ kind: 'pan', id: e.pointerId, sx: p.x, sy: p.y, vx: v.x, vy: v.y });
    }
  };

  const onMove = (e: ReactPointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    if (!drag) return;
    if (drag.kind === 'pinch') {
      const [a, b] = [...pointers.current.values()];
      if (!a || !b) return;
      const zoom = clampZoom((drag.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / (drag.dist || 1));
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2;
      const k = zoom / drag.zoom;
      setView({ zoom, x: cx - (drag.cx - drag.vx) * k, y: cy - (drag.cy - drag.vy) * k });
      return;
    }
    if (drag.id !== e.pointerId) return;
    if (drag.kind === 'pan') {
      setView({ ...v, x: drag.vx + p.x - drag.sx, y: drag.vy + p.y - drag.sy });
      return;
    }
    const moved = drag.moved || Math.hypot(p.x - drag.sx, p.y - drag.sy) > 5;
    if (!moved || drag.topic === mapRef.current.root.id) return;
    const w = toWorld(p);
    const over = hit(lay, w.x, w.y, (id) => isInside(mapRef.current.root, drag.topic, id));
    setDrag({ ...drag, moved, wx: w.x, wy: w.y, target: over?.id ?? null });
  };

  const onUp = (e: ReactPointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (!drag) return;
    if (drag.kind === 'pinch') {
      if (pointers.current.size < 2) {
        setDrag(null);
        setViewSaved(v);
      }
      return;
    }
    if (drag.id !== e.pointerId) return;
    if (drag.kind === 'pan') setViewSaved(v);
    if (drag.kind === 'topic' && drag.moved && drag.target) {
      const parent = find(mapRef.current.root, drag.topic)?.parent;
      if (parent?.id !== drag.target) commit(move(mapRef.current.root, drag.topic, drag.target));
    }
    setDrag(null);
  };

  const onWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      const p = local(e);
      zoomAt(Math.exp(-e.deltaY * 0.01), p.x, p.y);
    } else setViewSaved({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY });
  };
  // Stop the page from zooming on pinch-to-zoom trackpad gestures over the map.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const stop = (e: WheelEvent) => e.preventDefault();
    el.addEventListener('wheel', stop, { passive: false });
    return () => el.removeEventListener('wheel', stop);
  }, []);

  /* ---------- export ---------- */

  const exportAs = async (kind: 'png' | 'svg' | 'pdf' | 'md' | 'txt' | 'file' | 'copy') => {
    setMenu(null);
    const name = safeName(map.name);
    const full = layout(map.root);
    try {
      if (kind === 'png') saveBytes(`${name}.png`, (await pngBlob(full)).blob, 'image/png');
      else if (kind === 'svg') saveBytes(`${name}.svg`, svgBlob(full, false), 'image/svg+xml');
      else if (kind === 'pdf') saveBytes(`${name}.pdf`, await pdfBlob(full, map.name), 'application/pdf');
      else if (kind === 'md') saveBytes(`${name}.md`, new Blob([toMarkdown(map.root)], { type: 'text/markdown' }), 'text/markdown');
      else if (kind === 'txt') saveBytes(`${name}.txt`, new Blob([toText(map.root)], { type: 'text/plain' }), 'text/plain');
      else if (kind === 'file') saveBytes(`${name}.mindmap.json`, new Blob([toFile(map)], { type: 'application/json' }), 'application/json');
      else await copyText(toMarkdown(map.root), 'Outline copied');
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  };

  /* ---------- drawing ---------- */

  const sel = selected ? lay.byId.get(selected) : undefined;
  const selColor = selected ? branchColor(map.root, selected) : undefined;
  const dragging = drag?.kind === 'topic' && drag.moved ? drag : null;
  const editBox = editing ? lay.byId.get(editing.id) : undefined;
  const lineH = (b: Box) => (b.depth === 0 ? 26 : b.depth === 1 ? 22 : 20);

  return (
    <div className="mm" ref={host} tabIndex={-1}>
      <svg
        className="mm-canvas"
        style={{ fontFamily: FONT }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onWheel={onWheel}
        onDoubleClick={(e) => {
          const w = toWorld(local(e));
          const b = hit(lay, w.x, w.y);
          if (b) startEdit(b.id);
          else if (selected) addUnder(selected);
        }}
      >
        <g transform={`translate(${v.x} ${v.y}) scale(${v.zoom})`}>
          {lay.edges.map((e) => (
            <path key={e.to} className={`mm-edge${dragging && isInside(map.root, dragging.topic, e.to) ? ' ghosted' : ''}`} d={e.d} stroke={e.color} strokeWidth={e.width} />
          ))}
          {lay.boxes.map((b) => {
            const top = b.y + (b.h - b.lines.length * lineH(b)) / 2 + lineH(b) * 0.72;
            const moving = dragging && isInside(map.root, dragging.topic, b.id);
            return (
              <g key={b.id} className={`mm-topic d${Math.min(b.depth, 2)}${moving ? ' ghosted' : ''}`} style={{ color: b.color }}>
                <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={b.depth === 0 ? Math.min(b.h / 2, 22) : 8} />
                {b.id === dragging?.target && <rect className="mm-drop" x={b.x - 4} y={b.y - 4} width={b.w + 8} height={b.h + 8} rx={11} />}
                {b.id === selected && !editing && <rect className="mm-sel" x={b.x - 3} y={b.y - 3} width={b.w + 6} height={b.h + 6} rx={b.depth === 0 ? Math.min(b.h / 2 + 3, 25) : 10} />}
                {editing?.id !== b.id && (
                  <text textAnchor="middle" fontSize={b.fontSize} fontWeight={b.bold ? 600 : 400}>
                    {b.lines.map((line, i) => (
                      <tspan key={i} x={b.x + b.w / 2} y={top + i * lineH(b)}>
                        {line || (i === 0 && b.lines.length === 1 ? ' ' : '')}
                      </tspan>
                    ))}
                  </text>
                )}
                {b.hasChildren && b.depth > 0 && (b.hidden > 0 || b.id === selected) && (
                  <g className="mm-fold" data-fold={b.id} transform={`translate(${b.side === 1 ? b.x + b.w + 12 : b.x - 12} ${b.y + b.h / 2})`}>
                    <circle r={9} />
                    <text y={3.5} textAnchor="middle" fontSize={10}>
                      {b.hidden ? (b.hidden > 99 ? '99+' : b.hidden) : '−'}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          {dragging && !dragging.target && sel && (
            <rect className="mm-ghost" x={dragging.wx - sel.w / 2} y={dragging.wy - sel.h / 2} width={sel.w} height={sel.h} rx={8} style={{ color: sel.color }} />
          )}
        </g>
      </svg>

      {editing && editBox && (
        <textarea
          className={`mm-edit d${Math.min(editBox.depth, 2)}`}
          autoFocus
          aria-label="Topic text"
          value={editing.text}
          rows={1}
          style={{
            left: editBox.x * v.zoom + v.x,
            top: editBox.y * v.zoom + v.y,
            minWidth: Math.max(editBox.w, 120) * v.zoom,
            minHeight: editBox.h * v.zoom,
            fontSize: editBox.fontSize * v.zoom,
            fontWeight: editBox.bold ? 600 : 400,
            lineHeight: `${lineH(editBox) * v.zoom}px`,
            padding: `${((editBox.h - editBox.lines.length * lineH(editBox)) / 2) * v.zoom}px ${10 * v.zoom}px`,
            fontFamily: FONT,
          }}
          onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)}
          onChange={(e) => {
            const next = { ...editing, text: e.target.value };
            editRef.current = next;
            setEditing(next);
          }}
          onBlur={() => finishEdit(true)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Escape') {
              // Escape keeps what was typed in a new topic, and drops changes to an old one.
              e.preventDefault();
              finishEdit(editing.isNew);
              host.current?.focus();
            } else if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              finishEdit(true);
              host.current?.focus();
            } else if (e.key === 'Tab') {
              e.preventDefault();
              const id = editing.id;
              const root = finishEdit(true);
              if (find(root, id)) addUnder(id, root);
              else host.current?.focus();
            }
          }}
        />
      )}

      <div className="mm-top">
        <button className="btn icon" aria-label="Back to your mind maps" data-tip="All mind maps" onClick={onClose}>
          <ArrowLeft size={16} strokeWidth={1.5} />
        </button>
        <input className="mm-name" aria-label="Mind map name" value={map.name} onChange={(e) => setMap((m) => ({ ...m, name: e.target.value.slice(0, 120), updatedAt: Date.now() }))} />
        <span className="mm-spacer" />
        <div className="mm-export">
          <button className="btn primary" aria-expanded={menu === 'export'} onClick={() => setMenu(menu === 'export' ? null : 'export')}>
            <Download size={15} strokeWidth={1.75} /> Export
          </button>
          {menu === 'export' && (
            <div className="mm-menu" role="menu">
              <button className="btn" role="menuitem" onClick={() => exportAs('png')}>
                PNG image
              </button>
              <button className="btn" role="menuitem" onClick={() => exportAs('svg')}>
                SVG image
              </button>
              <button className="btn" role="menuitem" onClick={() => exportAs('pdf')}>
                PDF
              </button>
              <hr />
              <button className="btn" role="menuitem" onClick={() => exportAs('md')}>
                Markdown outline (.md)
              </button>
              <button className="btn" role="menuitem" onClick={() => exportAs('txt')}>
                Text outline (.txt)
              </button>
              <button className="btn" role="menuitem" onClick={() => exportAs('copy')}>
                Copy as outline
              </button>
              <hr />
              <button className="btn" role="menuitem" onClick={() => exportAs('file')}>
                Mind map file (opens here again)
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="mm-tools" role="toolbar" aria-label="Topic">
        <button className="btn icon" aria-label="Add a topic under this one" data-tip="Add under (Tab)" disabled={!selected} onClick={() => selected && addUnder(selected)}>
          <CornerDownRight size={17} strokeWidth={1.5} />
        </button>
        <button className="btn icon" aria-label="Add a topic beside this one" data-tip="Add next (Enter)" disabled={!selected} onClick={() => selected && addNext(selected)}>
          <Plus size={17} strokeWidth={1.5} />
        </button>
        <button
          className="btn icon"
          aria-label="Fold or unfold this branch"
          data-tip="Fold (Space)"
          disabled={!sel?.hasChildren}
          onClick={() => selected && commit(toggleCollapsed(map.root, selected))}
        >
          <ChevronsDownUp size={17} strokeWidth={1.5} />
        </button>
        <div className="mm-color">
          <button
            className="btn icon"
            aria-label="Branch colour"
            data-tip="Colour"
            aria-expanded={menu === 'color'}
            disabled={!selected || selected === map.root.id}
            onClick={() => setMenu(menu === 'color' ? null : 'color')}
          >
            <Palette size={17} strokeWidth={1.5} />
          </button>
          {menu === 'color' && selected && (
            <div className="mm-swatches" role="menu">
              {BRANCH_COLORS.map((c) => (
                <button
                  key={c.id}
                  role="menuitemradio"
                  aria-checked={selColor === c.id}
                  aria-label={c.name}
                  className="mm-swatch"
                  style={{ background: c.hex }}
                  onClick={() => {
                    commit(setColor(map.root, selected, c.id));
                    setMenu(null);
                  }}
                />
              ))}
            </div>
          )}
        </div>
        <button className="btn icon danger" aria-label="Delete this topic" data-tip="Delete" disabled={!selected || selected === map.root.id} onClick={() => selected && del(selected)}>
          <Trash2 size={17} strokeWidth={1.5} />
        </button>
        <span className="mm-sep" />
        <button className="btn icon" aria-label="Undo" data-tip="Undo" disabled={!undo.current.length} onClick={doUndo}>
          <Undo2 size={17} strokeWidth={1.5} />
        </button>
        <button className="btn icon" aria-label="Redo" data-tip="Redo" disabled={!redo.current.length} onClick={doRedo}>
          <Redo2 size={17} strokeWidth={1.5} />
        </button>
        <span className="mm-sep" />
        <button className="btn icon" aria-label="Copy as outline" data-tip="Copy outline" onClick={() => exportAs('copy')}>
          <ListTree size={17} strokeWidth={1.5} />
        </button>
      </div>

      <div className="mm-zoom">
        <button className="btn icon" aria-label="Zoom out" onClick={() => zoomAt(1 / 1.2)}>
          <Minus size={15} strokeWidth={1.5} />
        </button>
        <button className="btn mm-zoom-val" aria-label="Fit the map on screen" data-tip="Fit" onClick={() => fit()}>
          {Math.round(v.zoom * 100)}%
        </button>
        <button className="btn icon" aria-label="Zoom in" onClick={() => zoomAt(1.2)}>
          <Plus size={15} strokeWidth={1.5} />
        </button>
        <button className="btn icon" aria-label="Fit the map on screen" data-tip="Fit" onClick={() => fit()}>
          <Maximize size={14} strokeWidth={1.5} />
        </button>
      </div>

      {map.root.children.length === 0 && !editing && (
        <p className="mm-hint">
          Press <kbd>Tab</kbd> to add a topic, <kbd>Enter</kbd> for the next one. Double-click a topic to edit it.
        </p>
      )}
    </div>
  );
}
