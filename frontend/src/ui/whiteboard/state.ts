// State of the open board: its elements, selection, tool, styles, view and undo
// history. One board is open at a time.

import { create } from 'zustand';
import { settle } from '../../whiteboard/geometry';
import { FILLS, INK, MARKERS, STICKY_FILLS } from '../../whiteboard/types';
import type { Board, El, View } from '../../whiteboard/types';

export type Tool = 'select' | 'hand' | 'pen' | 'marker' | 'rect' | 'ellipse' | 'line' | 'arrow' | 'text' | 'sticky' | 'eraser';

export interface Style {
  color: string;
  fill: string;
  /** Index into the S / M / L sizes. */
  size: number;
  fontSize: number;
  sticky: string;
  marker: string;
  dash: boolean;
}

const STYLE_KEY = 'editor.whiteboard.style';
const DEFAULT_STYLE: Style = { color: INK, fill: FILLS[0], size: 1, fontSize: 24, sticky: STICKY_FILLS[0], marker: MARKERS[0], dash: false };

function loadStyle(): Style {
  try {
    return { ...DEFAULT_STYLE, ...JSON.parse(localStorage.getItem(STYLE_KEY) ?? '{}') };
  } catch {
    return DEFAULT_STYLE;
  }
}

const HISTORY = 200;

export interface BoardState {
  id: string;
  name: string;
  createdAt: number;
  elements: El[];
  files: Record<string, string>;
  view: View;
  selected: string[];
  tool: Tool;
  style: Style;
  past: El[][];
  future: El[][];
  /** Element whose text is being typed. */
  editing: string | null;
  /** Bumped on every change worth saving. */
  rev: number;

  open: (b: Board) => void;
  /** Show elements without adding an undo step (during a drag). */
  setLive: (els: El[]) => void;
  /** Finish a change: `before` becomes the undo step. */
  commit: (before: El[], after?: El[]) => void;
  /** Change the elements as one undo step. */
  apply: (fn: (els: El[]) => El[]) => void;
  undo: () => void;
  redo: () => void;
  select: (ids: string[]) => void;
  setTool: (t: Tool) => void;
  setStyle: (s: Partial<Style>) => void;
  setView: (v: View) => void;
  setName: (n: string) => void;
  addFile: (key: string, src: string) => void;
  setEditing: (id: string | null) => void;
}

export const useBoard = create<BoardState>((set, get) => ({
  id: '',
  name: '',
  createdAt: 0,
  elements: [],
  files: {},
  view: { x: 0, y: 0, zoom: 1 },
  selected: [],
  tool: 'select',
  style: loadStyle(),
  past: [],
  future: [],
  editing: null,
  rev: 0,

  open: (b) =>
    set({
      id: b.id,
      name: b.name,
      createdAt: b.createdAt,
      elements: b.elements,
      files: b.files,
      view: b.view,
      selected: [],
      tool: 'select',
      past: [],
      future: [],
      editing: null,
      rev: 0,
    }),

  setLive: (els) => set({ elements: settle(els) }),

  commit: (before, after) => {
    const next = settle(after ?? get().elements);
    if (before === next) return set({ elements: next });
    const ids = new Set(next.map((e) => e.id));
    set((s) => ({
      elements: next,
      past: [...s.past.slice(-HISTORY + 1), before],
      future: [],
      selected: s.selected.filter((id) => ids.has(id)),
      rev: s.rev + 1,
    }));
  },

  apply: (fn) => {
    const before = get().elements;
    const after = fn(before);
    if (after !== before) get().commit(before, after);
  },

  undo: () => {
    const { past, elements, future } = get();
    if (!past.length) return;
    const prev = past[past.length - 1];
    const ids = new Set(prev.map((e) => e.id));
    set((s) => ({
      elements: prev,
      past: past.slice(0, -1),
      future: [elements, ...future],
      selected: s.selected.filter((id) => ids.has(id)),
      editing: null,
      rev: s.rev + 1,
    }));
  },

  redo: () => {
    const { past, elements, future } = get();
    if (!future.length) return;
    const next = future[0];
    const ids = new Set(next.map((e) => e.id));
    set((s) => ({
      elements: next,
      past: [...past, elements],
      future: future.slice(1),
      selected: s.selected.filter((id) => ids.has(id)),
      editing: null,
      rev: s.rev + 1,
    }));
  },

  select: (ids) => set({ selected: ids }),
  setTool: (tool) => set({ tool, selected: tool === 'select' ? get().selected : [] }),
  setStyle: (s) => {
    const style = { ...get().style, ...s };
    try {
      localStorage.setItem(STYLE_KEY, JSON.stringify(style));
    } catch {
      /* private mode: styles just aren't remembered */
    }
    set({ style });
  },
  setView: (view) => set({ view }),
  setName: (name) => set((s) => ({ name, rev: s.rev + 1 })),
  addFile: (key, src) => set((s) => ({ files: { ...s.files, [key]: src } })),
  setEditing: (editing) => set({ editing }),
}));
