import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Circle,
  Command,
  Download,
  Eraser,
  Highlighter,
  ImagePlus,
  Minus,
  Monitor,
  Moon,
  MousePointer2,
  PanelLeft,
  PenLine,
  Plus,
  Redo2,
  Signature,
  Slash,
  Square,
  Sun,
  TextCursorInput,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import type { Tool } from '../model/types';
import { copySelection, cutSelection, download, fitZoom, insertImage, paste, scrollToPage, useTheme } from '../actions';
import { useEditor } from '../store';
import { PageView } from './PageView';
import { Sidebar } from './Sidebar';
import { Inspector } from './Inspector';
import { CommandPalette } from './CommandPalette';
import { SignatureDialog } from './SignatureDialog';
import { Toasts } from './Toasts';
import { DownloadPanel } from './DownloadPanel';
import { isNarrow, isTouch, lockPageZoom, useNarrow } from '../mobile';

export interface ToolDef {
  id: Tool | 'image' | 'signature';
  label: string;
  key: string;
  icon: typeof Type;
}

export const TOOLS: (ToolDef | 'sep')[] = [
  { id: 'select', label: 'Select', key: 'V', icon: MousePointer2 },
  'sep',
  { id: 'edit-text', label: 'Edit text', key: 'E', icon: TextCursorInput },
  { id: 'text', label: 'Add text', key: 'T', icon: Type },
  { id: 'signature', label: 'Signature', key: 'S', icon: Signature },
  { id: 'image', label: 'Image', key: 'I', icon: ImagePlus },
  'sep',
  { id: 'highlight', label: 'Highlight', key: 'H', icon: Highlighter },
  { id: 'ink', label: 'Draw', key: 'P', icon: PenLine },
  { id: 'whiteout', label: 'White-out', key: 'W', icon: Eraser },
  'sep',
  { id: 'rect', label: 'Rectangle', key: 'R', icon: Square },
  { id: 'ellipse', label: 'Ellipse', key: 'O', icon: Circle },
  { id: 'line', label: 'Line', key: 'L', icon: Minus },
  { id: 'arrow', label: 'Arrow', key: 'A', icon: ArrowUpRight },
];

export const TOOL_LIST = TOOLS.filter((t): t is ToolDef => t !== 'sep');

/** Run a toolbar entry: image and signature are actions, the rest switch tools. */
export function runTool(id: ToolDef['id'], openSignature: () => void) {
  if (id === 'image') insertImage();
  else if (id === 'signature') openSignature();
  else useEditor.getState().setTool(id);
}

const TOUCH_HINTS: Partial<Record<Tool, string>> = {
  'edit-text': 'Tap a line of text to edit it.',
  text: 'Tap the page to add text.',
  highlight: 'Drag across text to highlight it.',
  ink: 'Draw with your finger. Tap the arrow tool to stop.',
  whiteout: 'Drag to cover content.',
};

const HINTS: Partial<Record<Tool, string>> = {
  'edit-text': 'Click any line of text to edit it. Press Esc when done.',
  text: 'Click anywhere on a page to add text.',
  highlight: 'Drag across text to highlight it.',
  ink: 'Draw on the page. Press V to stop drawing.',
  whiteout: 'Drag to cover content with a white box.',
};

const STYLE_TOOLS: Tool[] = ['text', 'rect', 'ellipse', 'line', 'arrow', 'ink', 'highlight'];

export function Editor() {
  const tool = useEditor((s) => s.tool);
  const pages = useEditor((s) => s.doc.pages);
  const zoom = useEditor((s) => s.zoom);
  const hasSelection = useEditor((s) => s.selection.length > 0);
  const sources = useEditor((s) => s.sources);
  const server = useEditor((s) => s.server);
  const [sidebar, setSidebar] = useState(() => window.innerWidth > 760);
  const [palette, setPalette] = useState(false);
  const [sig, setSig] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);

  // Fit to width when a document opens.
  useEffect(() => {
    requestAnimationFrame(() => {
      fitZoom('width');
      if (useEditor.getState().zoom > 1.5) useEditor.getState().setZoom(1.5);
    });
  }, [sources]);

  // Shrink to fit when the window becomes narrower than the pages. Only width changes count:
  // the on-screen keyboard changes the height, and must not undo the zoom used while typing.
  useEffect(() => {
    let lastWidth = window.innerWidth;
    const onResize = () => {
      const el = canvasRef.current;
      const s = useEditor.getState();
      if (window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      if (!el || !s.doc.pages.length || s.editingId) return;
      const widest = Math.max(...s.doc.pages.map((p) => (p.rotation % 180 ? p.height : p.width)));
      if (widest * s.zoom > el.clientWidth - 32) fitZoom('width');
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Track the page in view.
  useEffect(() => {
    const root = canvasRef.current;
    if (!root) return;
    const ratios = new Map<string, number>();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => ratios.set(en.target.id.slice(5), en.intersectionRatio));
        let best = '';
        let max = 0;
        ratios.forEach((r, id) => {
          if (r > max) {
            max = r;
            best = id;
          }
        });
        if (best) useEditor.getState().setActivePage(best);
      },
      { root, threshold: [0, 0.25, 0.5, 0.75, 1] },
    );
    root.querySelectorAll('.page').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pages]);

  // Ctrl/Cmd + wheel (and trackpad pinch) zooms around the pointer.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const s = useEditor.getState();
      const z0 = s.zoom;
      s.setZoom(z0 * Math.exp(-e.deltaY * 0.01));
      const z1 = useEditor.getState().zoom;
      const r = el.getBoundingClientRect();
      const px = e.clientX - r.left + el.scrollLeft;
      const py = e.clientY - r.top + el.scrollTop;
      requestAnimationFrame(() => {
        el.scrollLeft = px * (z1 / z0) - (e.clientX - r.left);
        el.scrollTop = py * (z1 / z0) - (e.clientY - r.top);
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Landing pages open the editor in their own tool, e.g. /sign-pdf opens the signature dialog.
  useEffect(() => {
    const st = useEditor.getState();
    const start = st.startTool;
    if (!start) return;
    useEditor.setState({ startTool: null });
    if (start === 'signature') setSig(true);
    else if (start === 'image') st.toast('Choose Image in the toolbar to add a picture.', 'info');
    else st.setTool(start);
  }, []);

  // Two-finger pinch zooms the pages around the fingers (pages handle one-finger touch themselves).
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    let pinch: { d0: number; z0: number; mx: number; my: number; sx: number; sy: number } | null = null;
    const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      // A second finger means a pinch: stop whatever the first finger started.
      window.dispatchEvent(new PointerEvent('pointercancel'));
      const r = el.getBoundingClientRect();
      const mx = (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left;
      const my = (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top;
      pinch = { d0: dist(e.touches), z0: useEditor.getState().zoom, mx, my, sx: el.scrollLeft, sy: el.scrollTop };
    };
    const onMove = (e: TouchEvent) => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      const s = useEditor.getState();
      s.setZoom(pinch.z0 * (dist(e.touches) / pinch.d0));
      const k = useEditor.getState().zoom / pinch.z0;
      const p = pinch;
      requestAnimationFrame(() => {
        el.scrollLeft = (p.sx + p.mx) * k - p.mx;
        el.scrollTop = (p.sy + p.my) * k - p.my;
      });
    };
    const onEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinch = null;
    };
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', onEnd);
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  // Phones show the page shrunk to the screen width, so PDF text is a few pixels tall. While
  // editing, zoom in until the text reads at ~16px and keep the line in view above the keyboard;
  // when editing ends, go back to the previous zoom unless the user pinched in the meantime.
  useEffect(() => {
    let restore: { zoom: number; auto: number } | null = null;
    const reveal = (id: string, centre = false) => {
      const el = canvasRef.current;
      const box = document.querySelector<HTMLElement>(`[data-id="${id}"]`);
      if (!el || !box) return;
      const c = el.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      const left = b.left - c.left + el.scrollLeft;
      const top = b.top - c.top + el.scrollTop;
      // Text starts 16px from the left edge; the line sits in the upper third of what's visible.
      if (centre) {
        el.scrollTo({ left: Math.max(0, left + b.width / 2 - el.clientWidth / 2), top: Math.max(0, top - el.clientHeight / 2) });
        return;
      }
      el.scrollTo({ left: Math.max(0, left - 16), top: Math.max(0, top - el.clientHeight / 3), behavior: 'smooth' });
    };
    return useEditor.subscribe((st, prev) => {
      if (st.editingId === prev.editingId || !isNarrow()) return;
      if (st.editingId) {
        const o = st.doc.objects.find((x) => x.id === st.editingId);
        const size = o && o.type === 'text' ? o.size : 12;
        const want = Math.min(3, 16 / size);
        if (st.zoom < want) {
          restore = restore ?? { zoom: st.zoom, auto: want };
          st.setZoom(want);
          restore.auto = useEditor.getState().zoom;
        }
        const id = st.editingId;
        // Wait for the zoomed pages to lay out and for the keyboard to finish opening.
        requestAnimationFrame(() => reveal(id));
        setTimeout(() => useEditor.getState().editingId === id && reveal(id), 450);
      } else if (restore) {
        const r = restore;
        restore = null;
        // Editing another line straight after keeps the zoom.
        setTimeout(() => {
          const now = useEditor.getState();
          if (now.editingId || now.zoom !== r.auto) {
            if (now.editingId) restore = r;
            return;
          }
          now.setZoom(r.zoom);
          const id = prev.editingId;
          // Scroll only the canvas: scrollIntoView would also scroll the page behind the fixed editor on iOS.
          if (id) requestAnimationFrame(() => reveal(id, true));
        }, 0);
      }
    });
  }, []);

  useKeyboard({ openPalette: () => setPalette(true), openSignature: () => setSig(true) });

  const narrow = useNarrow();
  const touch = isTouch();
  const sheetOpen = useEditor((s) => s.sheetOpen);
  const editingId = useEditor((s) => s.editingId);
  const showInspector = hasSelection || STYLE_TOOLS.includes(tool);

  useEffect(() => {
    lockPageZoom(true);
    return () => lockPageZoom(false);
  }, []);

  return (
    <div className="editor">
      <TopBar sidebar={sidebar} toggleSidebar={() => setSidebar((v) => !v)} openPalette={() => setPalette(true)} />
      <div
        className={`workspace${narrow && showInspector ? ` has-sheet${sheetOpen ? ' has-sheet-open' : ''}` : ''}${narrow && editingId ? ' typing' : ''}`}
      >
        <Sidebar collapsed={!sidebar} onPick={() => window.innerWidth <= 760 && setSidebar(false)} />
        <div className="canvas-area">
          <div className="toolbar-wrap">
            <Toolbar tool={tool} openSignature={() => setSig(true)} openPalette={() => setPalette(true)} />
          </div>
          {(touch ? TOUCH_HINTS : HINTS)[tool] && !editingId && (
            <div className="edit-hint">
              <span>
                {(touch ? TOUCH_HINTS : HINTS)[tool]}
                {tool === 'edit-text' &&
                  !touch &&
                  (server ? ' The original text is replaced on download.' : ' Offline: edits cover the original text.')}
              </span>
            </div>
          )}
          <div className="canvas" ref={canvasRef} tabIndex={-1}>
            <div className="pages">
              {pages.map((p, i) => (
                <PageView key={p.id} page={p} index={i} />
              ))}
            </div>
            <span className="sr-only">Zoom {Math.round(zoom * 100)}%</span>
          </div>
        </div>
        {showInspector && <Inspector />}
      </div>
      {palette && <CommandPalette onClose={() => setPalette(false)} openSignature={() => setSig(true)} />}
      {sig && <SignatureDialog onClose={() => setSig(false)} />}
      <DownloadPanel />
      <Toasts />
    </div>
  );
}

function Toolbar({ tool, openSignature, openPalette }: { tool: Tool; openSignature: () => void; openPalette: () => void }) {
  const editing = useEditor((s) => s.editingId);
  const sheetOpen = useEditor((s) => s.sheetOpen);
  const narrow = useNarrow();

  // While typing on a phone the keyboard takes half the screen: show only what's needed.
  if (narrow && editing) {
    return (
      <div className="toolbar typing" role="toolbar" aria-label="Text editing">
        <button className="btn" onPointerDown={(e) => e.preventDefault()} onClick={() => useEditor.setState({ sheetOpen: !sheetOpen })}>
          <Type size={15} strokeWidth={1.5} /> {sheetOpen ? 'Hide style' : 'Style'}
        </button>
        <span className="spacer" />
        <button className="btn primary" onPointerDown={(e) => e.preventDefault()} onClick={() => useEditor.getState().setEditing(null)}>
          <Check size={15} strokeWidth={2} /> Done
        </button>
      </div>
    );
  }

  return (
    <div className="toolbar" role="toolbar" aria-label="Tools">
      {TOOLS.map((t, i) =>
        t === 'sep' ? (
          <span key={i} className="sep" />
        ) : (
          <button
            key={t.id}
            className="btn icon"
            aria-label={t.label}
            data-tip={`${t.label}  ${t.key}`}
            aria-pressed={tool === t.id}
            onClick={() => runTool(t.id, openSignature)}
          >
            <t.icon size={16} strokeWidth={1.5} />
          </button>
        ),
      )}
      <span className="sep" />
      <button className="btn icon" aria-label="Commands" data-tip="Commands  /" onClick={openPalette}>
        <Slash size={15} strokeWidth={1.5} />
      </button>
    </div>
  );
}

function TopBar({ sidebar, toggleSidebar, openPalette }: { sidebar: boolean; toggleSidebar: () => void; openPalette: () => void }) {
  const fileName = useEditor((s) => s.fileName);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const zoom = useEditor((s) => s.zoom);
  const busy = useEditor((s) => s.busy);
  const count = useEditor((s) => s.doc.pages.length);
  const [theme, setTheme] = useTheme();
  const [zoomMenu, setZoomMenu] = useState(false);
  const s = useEditor.getState();
  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;
  const nextTheme = theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system';

  return (
    <header className="topbar">
      <button className="btn icon" aria-label="Close document" data-tip="Close" onClick={() => s.close()}>
        <X size={16} strokeWidth={1.5} />
      </button>
      <button className="btn icon" aria-label="Toggle pages" aria-pressed={sidebar} data-tip="Pages" onClick={toggleSidebar}>
        <PanelLeft size={16} strokeWidth={1.5} />
      </button>
      <input
        className="title-input"
        value={fileName}
        aria-label="File name"
        size={Math.max(8, Math.min(40, fileName.length + 1))}
        onChange={(e) => s.setFileName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
      <span className="saved hide-sm">
        {busy ? (
          <span className="busy">
            <span className="spin" />
            {busy}
          </span>
        ) : (
          <>
            <Check size={13} strokeWidth={1.75} /> Saved on this device · {count} {count === 1 ? 'page' : 'pages'}
          </>
        )}
      </span>
      <span className="spacer" />
      <button className="btn icon" aria-label="Undo" data-tip="Undo  ⌘Z" disabled={!canUndo} onClick={() => s.undo()}>
        <Undo2 size={16} strokeWidth={1.5} />
      </button>
      <button className="btn icon" aria-label="Redo" data-tip="Redo  ⇧⌘Z" disabled={!canRedo} onClick={() => s.redo()}>
        <Redo2 size={16} strokeWidth={1.5} />
      </button>
      <span className="sep hide-sm" />
      <div className="zoom hide-sm" style={{ position: 'relative' }}>
        <button className="btn icon" aria-label="Zoom out" onClick={() => s.setZoom(zoom / 1.2)}>
          <Minus size={15} strokeWidth={1.5} />
        </button>
        <button className="btn val mono" aria-label="Zoom options" onClick={() => setZoomMenu((v) => !v)}>
          {Math.round(zoom * 100)}%
        </button>
        <button className="btn icon" aria-label="Zoom in" onClick={() => s.setZoom(zoom * 1.2)}>
          <Plus size={15} strokeWidth={1.5} />
        </button>
        {zoomMenu && (
          <>
            <div style={{ position: 'fixed', inset: 0, zIndex: 59 }} onClick={() => setZoomMenu(false)} />
            <div className="menu" style={{ top: 34, right: 0 }} onClick={() => setZoomMenu(false)}>
              <button className="btn" onClick={() => fitZoom('width')}>
                Fit width <span className="kbd">⌘0</span>
              </button>
              <button className="btn" onClick={() => fitZoom('page')}>
                Fit page
              </button>
              <div className="sep" />
              {[0.5, 0.75, 1, 1.25, 1.5, 2].map((z) => (
                <button key={z} className="btn" onClick={() => s.setZoom(z)}>
                  {z * 100}%
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      <span className="sep hide-sm" />
      <button className="btn icon hide-sm" aria-label={`Theme: ${theme}`} data-tip={`Theme: ${theme}`} onClick={() => setTheme(nextTheme)}>
        <ThemeIcon size={16} strokeWidth={1.5} />
      </button>
      <button className="btn icon" aria-label="Command palette" data-tip="Search  ⌘K" onClick={openPalette}>
        <Command size={15} strokeWidth={1.5} />
      </button>
      <button className="btn primary" onClick={() => download()} disabled={!!busy}>
        <Download size={15} strokeWidth={1.75} />
        <span className="hide-sm">Download</span>
      </button>
    </header>
  );
}

const TOOL_KEYS: Record<string, ToolDef['id']> = Object.fromEntries(TOOL_LIST.map((t) => [t.key.toLowerCase(), t.id]));

function isTyping(el: EventTarget | null) {
  const e = el as HTMLElement | null;
  return !!e && (e.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.tagName));
}

function useKeyboard({ openPalette, openSignature }: { openPalette: () => void; openSignature: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useEditor.getState();
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();

      if (mod && k === 'k') {
        e.preventDefault();
        openPalette();
        return;
      }
      if (mod && k === 's') {
        e.preventDefault();
        download();
        return;
      }
      if (isTyping(e.target) || document.querySelector('.overlay-bg')) return;

      if (mod && k === 'z') {
        e.preventDefault();
        if (e.shiftKey) s.redo();
        else s.undo();
        return;
      }
      if (mod && k === 'y') {
        e.preventDefault();
        s.redo();
        return;
      }
      if (mod && k === 'd') {
        e.preventDefault();
        s.duplicateSelection();
        return;
      }
      if (mod && k === 'c') {
        if (s.selection.length) copySelection();
        return;
      }
      if (mod && k === 'x') {
        if (s.selection.length) cutSelection();
        return;
      }
      if (mod && k === 'v') {
        if (paste()) e.preventDefault();
        return;
      }
      if (mod && k === 'a') {
        e.preventDefault();
        s.setTool('select');
        s.select(s.doc.objects.filter((o) => o.pageId === s.activePage).map((o) => o.id));
        return;
      }
      if (mod && (k === '=' || k === '+')) {
        e.preventDefault();
        s.setZoom(s.zoom * 1.2);
        return;
      }
      if (mod && k === '-') {
        e.preventDefault();
        s.setZoom(s.zoom / 1.2);
        return;
      }
      if (mod && k === '0') {
        e.preventDefault();
        fitZoom('width');
        return;
      }
      if (mod || e.altKey) return;

      if (k === 'escape') {
        if (s.selection.length) s.select([]);
        else if (s.tool !== 'select') s.setTool('select');
        return;
      }
      if (k === 'delete' || k === 'backspace') {
        if (s.selection.length) {
          e.preventDefault();
          s.deleteSelection();
        }
        return;
      }
      if (k === 'enter' && s.selection.length === 1) {
        const o = s.doc.objects.find((x) => x.id === s.selection[0]);
        if (o?.type === 'text') {
          e.preventDefault();
          s.checkpoint();
          s.setEditing(o.id);
        }
        return;
      }
      if (k.startsWith('arrow') && s.selection.length) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const page = s.doc.pages.find((p) => p.id === s.doc.objects.find((o) => o.id === s.selection[0])?.pageId);
        let dx = k === 'arrowleft' ? -step : k === 'arrowright' ? step : 0;
        let dy = k === 'arrowup' ? -step : k === 'arrowdown' ? step : 0;
        // Arrows move in screen directions, whatever the page rotation.
        if (page?.rotation === 90) [dx, dy] = [dy, -dx];
        else if (page?.rotation === 180) [dx, dy] = [-dx, -dy];
        else if (page?.rotation === 270) [dx, dy] = [-dy, dx];
        s.nudge(dx, dy);
        return;
      }
      if (k === 'pagedown' || k === 'pageup') {
        const i = s.doc.pages.findIndex((p) => p.id === s.activePage);
        const next = s.doc.pages[i + (k === 'pagedown' ? 1 : -1)];
        if (next) {
          e.preventDefault();
          scrollToPage(next.id);
        }
        return;
      }
      if (k === '/') {
        e.preventDefault();
        openPalette();
        return;
      }
      const t = TOOL_KEYS[k];
      if (t) {
        e.preventDefault();
        runTool(t, openSignature);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openPalette, openSignature]);
}
