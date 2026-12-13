import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, CircleCheck, Download, FilePlus, FileText, Minimize2, PenLine, Plus, ShieldCheck, Upload, X } from 'lucide-react';
import { pickFile, saveBytes } from '../actions';
import { track } from '../analytics';
import { uid } from '../model/geometry';
import { ServerError, compressOnServer, prepareOnServer } from '../pdf/server';
import type { CompressLevel, CompressResult } from '../pdf/server';
import { useEditor } from '../store';
import type { ToolPageData } from '../seo/pages';
import { applyHead, contentHtml, footerHtml } from '../seo/render';
import { featureForPage } from '../feedback/catalog';
import { ToolFeedbackLinks } from './FeedbackLinks';
import { Logo, samplePdf } from './Home';
import { AD_SLOTS, AdSlot } from './AdSlot';
import { ProgressSteps } from './Progress';
import type { ProgressStep } from '../store';
import { Toasts } from './Toasts';

const MIN_PANEL_MS = 1000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const stepsAt = (labels: [string, string][], active: number): ProgressStep[] =>
  labels.map(([id, label], i) => ({ id, label, state: i < active ? 'done' : i === active ? 'active' : 'todo' }));

const fmtSize = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1048576).toFixed(1)} MB`);
const baseName = (n: string) => n.replace(/\.pdf$/i, '');
const isPdfFile = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);

interface PdfFile {
  id: string;
  file: File;
  pages: number;
  thumb: string | null;
  error?: string;
}

/** Read a PDF's page count and a small picture of its first page. */
async function inspect(file: File): Promise<PdfFile> {
  const id = uid();
  const { closeDoc, getDoc, renderInto } = await import('../pdf/pdfjs');
  try {
    const doc = await getDoc(id, new Uint8Array(await file.arrayBuffer()));
    const page = await doc.getPage(1);
    const canvas = document.createElement('canvas');
    await renderInto(page, canvas, 120 / page.getViewport({ scale: 1 }).width).promise;
    const result = { id, file, pages: doc.numPages, thumb: canvas.toDataURL('image/jpeg', 0.8) };
    closeDoc(id);
    return result;
  } catch (e) {
    closeDoc(id);
    return { id, file, pages: 0, thumb: null, error: (e as Error).message };
  }
}

/** A tool landing page: the tool first, then the how-to and FAQ that search engines index. */
export function ToolShell({ page, children }: { page: ToolPageData; children: ReactNode }) {
  useEffect(() => applyHead(page), [page]);
  return (
    <div className="home tool">
      <header className="home-top">
        <a className="btn" href="/">
          <ArrowLeft size={15} strokeWidth={1.5} /> All tools
        </a>
        <span className="spacer" />
        <a className="brand" href="/">
          <Logo />
          editor
        </a>
        <span className="spacer" />
        <span className="home-top-balance" />
      </header>
      <main className="tool-main">
        <h1>{page.h1}</h1>
        <p className="lead">{page.intro}</p>
        {children}
        <ToolFeedbackLinks feature={featureForPage(page)} />
        <section className="seo" dangerouslySetInnerHTML={{ __html: contentHtml(page) }} />
      </main>
      <div dangerouslySetInnerHTML={{ __html: footerHtml() }} />
      <Toasts />
    </div>
  );
}

/** Editor landing pages: drop a PDF and the editor opens in this page's tool. */
export function EditorTool({ page }: { page: ToolPageData }) {
  const open = (files: File[]) => {
    useEditor.setState({ startTool: page.tool ?? null });
    useEditor.getState().open(files);
  };
  return (
    <ToolShell page={page}>
      <DropZone multiple={false} label="Drop a PDF here" onFiles={open} />
      <div className="home-row">
        <button className="btn outline" onClick={async () => open([await samplePdf()])}>
          <FileText size={15} strokeWidth={1.5} /> Try it on a sample
        </button>
      </div>
    </ToolShell>
  );
}

export function DropZone({
  multiple,
  label,
  onFiles,
  accept = 'application/pdf,.pdf',
  hint = 'or click to choose',
}: {
  multiple: boolean;
  label: string;
  onFiles: (f: File[]) => void;
  accept?: string;
  hint?: string;
}) {
  const [over, setOver] = useState(false);
  const choose = async () => {
    const files = await pickFile(accept, multiple);
    if (files.length) onFiles(files);
  };
  return (
    <div
      className={`drop${over ? ' over' : ''}`}
      role="button"
      tabIndex={0}
      onClick={choose}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && choose()}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setOver(false);
        if (e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]);
      }}
    >
      <Upload className="drop-icon" size={32} strokeWidth={1.25} />
      <strong>{label}</strong>
      <p>{hint}</p>
    </div>
  );
}

/* ---------- merge ---------- */

export function MergeTool({ page }: { page: ToolPageData }) {
  const [files, setFiles] = useState<PdfFile[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [merged, setMerged] = useState<{ bytes: Uint8Array; pages: number } | null>(null);
  const [progress, setProgress] = useState<ProgressStep[] | null>(null);
  const toast = useEditor((s) => s.toast);

  useEffect(() => setMerged(null), [files]);

  const add = async (list: File[]) => {
    const pdfs = list.filter(isPdfFile);
    if (pdfs.length < list.length) toast('Only PDF files can be merged.', 'error');
    if (!pdfs.length) return;
    setBusy('Reading files…');
    const read = await Promise.all(pdfs.map(inspect));
    read.filter((f) => f.error).forEach((f) => toast(`${f.file.name}: ${f.error}`, 'error'));
    setFiles((cur) => [...cur, ...read.filter((f) => !f.error)]);
    setBusy(null);
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= files.length || from === to) return;
    setFiles((cur) => {
      const next = [...cur];
      const [m] = next.splice(from, 1);
      next.splice(to, 0, m);
      return next;
    });
  };

  const merge = async () => {
    setBusy('Merging…');
    const started = performance.now();
    const labels: [string, string][] = [
      ['read', `Reading ${files.length} files`],
      ['combine', 'Combining pages'],
      ['save', 'Saving merged.pdf'],
    ];
    setProgress(stepsAt(labels, 0));
    const held = prepareOnServer();
    try {
      const { PDFDocument } = await import('pdf-lib');
      const out = await PDFDocument.create();
      const loaded = [];
      for (const f of files) loaded.push(await PDFDocument.load(new Uint8Array(await f.file.arrayBuffer())));
      setProgress(stepsAt(labels, 1));
      for (const src of loaded) {
        const pages = await out.copyPages(src, src.getPageIndices());
        pages.forEach((p) => out.addPage(p));
      }
      setProgress(stepsAt(labels, 2));
      out.setProducer('editor');
      const bytes = await out.save({ useObjectStreams: true });
      await held;
      saveBytes('merged.pdf', bytes);
      const wait = MIN_PANEL_MS - (performance.now() - started);
      if (wait > 0) await sleep(wait);
      setMerged({ bytes, pages: out.getPageCount() });
    } catch (e) {
      toast(`Could not merge: ${(e as Error).message}`, 'error');
    } finally {
      setBusy(null);
      setProgress(null);
    }
  };

  const totalPages = files.reduce((n, f) => n + f.pages, 0);

  return (
    <ToolShell page={page}>
      {!files.length ? (
        <DropZone multiple label="Drop PDFs to merge" onFiles={add} />
      ) : (
        <>
          <ol className="merge-list">
            {files.map((f, i) => (
              <li
                key={f.id}
                className={dragFrom === i ? 'dragging' : ''}
                draggable
                onDragStart={(e) => {
                  setDragFrom(i);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragOver={(e) => dragFrom !== null && e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragFrom !== null) move(dragFrom, i);
                  setDragFrom(null);
                }}
                onDragEnd={() => setDragFrom(null)}
              >
                <span className="mono muted merge-n">{i + 1}</span>
                <div className="merge-thumb">{f.thumb && <img src={f.thumb} alt="" />}</div>
                <div className="merge-info">
                  <b>{f.file.name}</b>
                  <span className="muted mono">
                    {f.pages} {f.pages === 1 ? 'page' : 'pages'} · {fmtSize(f.file.size)}
                  </span>
                </div>
                <button className="btn icon" aria-label="Move up" disabled={i === 0} onClick={() => move(i, i - 1)}>
                  <ArrowUp size={15} strokeWidth={1.5} />
                </button>
                <button className="btn icon" aria-label="Move down" disabled={i === files.length - 1} onClick={() => move(i, i + 1)}>
                  <ArrowDown size={15} strokeWidth={1.5} />
                </button>
                <button className="btn icon danger" aria-label={`Remove ${f.file.name}`} onClick={() => setFiles((cur) => cur.filter((x) => x.id !== f.id))}>
                  <X size={15} strokeWidth={1.5} />
                </button>
              </li>
            ))}
          </ol>
          <div className="tool-actions">
            <button className="btn outline" onClick={async () => add(await pickFile('application/pdf,.pdf', true))}>
              <Plus size={15} strokeWidth={1.5} /> Add files
            </button>
            <span className="spacer" />
            <span className="muted tool-count">
              {files.length} {files.length === 1 ? 'file' : 'files'} · {totalPages} pages
            </span>
            <button
              className="btn outline"
              disabled={!!busy}
              onClick={() => useEditor.getState().open(files.map((f) => f.file))}
            >
              <PenLine size={15} strokeWidth={1.5} /> Merge and edit
            </button>
            <button className="btn primary" disabled={files.length < 2 || !!busy} onClick={merge}>
              {busy ? <span className="spin" /> : <Download size={15} strokeWidth={1.75} />}
              {busy ?? 'Merge and download'}
            </button>
          </div>
          {files.length < 2 && <p className="note tool-note">Add at least one more PDF to merge.</p>}
          {progress && (
            <>
              <div className="tool-progress">
                <ProgressSteps steps={progress} />
              </div>
              <AdSlot slot={AD_SLOTS.download} />
            </>
          )}
          {merged && !progress && (
            <>
              <div className="result">
                <CircleCheck size={20} strokeWidth={1.75} />
                <div className="grow">
                  <b>merged.pdf is ready · {merged.pages} pages · {fmtSize(merged.bytes.byteLength)}</b>
                  <span className="muted">The download has started.</span>
                </div>
                <button className="btn primary" onClick={() => saveBytes('merged.pdf', merged.bytes)}>
                  <Download size={15} strokeWidth={1.75} /> Download again
                </button>
              </div>
              <AdSlot slot={AD_SLOTS.download} />
            </>
          )}
        </>
      )}
      {busy && !files.length && (
        <p className="busy tool-note">
          <span className="spin" /> {busy}
        </p>
      )}
    </ToolShell>
  );
}

/* ---------- compress ---------- */

const LEVELS: { id: CompressLevel; title: string; body: string }[] = [
  { id: 'low', title: 'Light', body: 'Lossless. Removes unused data and shrinks fonts. Images untouched.' },
  { id: 'recommended', title: 'Recommended', body: 'Images at 150 dpi. Good for screens and printing.' },
  { id: 'strong', title: 'Strong', body: 'Images at 96 dpi. Smallest file, fine for email and uploads.' },
];

export function CompressTool({ page }: { page: ToolPageData }) {
  const [file, setFile] = useState<PdfFile | null>(null);
  const [level, setLevel] = useState<CompressLevel>('recommended');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CompressResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [upload, setUpload] = useState(0);
  const server = useEditor((s) => s.server);
  const toast = useEditor((s) => s.toast);

  useEffect(() => setResult(null), [level, file]);

  const choose = async (list: File[]) => {
    const f = list.find(isPdfFile);
    if (!f) {
      toast('Choose a PDF file to compress.', 'error');
      return;
    }
    const read = await inspect(f);
    if (read.error) {
      toast(read.error, 'error');
      return;
    }
    let problem: string | null = null;
    if (server && f.size > server.compressMaxBytes) {
      problem = `Compression works on PDFs up to ${Math.round(server.compressMaxBytes / 1048576)} MB. This one is ${fmtSize(f.size)}.`;
    } else if (server && read.pages > server.compressMaxPages) {
      problem = `Compression works on PDFs of up to ${server.compressMaxPages} pages. This one has ${read.pages}.`;
    }
    setError(problem);
    setFile(read);
  };

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError(null);
    setUpload(0);
    const started = performance.now();
    try {
      const r = await compressOnServer(file.file, level, setUpload);
      const wait = MIN_PANEL_MS - (performance.now() - started);
      if (wait > 0) await sleep(wait);
      setResult(r);
    } catch (e) {
      setError(e instanceof ServerError ? e.message : 'Compression failed.');
      track('error');
    } finally {
      setBusy(false);
    }
  };

  const saved = result ? Math.max(0, Math.round((1 - result.after / result.before) * 100)) : 0;

  return (
    <ToolShell page={page}>
      {!file ? (
        <DropZone multiple={false} label="Drop a PDF to compress" onFiles={choose} />
      ) : (
        <>
          <div className="compress-file">
            <div className="merge-thumb">{file.thumb && <img src={file.thumb} alt="" />}</div>
            <div className="merge-info">
              <b>{file.file.name}</b>
              <span className="muted mono">
                {file.pages} {file.pages === 1 ? 'page' : 'pages'} · {fmtSize(file.file.size)}
              </span>
            </div>
            <button
              className="btn"
              onClick={() => {
                setFile(null);
                setError(null);
              }}
            >
              Change file
            </button>
          </div>

          <div className="levels" role="radiogroup" aria-label="Compression level">
            {LEVELS.map((l) => (
              <button key={l.id} className="level" role="radio" aria-checked={level === l.id} onClick={() => setLevel(l.id)}>
                <b>{l.title}</b>
                <span>{l.body}</span>
              </button>
            ))}
          </div>

          {error && <p className="tool-error">{error}</p>}

          {result ? (
            <div className="result">
              <CircleCheck size={20} strokeWidth={1.75} />
              <div className="grow">
                {result.unchanged ? (
                  <b>This PDF is already well compressed.</b>
                ) : (
                  <b>
                    {fmtSize(result.before)} → {fmtSize(result.after)} · {saved}% smaller
                  </b>
                )}
                <span className="muted">{result.unchanged ? 'Try a stronger level, or keep the original.' : 'Text and links are kept.'}</span>
              </div>
              <button className="btn primary" onClick={() => saveBytes(`${baseName(file.file.name)}-compressed.pdf`, result.bytes)}>
                <Download size={15} strokeWidth={1.75} /> Download
              </button>
            </div>
          ) : null}
          {busy && (
            <div className="tool-progress">
              <ProgressSteps
                percent={upload < 100 ? upload : undefined}
                steps={stepsAt(
                  [
                    ['upload', upload < 100 ? `Uploading · ${upload}%` : 'Uploaded'],
                    ['compress', 'Compressing images and fonts'],
                    ['done', 'Getting your smaller PDF'],
                  ],
                  upload < 100 ? 0 : 1,
                )}
              />
            </div>
          )}
          {(busy || result) && <AdSlot slot={AD_SLOTS.download} />}
          {result ? null : (
            <div className="tool-actions centered">
              <button className="btn primary big" disabled={busy || !!error} onClick={run}>
                {busy ? <span className="spin" /> : <Minimize2 size={15} strokeWidth={1.75} />}
                {busy ? 'Compressing…' : 'Compress PDF'}
              </button>
            </div>
          )}
          <p className="privacy">
            <ShieldCheck size={15} strokeWidth={1.5} />
            Your file is sent to our server to be compressed, then deleted. Nothing is stored.
          </p>
        </>
      )}
    </ToolShell>
  );
}

/* ---------- tool cards on the home screen ---------- */

export function ToolCards() {
  return (
    <div className="tool-cards">
      <a className="tool-card" href="/merge-pdf">
        <FilePlus size={18} strokeWidth={1.5} />
        <div>
          <b>Merge PDF</b>
          <span>Combine several PDFs into one, in any order.</span>
        </div>
      </a>
      <a className="tool-card" href="/compress-pdf">
        <Minimize2 size={18} strokeWidth={1.5} />
        <div>
          <b>Compress PDF</b>
          <span>Shrink a PDF for email and upload limits.</span>
        </div>
      </a>
    </div>
  );
}
