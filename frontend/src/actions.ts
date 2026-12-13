import { useEffect, useState } from 'react';
import { displaySize, moveBy, uid } from './model/geometry';
import type { EditObj, ImageObj } from './model/types';
import { ServerError, checkServer, prepareOnServer, replaceOnServer, serverTexts, toServerEdits } from './pdf/server';
import { track } from './analytics';
import { useEditor } from './store';
import type { ProgressStep } from './store';

/* ---------- download ---------- */

/** The panel stays up at least this long so a fast download doesn't flash it. */
const MIN_PANEL_MS = 1000;
let downloadRun = 0;

/** Mark one step active and every earlier step done. */
function advance(id: string) {
  const dl = useEditor.getState().dl;
  if (!dl) return;
  const at = dl.steps.findIndex((x) => x.id === id);
  useEditor.setState({
    dl: { ...dl, steps: dl.steps.map((x, i) => ({ ...x, state: i < at ? 'done' : i === at ? 'active' : x.state })) },
  });
}

export function closeDownloadPanel() {
  downloadRun++; // a download still being prepared is cancelled
  useEditor.setState({ dl: null });
}

export async function download() {
  const s = useEditor.getState();
  if (!s.doc.pages.length || s.busy) return;
  s.setEditing(null);
  const run = ++downloadRun;
  const started = performance.now();
  const name = `${(s.fileName || 'document').trim() || 'document'}.pdf`;
  const usesServer = serverTexts(s.doc).length > 0;
  const steps: ProgressStep[] = [
    { id: 'build', label: 'Building pages', state: 'active' },
    ...(usesServer
      ? [{ id: 'server', label: 'Replacing edited text', state: 'todo' as const }]
      : [{ id: 'finish', label: 'Finishing up', state: 'todo' as const }]),
    { id: 'save', label: 'Saving your PDF', state: 'todo' },
  ];
  useEditor.setState({ dl: { phase: 'preparing', steps, name, pages: s.doc.pages.length, notes: [] } });
  s.setBusy('Preparing PDF…');
  try {
    // Browser-only downloads take the same server preparation time as server ones.
    const held = usesServer ? Promise.resolve() : prepareOnServer();
    const built = await buildPdf((id) => run === downloadRun && advance(id));
    if (!usesServer && run === downloadRun) advance('finish');
    await held;
    const { bytes, notes } = built;
    if (run !== downloadRun) return; // closed while preparing
    advance('save');
    // The download starts now; the panel only finishes its short transition.
    saveBytes(name, bytes);
    const wait = MIN_PANEL_MS - (performance.now() - started);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    if (run !== downloadRun) return;
    const dl = useEditor.getState().dl;
    if (dl) useEditor.setState({ dl: { ...dl, phase: 'ready', bytes, notes, steps: dl.steps.map((x) => ({ ...x, state: 'done' })) } });
  } catch (e) {
    console.error(e);
    useEditor.setState({ dl: null });
    s.toast(`Could not build the PDF. ${(e as Error).message}`, 'error');
  } finally {
    s.setBusy(null);
  }
}

/** Hand a file to the browser's download. */
export function saveBytes(name: string, bytes: Uint8Array | Blob, type = 'application/pdf') {
  track('export');
  const url = URL.createObjectURL(bytes instanceof Blob ? bytes : new Blob([bytes], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Build the output PDF. Edited lines of original text (and text the built-in
 * fonts cannot draw) go to the server, which removes the originals for real;
 * everything else is drawn in the browser. Without the server, edited lines
 * stay covered by their white-out instead.
 */
async function buildPdf(onStep: (id: 'server') => void = () => {}): Promise<{ bytes: Uint8Array; notes: string[] }> {
  const s = useEditor.getState();
  // pdf-lib and fontkit are large; load them only when a PDF is built.
  const { exportPdf, firstBaseline } = await import('./pdf/export');
  const texts = serverTexts(s.doc);
  const local = async (reason?: string) => {
    const { bytes, warnings } = await exportPdf(s.sources, s.doc, s.fileName);
    return { bytes, notes: [...(reason ? [reason] : []), ...warnings] };
  };
  if (!texts.length) return local();

  const limits = s.server ?? (await checkServer());
  if (!limits) return local('Edited text was covered rather than replaced: the text editing server is not available.');
  if (s.doc.pages.length > limits.maxPages) {
    return local(`Edited text was covered rather than replaced: true replacement works on PDFs of up to ${limits.maxPages} pages.`);
  }

  // Draw everything except server text, and drop the white-outs that only hid original lines.
  const skip = new Set(texts.flatMap((t) => [t.id, ...(t.source ? [t.source.coverId] : [])]));
  const partial = await exportPdf(s.sources, { ...s.doc, objects: s.doc.objects.filter((o) => !skip.has(o.id)) }, s.fileName);
  if (partial.bytes.byteLength > limits.maxBytes) {
    const mb = Math.round(limits.maxBytes / 1024 / 1024);
    return local(`Edited text was covered rather than replaced: true replacement works on PDFs up to ${mb} MB.`);
  }

  onStep('server');
  try {
    const { bytes, notes } = await replaceOnServer(partial.bytes, toServerEdits(s.doc, texts, firstBaseline));
    const fontNotes = [...new Set(notes.map((n) => n.note).filter((n): n is string => !!n && n !== 'Text removed.'))];
    return { bytes, notes: [...fontNotes, ...partial.warnings] };
  } catch (e) {
    const msg = e instanceof ServerError ? e.message : 'The text editing server failed.';
    return local(`${msg} Edited text was covered rather than replaced.`);
  }
}

/* ---------- images ---------- */

const MAX_IMAGE_PX = 2400;

/** Load any browser-readable image as a PNG or JPEG data URL, downscaled to a sane size. */
export async function imageFileToDataUrl(file: Blob): Promise<{ src: string; w: number; h: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    let w = img.naturalWidth || 600;
    let h = img.naturalHeight || 400;
    const keep = (file.type === 'image/jpeg' || file.type === 'image/png') && Math.max(w, h) <= MAX_IMAGE_PX;
    if (keep) {
      const src = await new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result as string);
        r.onerror = () => rej(r.error);
        r.readAsDataURL(file);
      });
      return { src, w, h };
    }
    const k = Math.min(1, MAX_IMAGE_PX / Math.max(w, h));
    w = Math.round(w * k);
    h = Math.round(h * k);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d')!.drawImage(img, 0, 0, w, h);
    const jpeg = file.type === 'image/jpeg';
    return { src: c.toDataURL(jpeg ? 'image/jpeg' : 'image/png', 0.9), w, h };
  } catch {
    throw new Error('That image could not be read. Use PNG, JPG, WebP or SVG.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Place an image centred on the active page, fitted to the page. */
export function placeImage(src: string, pxW: number, pxH: number, signature = false) {
  const s = useEditor.getState();
  const page = s.doc.pages.find((p) => p.id === s.activePage) ?? s.doc.pages[0];
  if (!page) return;
  const maxW = page.width * (signature ? 0.3 : 0.6);
  const maxH = page.height * (signature ? 0.12 : 0.6);
  // Treat image pixels as 0.75pt (96 dpi), then fit.
  let w = pxW * 0.75;
  let h = pxH * 0.75;
  const k = Math.min(1, maxW / w, maxH / h);
  w *= k;
  h *= k;
  const obj: ImageObj = {
    id: uid(),
    pageId: page.id,
    type: 'image',
    x: (page.width - w) / 2,
    y: (page.height - h) / 2,
    w,
    h,
    src,
    opacity: 1,
    signature,
  };
  s.setTool('select');
  s.addObject(obj);
}

export function pickFile(accept: string, multiple = false): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = multiple;
    input.onchange = () => {
      if (input.files?.length) track('file');
      resolve(input.files ? [...input.files] : []);
    };
    input.click();
  });
}

export async function insertImage() {
  const [file] = await pickFile('image/png,image/jpeg,image/webp,image/svg+xml,image/gif');
  if (!file) return;
  try {
    const { src, w, h } = await imageFileToDataUrl(file);
    placeImage(src, w, h);
  } catch (e) {
    useEditor.getState().toast((e as Error).message, 'error');
  }
}

export async function insertPdfPages(afterPageId: string | null) {
  const [file] = await pickFile('application/pdf,.pdf');
  if (file) await useEditor.getState().insertPdf(file, afterPageId);
}

/* ---------- clipboard (objects, in memory) ---------- */

let clipboard: EditObj[] = [];

export function copySelection() {
  const s = useEditor.getState();
  clipboard = s.doc.objects.filter((o) => s.selection.includes(o.id));
}

export function cutSelection() {
  copySelection();
  useEditor.getState().deleteSelection();
}

export function paste() {
  const s = useEditor.getState();
  if (!clipboard.length) return false;
  const pageId = s.activePage ?? s.doc.pages[0]?.id;
  if (!pageId) return false;
  const same = clipboard.every((o) => o.pageId === pageId);
  const copies = clipboard.map((o) => ({ ...(same ? moveBy(o, 12, 12) : o), id: uid(), pageId }));
  clipboard = copies;
  s.setTool('select');
  s.commit((d) => ({ ...d, objects: [...d.objects, ...copies] }));
  s.select(copies.map((c) => c.id));
  return true;
}

/* ---------- zoom and navigation ---------- */

export function fitZoom(mode: 'width' | 'page') {
  const s = useEditor.getState();
  const el = document.querySelector<HTMLElement>('.canvas');
  if (!el || !s.doc.pages.length) return;
  const page = s.doc.pages.find((p) => p.id === s.activePage) ?? s.doc.pages[0];
  const maxW = Math.max(...s.doc.pages.map((p) => displaySize(p).w));
  const availW = el.clientWidth - (window.innerWidth < 760 ? 32 : 64);
  if (mode === 'width') s.setZoom(availW / maxW);
  else s.setZoom(Math.min(availW / displaySize(page).w, (el.clientHeight - 120) / displaySize(page).h));
}

export function scrollToPage(id: string) {
  document.getElementById(`page-${id}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  useEditor.getState().setActivePage(id);
}

/* ---------- theme ---------- */

export type ThemePref = 'light' | 'dark' | 'system';
const THEME_KEY = 'editor.theme';
const listeners = new Set<(t: ThemePref) => void>();

function readTheme(): ThemePref {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === 'light' || t === 'dark' ? t : 'system';
  } catch {
    return 'system';
  }
}

export function setTheme(t: ThemePref) {
  try {
    localStorage.setItem(THEME_KEY, t);
  } catch {
    // Storage blocked; the choice lasts for this page only.
  }
  if (t === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  listeners.forEach((l) => l(t));
}

export function useTheme(): [ThemePref, (t: ThemePref) => void] {
  const [t, set] = useState<ThemePref>(readTheme);
  useEffect(() => {
    listeners.add(set);
    return () => void listeners.delete(set);
  }, []);
  return [t, setTheme];
}
