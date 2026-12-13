import { create } from 'zustand';
import { track } from './analytics';
import { del, get, set } from 'idb-keyval';
import { moveBy, uid } from './model/geometry';
import type { Align, DocState, EditObj, FontFamily, PageRef, Source, Tool } from './model/types';
import { checkServer } from './pdf/server';
import type { ServerLimits } from './pdf/server';
import type { StartTool } from './seo/pages';

export interface TextStyle {
  font: FontFamily;
  size: number;
  color: string;
  bold: boolean;
  italic: boolean;
  align: Align;
  /** Google Fonts family for new text, if one was picked. */
  family?: string;
  weight?: number;
}

export interface Style {
  text: TextStyle;
  stroke: string;
  strokeWidth: number;
  fill: string | null;
  highlight: string;
  ink: string;
  inkWidth: number;
}

export interface ProgressStep {
  id: string;
  label: string;
  state: 'todo' | 'active' | 'done';
}

export interface DownloadState {
  phase: 'preparing' | 'ready';
  steps: ProgressStep[];
  name: string;
  pages: number;
  bytes?: Uint8Array;
  notes: string[];
}

export interface Toast {
  id: string;
  text: string;
  kind: 'info' | 'error' | 'ok';
}

export interface Session {
  fileName: string;
  sources: Source[];
  doc: DocState;
  savedAt: number;
}

interface EditorState {
  fileName: string;
  sources: Source[];
  doc: DocState;
  past: DocState[];
  future: DocState[];
  selection: string[];
  editingId: string | null;
  tool: Tool;
  zoom: number;
  activePage: string | null;
  style: Style;
  /** Image waiting to be placed with the image or signature tool. */
  pending: { src: string; w: number; h: number; signature: boolean } | null;
  toasts: Toast[];
  busy: string | null;
  saved: Session | null;
  /** Limits of the text-replacement server, or null when it is not reachable. */
  server: ServerLimits | null;
  /** Tool to start in when a landing page opens a document (sign-pdf opens the signature dialog). */
  startTool: StartTool | null;
  /** The download panel: preparing (real steps) then ready (the file, offered again). */
  dl: DownloadState | null;
  /** On phones the inspector is a bottom sheet; this says whether it is expanded. */
  sheetOpen: boolean;

  open: (files: File[]) => Promise<void>;
  newBlank: () => void;
  insertPdf: (file: File, afterPageId: string | null) => Promise<void>;
  close: () => void;
  restore: () => void;

  commit: (fn: (d: DocState) => DocState) => void;
  live: (fn: (d: DocState) => DocState) => void;
  checkpoint: () => void;
  endGesture: () => void;
  undo: () => void;
  redo: () => void;

  addObject: (o: EditObj, opts?: { edit?: boolean }) => void;
  patchObjects: (ids: string[], fn: (o: EditObj) => EditObj, history?: boolean) => void;
  deleteSelection: () => void;
  duplicateSelection: () => void;
  nudge: (dx: number, dy: number) => void;
  bringTo: (where: 'front' | 'back') => void;

  rotatePage: (id: string, dir: 1 | -1) => void;
  deletePage: (id: string) => void;
  duplicatePage: (id: string) => void;
  insertBlank: (afterId: string | null) => void;
  movePage: (from: number, to: number) => void;

  select: (ids: string[]) => void;
  setEditing: (id: string | null) => void;
  setTool: (t: Tool) => void;
  setZoom: (z: number) => void;
  setActivePage: (id: string | null) => void;
  setStyle: (fn: (s: Style) => Style) => void;
  setPending: (p: EditorState['pending']) => void;
  setFileName: (n: string) => void;
  setBusy: (b: string | null) => void;
  toast: (text: string, kind?: Toast['kind']) => void;
  dismiss: (id: string) => void;
}

const EMPTY: DocState = { pages: [], objects: [] };
const HISTORY_LIMIT = 200;
const SESSION_KEY = 'editor.session';

export const DEFAULT_STYLE: Style = {
  text: { font: 'helvetica', size: 14, color: '#111111', bold: false, italic: false, align: 'left' },
  stroke: '#E03E3E',
  strokeWidth: 2,
  fill: null,
  highlight: '#FFE066',
  ink: '#2383E2',
  inkWidth: 2.5,
};

function isPdf(bytes: Uint8Array) {
  // %PDF may be preceded by up to 1 KB of junk in real-world files.
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 1024));
  return head.includes('%PDF-');
}

/** pdf.js is large, so it is loaded the first time a PDF is opened. */
const pdfjs = () => import('./pdf/pdfjs');
const closeDocs = (ids: string[]) => {
  if (ids.length) void pdfjs().then(({ closeDoc }) => ids.forEach(closeDoc));
};

async function readSource(file: File): Promise<{ source: Source; pages: PageRef[] }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isPdf(bytes)) throw new Error(`${file.name} is not a PDF.`);
  const source: Source = { id: uid(), name: file.name, bytes };
  const { getDoc, pageInfos } = await pdfjs();
  const doc = await getDoc(source.id, bytes);
  const infos = await pageInfos(doc);
  const pages = infos.map((p, index) => ({
    id: uid(),
    src: { sourceId: source.id, index },
    width: p.width,
    height: p.height,
    rotation: p.rotation,
  }));
  return { source, pages };
}

const baseName = (n: string) => n.replace(/\.pdf$/i, '');

let gestureBase: DocState | null = null;

const FRESH = {
  past: [] as DocState[],
  future: [] as DocState[],
  selection: [] as string[],
  editingId: null,
  tool: 'select' as Tool,
  pending: null,
};

export const useEditor = create<EditorState>((setState, getState) => {
  const push = (prev: DocState) => {
    const past = [...getState().past, prev];
    if (past.length > HISTORY_LIMIT) past.shift();
    return past;
  };

  return {
    fileName: '',
    sources: [],
    doc: EMPTY,
    ...FRESH,
    zoom: 1,
    activePage: null,
    style: DEFAULT_STYLE,
    toasts: [],
    busy: null,
    saved: null,
    server: null,
    startTool: null,
    dl: null,
    sheetOpen: false,

    async open(files) {
      const pdfs = files.filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
      if (!pdfs.length) {
        getState().toast('Choose a PDF file to edit.', 'error');
        return;
      }
      getState().setBusy('Opening…');
      try {
        const results = [];
        for (const f of pdfs) results.push(await readSource(f));
        closeDocs(getState().sources.map((s) => s.id));
        setState({
          ...FRESH,
          fileName: baseName(pdfs[0].name),
          sources: results.map((r) => r.source),
          doc: { pages: results.flatMap((r) => r.pages), objects: [] },
          activePage: results[0]?.pages[0]?.id ?? null,
        });
        if (pdfs.length > 1) getState().toast(`${pdfs.length} files combined into one document.`, 'info');
      } catch (e) {
        getState().toast((e as Error).message, 'error');
      } finally {
        getState().setBusy(null);
      }
    },

    newBlank() {
      const page: PageRef = { id: uid(), src: null, width: 595.28, height: 841.89, rotation: 0 };
      setState({ ...FRESH, fileName: 'Untitled', sources: [], doc: { pages: [page], objects: [] }, activePage: page.id });
    },

    async insertPdf(file, afterPageId) {
      getState().setBusy('Inserting pages…');
      try {
        const { source, pages } = await readSource(file);
        setState({ sources: [...getState().sources, source] });
        getState().commit((d) => {
          const at = afterPageId ? d.pages.findIndex((p) => p.id === afterPageId) + 1 : d.pages.length;
          const next = [...d.pages];
          next.splice(at, 0, ...pages);
          return { ...d, pages: next };
        });
        getState().toast(`Inserted ${pages.length} page${pages.length > 1 ? 's' : ''} from ${file.name}.`, 'ok');
      } catch (e) {
        getState().toast((e as Error).message, 'error');
      } finally {
        getState().setBusy(null);
      }
    },

    close() {
      closeDocs(getState().sources.map((s) => s.id));
      setState({ ...FRESH, fileName: '', sources: [], doc: EMPTY, activePage: null, saved: null });
      clearTimeout(saveTimer);
      del(SESSION_KEY).catch(() => {});
    },

    restore() {
      const s = getState().saved;
      if (!s) return;
      setState({ ...FRESH, fileName: s.fileName, sources: s.sources, doc: s.doc, activePage: s.doc.pages[0]?.id ?? null });
    },

    commit(fn) {
      const prev = getState().doc;
      const next = fn(prev);
      if (next === prev) return;
      setState({ doc: next, past: push(prev), future: [] });
    },
    live(fn) {
      setState({ doc: fn(getState().doc) });
    },
    checkpoint() {
      gestureBase = getState().doc;
    },
    endGesture() {
      const base = gestureBase;
      gestureBase = null;
      if (base && !sameDoc(base, getState().doc)) setState({ past: push(base), future: [] });
    },
    undo() {
      gestureBase = null;
      const { past, doc, future, selection } = getState();
      if (!past.length) return;
      const prev = past[past.length - 1];
      setState({ doc: prev, past: past.slice(0, -1), future: [doc, ...future], editingId: null, selection: keepExisting(selection, prev) });
    },
    redo() {
      gestureBase = null;
      const { past, doc, future, selection } = getState();
      if (!future.length) return;
      const next = future[0];
      setState({ doc: next, past: [...past, doc], future: future.slice(1), editingId: null, selection: keepExisting(selection, next) });
    },

    addObject(o, opts) {
      getState().commit((d) => ({ ...d, objects: [...d.objects, o] }));
      setState({ selection: [o.id], editingId: opts?.edit ? o.id : null, activePage: o.pageId });
    },
    patchObjects(ids, fn, history = true) {
      const apply = (d: DocState) => ({ ...d, objects: d.objects.map((o) => (ids.includes(o.id) ? fn(o) : o)) });
      if (history) getState().commit(apply);
      else getState().live(apply);
    },
    deleteSelection() {
      const sel = getState().selection;
      if (!sel.length) return;
      getState().commit((d) => ({ ...d, objects: d.objects.filter((o) => !sel.includes(o.id)) }));
      setState({ selection: [], editingId: null });
    },
    duplicateSelection() {
      const sel = getState().selection;
      if (!sel.length) return;
      const copies = getState()
        .doc.objects.filter((o) => sel.includes(o.id))
        .map((o) => ({ ...moveBy(o, 12, 12), id: uid() }));
      getState().commit((d) => ({ ...d, objects: [...d.objects, ...copies] }));
      setState({ selection: copies.map((c) => c.id), editingId: null });
    },
    nudge(dx, dy) {
      const sel = getState().selection;
      if (sel.length) getState().patchObjects(sel, (o) => moveBy(o, dx, dy));
    },
    bringTo(where) {
      const sel = getState().selection;
      getState().commit((d) => {
        const picked = d.objects.filter((o) => sel.includes(o.id));
        const rest = d.objects.filter((o) => !sel.includes(o.id));
        return { ...d, objects: where === 'front' ? [...rest, ...picked] : [...picked, ...rest] };
      });
    },

    rotatePage(id, dir) {
      getState().commit((d) => ({
        ...d,
        pages: d.pages.map((p) => (p.id === id ? { ...p, rotation: (((p.rotation + dir * 90) % 360) + 360) % 360 } : p)),
      }));
    },
    deletePage(id) {
      const { doc } = getState();
      if (doc.pages.length <= 1) {
        getState().toast('A document needs at least one page.', 'error');
        return;
      }
      const idx = doc.pages.findIndex((p) => p.id === id);
      getState().commit((d) => ({ pages: d.pages.filter((p) => p.id !== id), objects: d.objects.filter((o) => o.pageId !== id) }));
      const pages = getState().doc.pages;
      setState({ activePage: pages[Math.min(idx, pages.length - 1)]?.id ?? null, selection: [] });
    },
    duplicatePage(id) {
      getState().commit((d) => {
        const idx = d.pages.findIndex((p) => p.id === id);
        if (idx < 0) return d;
        const copy = { ...d.pages[idx], id: uid() };
        const pages = [...d.pages];
        pages.splice(idx + 1, 0, copy);
        const objs = d.objects.filter((o) => o.pageId === id).map((o) => ({ ...o, id: uid(), pageId: copy.id }));
        return { pages, objects: [...d.objects, ...objs] };
      });
    },
    insertBlank(afterId) {
      const id = uid();
      getState().commit((d) => {
        const idx = afterId ? d.pages.findIndex((p) => p.id === afterId) : d.pages.length - 1;
        const ref = d.pages[idx] ?? d.pages[d.pages.length - 1];
        const rotated = ref ? ref.rotation % 180 !== 0 : false;
        const page: PageRef = {
          id,
          src: null,
          width: ref ? (rotated ? ref.height : ref.width) : 595.28,
          height: ref ? (rotated ? ref.width : ref.height) : 841.89,
          rotation: 0,
        };
        const pages = [...d.pages];
        pages.splice(idx + 1, 0, page);
        return { ...d, pages };
      });
      setState({ activePage: id });
    },
    movePage(from, to) {
      if (from === to) return;
      getState().commit((d) => {
        const pages = [...d.pages];
        const [m] = pages.splice(from, 1);
        pages.splice(to, 0, m);
        return { ...d, pages };
      });
    },

    select(ids) {
      const editing = getState().editingId;
      setState({ selection: ids, editingId: editing && ids.includes(editing) ? editing : null });
    },
    setEditing(id) {
      setState({ editingId: id });
    },
    setTool(t) {
      setState({ tool: t, selection: t === 'select' ? getState().selection : [], editingId: null });
    },
    setZoom(z) {
      setState({ zoom: Math.min(4, Math.max(0.25, Math.round(z * 100) / 100)) });
    },
    setActivePage(id) {
      if (id !== getState().activePage) setState({ activePage: id });
    },
    setStyle(fn) {
      setState({ style: fn(getState().style) });
    },
    setPending(p) {
      setState({ pending: p });
    },
    setFileName(n) {
      setState({ fileName: n });
    },
    setBusy(b) {
      setState({ busy: b });
    },
    toast(text, kind = 'info') {
      if (kind === 'error') track('error');
      const id = uid();
      setState({ toasts: [...getState().toasts.slice(-2), { id, text, kind }] });
      setTimeout(() => getState().dismiss(id), kind === 'error' ? 6000 : 3500);
    },
    dismiss(id) {
      setState({ toasts: getState().toasts.filter((t) => t.id !== id) });
    },
  };
});

function sameDoc(a: DocState, b: DocState) {
  if (a === b) return true;
  if (a.pages !== b.pages && (a.pages.length !== b.pages.length || a.pages.some((p, i) => p !== b.pages[i]))) return false;
  return a.objects.length === b.objects.length && a.objects.every((o, i) => o === b.objects[i]);
}

function keepExisting(sel: string[], d: DocState) {
  return sel.filter((id) => d.objects.some((o) => o.id === id));
}

/*
 * Text editing is one undo step. Callers checkpoint before they start editing;
 * when editing ends, an empty text box is dropped and the step is recorded.
 */
useEditor.subscribe((s, prev) => {
  if (!prev.editingId || prev.editingId === s.editingId) return;
  const o = s.doc.objects.find((x) => x.id === prev.editingId);
  if (o && o.type === 'text' && !o.text.trim()) {
    s.live((d) => ({ ...d, objects: d.objects.filter((x) => x.id !== o.id) }));
    useEditor.setState({ selection: useEditor.getState().selection.filter((id) => id !== o.id) });
  }
  s.endGesture();
});

/* ---------- text-replacement server ---------- */

export async function loadServer() {
  useEditor.setState({ server: await checkServer() });
}

/* ---------- session persistence (IndexedDB, this device only) ---------- */

export async function loadSession() {
  try {
    const s = await get<Session>(SESSION_KEY);
    if (s && s.doc?.pages?.length) useEditor.setState({ saved: s });
  } catch {
    // Storage unavailable (private mode); nothing to restore.
  }
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;
useEditor.subscribe((s, prev) => {
  if (s.doc === prev.doc && s.fileName === prev.fileName && s.sources === prev.sources) return;
  if (!s.doc.pages.length) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const session: Session = { fileName: s.fileName, sources: s.sources, doc: s.doc, savedAt: Date.now() };
    set(SESSION_KEY, session).catch(() => {});
  }, 800);
});
