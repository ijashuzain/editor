// Shared parts of the PDF page tools: opening one PDF, page pictures, the file bar,
// a live preview of a changed page, and the results with single and ZIP downloads.

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { CircleCheck, Download, FileText } from 'lucide-react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { saveBytes } from '../../actions';
import { track } from '../../analytics';
import { uid } from '../../model/geometry';
import { closeDoc, getDoc, pdfjs } from '../../pdf/pdfjs';
import { useEditor } from '../../store';
import { zip } from '../../image/zip';
import { DropZone } from '../Tools';
import { samplePdf } from '../Home';
import { AD_SLOTS, AdSlot } from '../AdSlot';
import { Privacy } from '../image/Shell';
import { loadPdf } from '../../pdftools/ops';

export const fmtSize = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1048576).toFixed(1)} MB`);
export const baseName = (n: string) => n.replace(/\.pdf$/i, '') || 'document';
const isPdfFile = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export interface OpenPdf {
  id: string;
  file: File;
  bytes: Uint8Array;
  doc: PDFDocumentProxy;
  pages: number;
  /** Each page's /Rotate, as pdf.js reads it. */
  rotations: number[];
}

/** One PDF at a time: open, replace, and close it (and its pdf.js copy) when done. */
export function usePdf() {
  const [pdf, setPdf] = useState<OpenPdf | null>(null);
  const [loading, setLoading] = useState(false);
  const toast = useEditor((s) => s.toast);
  const live = useRef(pdf);
  live.current = pdf;
  useEffect(
    () => () => {
      if (live.current) closeDoc(live.current.id);
    },
    [],
  );

  const open = async (files: File[]) => {
    const f = files.find(isPdfFile);
    if (!f) {
      toast('Choose a PDF file.', 'error');
      return;
    }
    setLoading(true);
    const id = uid();
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const doc = await getDoc(id, bytes);
      // pdf-lib must be able to open it too, or every tool would fail later.
      await loadPdf(bytes);
      const rotations: number[] = [];
      for (let i = 1; i <= doc.numPages; i++) rotations.push((await doc.getPage(i)).rotate);
      if (live.current) closeDoc(live.current.id);
      setPdf({ id, file: f, bytes, doc, pages: doc.numPages, rotations });
    } catch (e) {
      closeDoc(id);
      toast((e as Error).message, 'error');
      track('error');
    } finally {
      setLoading(false);
    }
  };
  const clear = () => {
    if (live.current) closeDoc(live.current.id);
    setPdf(null);
  };
  return { pdf, loading, open, clear };
}

export function PdfDrop({ label, onFiles, loading }: { label: string; onFiles: (f: File[]) => void; loading?: boolean }) {
  return (
    <>
      <DropZone multiple={false} label={label} onFiles={onFiles} />
      <div className="home-row">
        <button className="btn outline" disabled={loading} onClick={async () => onFiles([await samplePdf()])}>
          <FileText size={15} strokeWidth={1.5} /> Try it on a sample
        </button>
      </div>
      {loading && (
        <p className="busy tool-note">
          <span className="spin" /> Opening…
        </p>
      )}
    </>
  );
}

/* ---------- page pictures ---------- */

// One page at a time, so a long PDF doesn't render hundreds of pages at once.
let queue: Promise<unknown> = Promise.resolve();

/** A page drawn as the reader sees it (its own /Rotate applied), `width` CSS pixels wide. */
export function renderPage(doc: PDFDocumentProxy, index: number, width: number): Promise<string> {
  const job = queue.then(async () => {
    const page = await doc.getPage(index + 1);
    const base = page.getViewport({ scale: 1 });
    const scale = (width * Math.min(2, window.devicePixelRatio || 1)) / base.width;
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(vp.width));
    canvas.height = Math.max(1, Math.floor(vp.height));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    return canvas.toDataURL('image/jpeg', 0.8);
  });
  queue = job.catch(() => {});
  return job;
}

/** A page picture, drawn when it scrolls into view. `turn` adds a clockwise turn on top. */
export function PageThumb({ pdf, index, turn = 0, width = 132 }: { pdf: OpenPdf; index: number; turn?: number; width?: number }) {
  const [src, setSrc] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let alive = true;
    const el = ref.current;
    const draw = () =>
      renderPage(pdf.doc, index, width)
        .then((s) => alive && setSrc(s))
        .catch(() => {});
    if (!el || typeof IntersectionObserver === 'undefined') {
      void draw();
      return () => {
        alive = false;
      };
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          void draw();
        }
      },
      { rootMargin: '300px' },
    );
    io.observe(el);
    return () => {
      alive = false;
      io.disconnect();
    };
  }, [pdf, index, width]);
  return (
    <div className="pg-pic" ref={ref}>
      {src ? <img src={src} alt={`Page ${index + 1}`} style={turn ? { transform: `rotate(${turn}deg)` } : undefined} draggable={false} /> : <span className="spin" />}
    </div>
  );
}

/* ---------- file bar ---------- */

export function FileBar({ pdf, onChange, extra }: { pdf: OpenPdf; onChange: () => void; extra?: ReactNode }) {
  return (
    <div className="compress-file">
      <div className="merge-thumb">
        <PageThumb pdf={pdf} index={0} width={44} />
      </div>
      <div className="merge-info">
        <b>{pdf.file.name}</b>
        <span className="muted mono">
          {plural(pdf.pages, 'page')} · {fmtSize(pdf.file.size)}
          {extra}
        </span>
      </div>
      <button className="btn" onClick={onChange}>
        Change file
      </button>
    </div>
  );
}

/* ---------- preview ---------- */

/** A one-page PDF drawn into a canvas, for previews. */
export async function drawPdfPage(bytes: Uint8Array, maxWidth = 560): Promise<HTMLCanvasElement> {
  const doc = await pdfjs.getDocument({ data: bytes, isEvalSupported: false }).promise;
  try {
    const page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(2, (maxWidth * Math.min(2, window.devicePixelRatio || 1)) / Math.max(base.width, base.height * 0.75));
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(vp.width);
    canvas.height = Math.floor(vp.height);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    canvas.className = 'pg-preview-canvas';
    return canvas;
  } finally {
    void doc.destroy();
  }
}

/* ---------- results ---------- */

export interface OutFile {
  name: string;
  blob: Blob;
  note?: string;
}

export const pdfBlob = (bytes: Uint8Array) => new Blob([bytes as BlobPart], { type: 'application/pdf' });

const save = (o: OutFile) => saveBytes(o.name, o.blob, o.blob.type);

async function saveZip(name: string, files: OutFile[]) {
  const entries = await Promise.all(files.map(async (f) => ({ name: f.name, data: new Uint8Array(await f.blob.arrayBuffer()) })));
  saveBytes(name, zip(entries), 'application/zip');
}

/** Start the download: the one file, or all of them in a ZIP. */
export async function deliver(files: OutFile[], zipName: string) {
  if (files.length === 1) save(files[0]);
  else if (files.length > 1) await saveZip(zipName, files);
}

export function FileResults({ files, zipName, noun = 'files', onReset }: { files: OutFile[]; zipName: string; noun?: string; onReset?: () => void }) {
  if (!files.length) return null;
  const single = files.length === 1;
  const total = files.reduce((n, f) => n + f.blob.size, 0);
  return (
    <>
      <div className="result">
        <CircleCheck size={20} strokeWidth={1.75} />
        <div className="grow">
          <b>
            {single ? files[0].name : `${files.length} ${noun} are ready`} · {fmtSize(total)}
          </b>
          <span className="muted">{single ? 'The download has started.' : `The ZIP download has started. You can also save them one by one.`}</span>
        </div>
        {single ? (
          <button className="btn primary" onClick={() => save(files[0])}>
            <Download size={15} strokeWidth={1.75} /> Download again
          </button>
        ) : (
          <button className="btn primary" onClick={() => saveZip(zipName, files)}>
            <Download size={15} strokeWidth={1.75} /> Download all (.zip)
          </button>
        )}
      </div>
      {!single && (
        <ul className="img-results">
          {files.map((f, i) => (
            <li key={i}>
              <div className="merge-info">
                <b>{f.name}</b>
                <span className="muted mono">
                  {fmtSize(f.blob.size)}
                  {f.note ? ` · ${f.note}` : ''}
                </span>
              </div>
              <button className="btn" onClick={() => save(f)}>
                <Download size={15} strokeWidth={1.5} /> Download
              </button>
            </li>
          ))}
        </ul>
      )}
      {onReset && (
        <div className="tool-actions centered">
          <button className="btn" onClick={onReset}>
            Start over
          </button>
        </div>
      )}
      <AdSlot slot={AD_SLOTS.download} />
    </>
  );
}

/** The big action button, with a working state. */
export function RunButton({ busy, disabled, onClick, icon, children }: { busy: string | null; disabled?: boolean; onClick: () => void; icon: ReactNode; children: ReactNode }) {
  return (
    <div className="tool-actions centered">
      <button className="btn primary big" disabled={!!busy || disabled} onClick={onClick}>
        {busy ? <span className="spin" /> : icon}
        {busy ?? children}
      </button>
    </div>
  );
}

export const PdfPrivacy = () => <Privacy>Your PDF never leaves your device. Everything happens in your browser.</Privacy>;

/** Run a job with a busy label, turning errors into a toast. Returns false when it failed. */
export function useJob() {
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useEditor((s) => s.toast);
  const run = async (label: string, job: (step: (s: string) => void) => Promise<void>) => {
    setBusy(label);
    // Let the browser paint the busy state before heavy work.
    await new Promise((r) => setTimeout(r, 30));
    try {
      await job(setBusy);
      return true;
    } catch (e) {
      toast((e as Error).message || 'Something went wrong.', 'error');
      track('error');
      return false;
    } finally {
      setBusy(null);
    }
  };
  return { busy, run };
}
