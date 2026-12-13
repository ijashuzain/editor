// The PDF page tools: split, rotate, reorder, PDF to image, page numbers, watermark.

import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check as CheckIcon, Download, FlipVertical2, Hash, ImageDown, RotateCcw, RotateCw, Scissors, Stamp, Trash2, Undo2 } from 'lucide-react';
import { pickFile } from '../../actions';
import { useEditor } from '../../store';
import { IMAGE_ACCEPT, loadImage, releaseImage, toCanvas } from '../../image/io';
import { Check, ColorField, Num, Options, Preview, Range, Row, Seg, TextField } from '../image/Shell';
import { PageRangeError, chunks, flatPages, formatPages, parseRanges } from '../../pdftools/ranges';
import { addPageNumbers, addWatermark, buildPdf, loadPdf, splitPdf, standardFontCovers } from '../../pdftools/ops';
import type { Mark, MarkPosition, NumberFormat, NumberPosition, PagePick } from '../../pdftools/ops';
import {
  FileBar,
  FileResults,
  PageThumb,
  PdfDrop,
  PdfPrivacy,
  RunButton,
  baseName,
  deliver,
  drawPdfPage,
  pdfBlob,
  plural,
  usePdf,
  useJob,
} from './common';
import type { OpenPdf, OutFile } from './common';

/** Read a page list, or give the message to show. */
function tryRanges(text: string, count: number): { groups: number[][] | null; error: string | null } {
  try {
    return { groups: parseRanges(text, count), error: null };
  } catch (e) {
    if (e instanceof PageRangeError) return { groups: null, error: e.message };
    throw e;
  }
}

/* ---------- split ---------- */

type SplitMode = 'each' | 'ranges' | 'every' | 'pick';

export function SplitPdf() {
  const { pdf, loading, open, clear } = usePdf();
  const [mode, setMode] = useState<SplitMode>('ranges');
  const [ranges, setRanges] = useState('');
  const [every, setEvery] = useState(2);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [separate, setSeparate] = useState(false);
  const [files, setFiles] = useState<OutFile[]>([]);
  const { busy, run } = useJob();

  useEffect(() => {
    if (!pdf) return;
    setPicked(new Set());
    const half = Math.ceil(pdf.pages / 2);
    setRanges(pdf.pages > 1 ? `1-${half}, ${half + 1}${pdf.pages > half + 1 ? `-${pdf.pages}` : ''}` : '1');
    setMode(pdf.pages > 1 ? 'ranges' : 'pick');
  }, [pdf]);
  useEffect(() => setFiles([]), [pdf, mode, ranges, every, picked, separate]);

  if (!pdf) return <PdfDrop label="Drop a PDF to split" onFiles={open} loading={loading} />;

  const parsed = mode === 'ranges' ? tryRanges(ranges, pdf.pages) : { groups: null, error: null };
  const pickedList = [...picked].sort((a, b) => a - b);
  const groups: number[][] =
    mode === 'each'
      ? chunks(pdf.pages, 1)
      : mode === 'every'
        ? chunks(pdf.pages, every)
        : mode === 'ranges'
          ? (parsed.groups ?? [])
          : separate
            ? pickedList.map((i) => [i])
            : pickedList.length
              ? [pickedList]
              : [];

  const name = (g: number[]) => {
    const label = formatPages(g).replace(/, /g, '_');
    return `${baseName(pdf.file.name)}-${g.length === 1 ? `page-${label}` : `pages-${label}`}.pdf`;
  };

  const go = () =>
    run('Splitting…', async () => {
      const src = await loadPdf(pdf.bytes);
      const parts = await splitPdf(src, groups);
      const out = parts.map((bytes, i) => ({ name: name(groups[i]), blob: pdfBlob(bytes), note: plural(groups[i].length, 'page') }));
      await deliver(out, `${baseName(pdf.file.name)}-split.zip`);
      setFiles(out);
    });

  const toggle = (i: number) =>
    setPicked((cur) => {
      const next = new Set(cur);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <>
      <FileBar pdf={pdf} onChange={clear} />
      <Options>
        <Row label="Split into">
          <Seg
            label="How to split"
            value={mode}
            onChange={setMode}
            options={[
              { id: 'ranges', label: 'Page ranges' },
              { id: 'each', label: 'Every page' },
              { id: 'every', label: 'Every few pages' },
              { id: 'pick', label: 'Pick pages' },
            ]}
          />
        </Row>
        {mode === 'ranges' && (
          <Row label="Ranges" hint={parsed.error ?? 'Each range becomes its own PDF. Example: 1-3, 4, 5-8'}>
            <TextField label="Page ranges" value={ranges} onChange={setRanges} placeholder="1-3, 4, 5-8" />
          </Row>
        )}
        {mode === 'every' && (
          <Row label="Pages per file">
            <Num label="Pages per file" value={every} min={1} max={Math.max(1, pdf.pages)} onChange={setEvery} />
          </Row>
        )}
        {mode === 'pick' && (
          <Row label="" hint={pickedList.length ? `Selected: ${formatPages(pickedList)}` : 'Click pages below to select them.'}>
            <button className="btn outline" onClick={() => setPicked(new Set(Array.from({ length: pdf.pages }, (_, i) => i)))}>
              Select all
            </button>
            <button className="btn outline" disabled={!picked.size} onClick={() => setPicked(new Set())}>
              Clear
            </button>
            <Check checked={separate} onChange={setSeparate}>
              A separate PDF for each page
            </Check>
          </Row>
        )}
      </Options>

      {mode === 'pick' && (
        <ol className="pg-grid">
          {Array.from({ length: pdf.pages }, (_, i) => (
            <li key={i} className={picked.has(i) ? 'pg picked' : 'pg'}>
              <button className="pg-hit" aria-pressed={picked.has(i)} aria-label={`Page ${i + 1}`} onClick={() => toggle(i)}>
                <PageThumb pdf={pdf} index={i} />
                {picked.has(i) && (
                  <span className="pg-tick">
                    <CheckIcon size={14} strokeWidth={2.5} />
                  </span>
                )}
              </button>
              <span className="pg-n mono">{i + 1}</span>
            </li>
          ))}
        </ol>
      )}

      {files.length ? (
        <FileResults files={files} zipName={`${baseName(pdf.file.name)}-split.zip`} noun="PDFs" />
      ) : (
        <>
          {groups.length > 0 && <p className="note tool-note">This makes {plural(groups.length, 'PDF')}.</p>}
          <RunButton busy={busy} disabled={!groups.length} onClick={go} icon={<Scissors size={15} strokeWidth={1.75} />}>
            Split PDF
          </RunButton>
        </>
      )}
      <PdfPrivacy />
    </>
  );
}

/* ---------- rotate and reorder: a grid of pages ---------- */

interface Slot {
  key: number;
  index: number;
  turn: number;
}

const initialSlots = (pdf: OpenPdf): Slot[] => Array.from({ length: pdf.pages }, (_, i) => ({ key: i, index: i, turn: 0 }));
const outName = (pdf: OpenPdf, suffix: string) => `${baseName(pdf.file.name)}-${suffix}.pdf`;

function useSlots(pdf: OpenPdf | null) {
  const [slots, setSlots] = useState<Slot[]>([]);
  useEffect(() => setSlots(pdf ? initialSlots(pdf) : []), [pdf]);
  return [slots, setSlots] as const;
}

export function RotatePdf() {
  const { pdf, loading, open, clear } = usePdf();
  const [slots, setSlots] = useSlots(pdf);
  const [files, setFiles] = useState<OutFile[]>([]);
  const { busy, run } = useJob();
  useEffect(() => setFiles([]), [slots]);

  if (!pdf) return <PdfDrop label="Drop a PDF to rotate" onFiles={open} loading={loading} />;

  const turn = (by: number, key?: number) => setSlots((cur) => cur.map((s) => (key === undefined || s.key === key ? { ...s, turn: s.turn + by } : s)));
  const changed = slots.filter((s) => ((s.turn % 360) + 360) % 360 !== 0).length;

  const go = () =>
    run('Saving…', async () => {
      const bytes = await buildPdf(await loadPdf(pdf.bytes), slots.map((s) => ({ index: s.index, turn: s.turn })));
      const out = [{ name: outName(pdf, 'rotated'), blob: pdfBlob(bytes) }];
      await deliver(out, '');
      setFiles(out);
    });

  return (
    <>
      <FileBar pdf={pdf} onChange={clear} />
      <div className="tool-actions pg-bar">
        <button className="btn outline" onClick={() => turn(-90)}>
          <RotateCcw size={15} strokeWidth={1.5} /> All left
        </button>
        <button className="btn outline" onClick={() => turn(90)}>
          <RotateCw size={15} strokeWidth={1.5} /> All right
        </button>
        <button className="btn outline" disabled={!changed} onClick={() => setSlots(initialSlots(pdf))}>
          <Undo2 size={15} strokeWidth={1.5} /> Reset
        </button>
        <span className="spacer" />
        <span className="muted tool-count">{changed ? `${plural(changed, 'page')} turned` : 'Click a page to turn it'}</span>
      </div>
      <ol className="pg-grid">
        {slots.map((s) => (
          <li key={s.key} className="pg">
            <button className="pg-hit" aria-label={`Turn page ${s.index + 1} right`} onClick={() => turn(90, s.key)}>
              <PageThumb pdf={pdf} index={s.index} turn={s.turn} />
            </button>
            <div className="pg-tools">
              <button className="btn icon" aria-label={`Turn page ${s.index + 1} left`} onClick={() => turn(-90, s.key)}>
                <RotateCcw size={14} strokeWidth={1.5} />
              </button>
              <span className="pg-n mono">{s.index + 1}</span>
              <button className="btn icon" aria-label={`Turn page ${s.index + 1} right`} onClick={() => turn(90, s.key)}>
                <RotateCw size={14} strokeWidth={1.5} />
              </button>
            </div>
          </li>
        ))}
      </ol>
      {files.length ? (
        <FileResults files={files} zipName="" />
      ) : (
        <RunButton busy={busy} disabled={!changed} onClick={go} icon={<Download size={15} strokeWidth={1.75} />}>
          Save rotated PDF
        </RunButton>
      )}
      <PdfPrivacy />
    </>
  );
}

export function ReorderPdf() {
  const { pdf, loading, open, clear } = usePdf();
  const [slots, setSlots] = useSlots(pdf);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [files, setFiles] = useState<OutFile[]>([]);
  const { busy, run } = useJob();
  useEffect(() => setFiles([]), [slots]);

  if (!pdf) return <PdfDrop label="Drop a PDF to reorder" onFiles={open} loading={loading} />;

  const move = (from: number, to: number) =>
    setSlots((cur) => {
      if (to < 0 || to >= cur.length || from === to) return cur;
      const next = [...cur];
      const [m] = next.splice(from, 1);
      next.splice(to, 0, m);
      return next;
    });
  const changed = slots.length !== pdf.pages || slots.some((s, i) => s.index !== i);

  const go = () =>
    run('Saving…', async () => {
      const bytes = await buildPdf(await loadPdf(pdf.bytes), slots.map((s): PagePick => ({ index: s.index })));
      const out = [{ name: outName(pdf, 'reordered'), blob: pdfBlob(bytes) }];
      await deliver(out, '');
      setFiles(out);
    });

  return (
    <>
      <FileBar pdf={pdf} onChange={clear} />
      <div className="tool-actions pg-bar">
        <button className="btn outline" onClick={() => setSlots((cur) => [...cur].reverse())}>
          <FlipVertical2 size={15} strokeWidth={1.5} /> Reverse order
        </button>
        <button className="btn outline" disabled={!changed} onClick={() => setSlots(initialSlots(pdf))}>
          <Undo2 size={15} strokeWidth={1.5} /> Reset
        </button>
        <span className="spacer" />
        <span className="muted tool-count">
          {plural(slots.length, 'page')}
          {slots.length < pdf.pages ? ` · ${pdf.pages - slots.length} removed` : ''}
        </span>
      </div>
      <p className="note tool-note pg-help">Drag pages into the order you want, or use the arrows. The number is the page’s place in your original file.</p>
      <ol className="pg-grid">
        {slots.map((s, i) => (
          <li
            key={s.key}
            className={dragFrom === i ? 'pg dragging' : 'pg'}
            draggable
            onDragStart={(e) => {
              setDragFrom(i);
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', String(i));
            }}
            onDragOver={(e) => dragFrom !== null && e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (dragFrom !== null) move(dragFrom, i);
              setDragFrom(null);
            }}
            onDragEnd={() => setDragFrom(null)}
          >
            <div className="pg-hit">
              <PageThumb pdf={pdf} index={s.index} />
            </div>
            <div className="pg-tools">
              <button className="btn icon" aria-label={`Move page ${s.index + 1} earlier`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                <ArrowLeft size={14} strokeWidth={1.5} />
              </button>
              <span className="pg-n mono">{s.index + 1}</span>
              <button className="btn icon" aria-label={`Move page ${s.index + 1} later`} disabled={i === slots.length - 1} onClick={() => move(i, i + 1)}>
                <ArrowRight size={14} strokeWidth={1.5} />
              </button>
              <button
                className="btn icon danger"
                aria-label={`Remove page ${s.index + 1}`}
                disabled={slots.length === 1}
                onClick={() => setSlots((cur) => cur.filter((x) => x.key !== s.key))}
              >
                <Trash2 size={14} strokeWidth={1.5} />
              </button>
            </div>
          </li>
        ))}
      </ol>
      {files.length ? (
        <FileResults files={files} zipName="" />
      ) : (
        <RunButton busy={busy} disabled={!changed} onClick={go} icon={<Download size={15} strokeWidth={1.75} />}>
          Save reordered PDF
        </RunButton>
      )}
      <PdfPrivacy />
    </>
  );
}

/* ---------- PDF to image ---------- */

type ImgFormat = 'jpeg' | 'png';
/** Browsers refuse very large canvases (iPhones above ~16 million pixels). */
const MAX_PIXELS = 16_000_000;

export function PdfToImage({ format: initialFormat = 'jpeg' }: { format?: ImgFormat }) {
  const { pdf, loading, open, clear } = usePdf();
  const [format, setFormat] = useState<ImgFormat>(initialFormat);
  const [dpi, setDpi] = useState(150);
  const [which, setWhich] = useState<'all' | 'some'>('all');
  const [pages, setPages] = useState('1');
  const [files, setFiles] = useState<OutFile[]>([]);
  const { busy, run } = useJob();
  useEffect(() => setFiles([]), [pdf, format, dpi, which, pages]);

  if (!pdf) return <PdfDrop label="Drop a PDF to turn into images" onFiles={open} loading={loading} />;

  const parsed = which === 'some' ? tryRanges(pages, pdf.pages) : { groups: [Array.from({ length: pdf.pages }, (_, i) => i)], error: null };
  const list = parsed.groups ? flatPages(parsed.groups) : [];
  const ext = format === 'jpeg' ? 'jpg' : 'png';

  const go = () =>
    run('Drawing pages…', async (step) => {
      const out: OutFile[] = [];
      for (let k = 0; k < list.length; k++) {
        const i = list[k];
        step(`Page ${k + 1} of ${list.length}…`);
        const page = await pdf.doc.getPage(i + 1);
        const base = page.getViewport({ scale: 1 });
        let scale = dpi / 72;
        const px = base.width * base.height * scale * scale;
        if (px > MAX_PIXELS) scale *= Math.sqrt(MAX_PIXELS / px);
        const vp = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
        const blob = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Your browser could not save this page as an image.'))), `image/${format}`, 0.92),
        );
        out.push({ name: `${baseName(pdf.file.name)}-page-${i + 1}.${ext}`, blob, note: `${canvas.width} × ${canvas.height}` });
        canvas.width = canvas.height = 0;
      }
      await deliver(out, `${baseName(pdf.file.name)}-images.zip`);
      setFiles(out);
    });

  return (
    <>
      <FileBar pdf={pdf} onChange={clear} />
      <Options>
        <Row label="Format">
          <Seg
            label="Image format"
            value={format}
            onChange={setFormat}
            options={[
              { id: 'jpeg', label: 'JPG' },
              { id: 'png', label: 'PNG' },
            ]}
          />
        </Row>
        <Row label="Quality" hint={dpi >= 300 ? 'Print quality. Large files.' : dpi >= 150 ? 'Sharp on screens and fine for printing.' : 'Small files for the web.'}>
          <Seg
            label="Resolution"
            value={dpi}
            onChange={setDpi}
            options={[
              { id: 72, label: 'Low (72 dpi)' },
              { id: 150, label: 'Medium (150 dpi)' },
              { id: 300, label: 'High (300 dpi)' },
            ]}
          />
        </Row>
        <Row label="Pages" hint={which === 'some' ? (parsed.error ?? 'Example: 1-3, 5') : undefined}>
          <Seg
            label="Which pages"
            value={which}
            onChange={setWhich}
            options={[
              { id: 'all', label: `All ${pdf.pages}` },
              { id: 'some', label: 'Some pages' },
            ]}
          />
          {which === 'some' && <TextField label="Pages" value={pages} onChange={setPages} placeholder="1-3, 5" />}
        </Row>
      </Options>
      {files.length ? (
        <FileResults files={files} zipName={`${baseName(pdf.file.name)}-images.zip`} noun="images" />
      ) : (
        <RunButton busy={busy} disabled={!list.length} onClick={go} icon={<ImageDown size={15} strokeWidth={1.75} />}>
          {list.length === 1 ? `Save page as ${ext.toUpperCase()}` : `Save ${list.length} pages as ${ext.toUpperCase()}`}
        </RunButton>
      )}
      <PdfPrivacy />
    </>
  );
}

/* ---------- page numbers ---------- */

const NUMBER_SPOTS: NumberPosition[] = ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'];
const SPOT_LABEL = (p: string) => p.replace('-', ' ').replace('center', 'centre');

export function PageNumbers() {
  const { pdf, loading, open, clear } = usePdf();
  const [position, setPosition] = useState<NumberPosition>('bottom-center');
  const [format, setFormat] = useState<NumberFormat>('n');
  const [from, setFrom] = useState(1);
  const [start, setStart] = useState(1);
  const [size, setSize] = useState(11);
  const [margin, setMargin] = useState(28);
  const [color, setColor] = useState('#000000');
  const [bold, setBold] = useState(false);
  const [files, setFiles] = useState<OutFile[]>([]);
  const { busy, run } = useJob();
  const opts = { position, format, firstPage: from - 1, start, size, margin, color, bold };
  const key = JSON.stringify(opts);
  useEffect(() => setFiles([]), [pdf, key]);
  useEffect(() => setFrom(1), [pdf]);

  if (!pdf) return <PdfDrop label="Drop a PDF to number its pages" onFiles={open} loading={loading} />;

  const first = Math.min(from, pdf.pages) - 1;
  const total = start + (pdf.pages - 1 - first);

  const preview = async () => {
    const one = await loadPdf(await buildPdf(await loadPdf(pdf.bytes), [{ index: first }]));
    return drawPdfPage(await addPageNumbers(one, { ...opts, firstPage: 0, total }));
  };

  const go = () =>
    run('Adding numbers…', async () => {
      const bytes = await addPageNumbers(await loadPdf(pdf.bytes), { ...opts, firstPage: first });
      const out = [{ name: outName(pdf, 'numbered'), blob: pdfBlob(bytes) }];
      await deliver(out, '');
      setFiles(out);
    });

  return (
    <>
      <FileBar pdf={pdf} onChange={clear} />
      <Options>
        <Row label="Position">
          <span className="pos-grid pos-grid-2" role="radiogroup" aria-label="Position">
            {NUMBER_SPOTS.map((p) => (
              <button key={p} role="radio" aria-checked={position === p} aria-label={SPOT_LABEL(p)} title={SPOT_LABEL(p)} onClick={() => setPosition(p)}>
                <span />
              </button>
            ))}
          </span>
        </Row>
        <Row label="Style">
          <Seg
            label="Number style"
            value={format}
            onChange={setFormat}
            options={[
              { id: 'n', label: '1' },
              { id: 'page-n', label: 'Page 1' },
              { id: 'n-of-total', label: `1 / ${total}` },
              { id: 'page-n-of-total', label: `Page 1 of ${total}` },
            ]}
          />
        </Row>
        <Row label="Number from page" hint={from > 1 ? `Pages before ${from} (such as a cover) get no number.` : undefined}>
          <Num label="First page with a number" value={from} min={1} max={pdf.pages} onChange={setFrom} />
        </Row>
        <Row label="First number">
          <Num label="First number" value={start} min={0} max={99999} onChange={setStart} />
        </Row>
        <Row label="Size">
          <Range label="Text size" value={size} min={7} max={28} onChange={setSize} suffix=" pt" />
        </Row>
        <Row label="Distance from edge">
          <Range label="Distance from edge" value={margin} min={8} max={72} onChange={setMargin} suffix=" pt" />
        </Row>
        <Row label="Colour">
          <ColorField label="Number colour" value={color} onChange={setColor} />
          <Check checked={bold} onChange={setBold}>
            Bold
          </Check>
        </Row>
      </Options>
      <Preview render={preview} deps={[key, pdf.id]} caption={`Preview of page ${first + 1}`} />
      {files.length ? (
        <FileResults files={files} zipName="" />
      ) : (
        <RunButton busy={busy} onClick={go} icon={<Hash size={15} strokeWidth={1.75} />}>
          Add page numbers
        </RunButton>
      )}
      <PdfPrivacy />
    </>
  );
}

/* ---------- watermark ---------- */

/** Text the built-in font can't write (such as Malayalam or Arabic) is drawn by the browser into a picture. */
async function textAsImage(text: string, sizePt: number, color: string, bold: boolean): Promise<Mark> {
  const scale = 4;
  const font = `${bold ? '700' : '400'} ${sizePt * scale}px system-ui, -apple-system, "Segoe UI", "Noto Sans", sans-serif`;
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = font;
  const m = probe.measureText(text);
  const ascent = m.actualBoundingBoxAscent || sizePt * scale * 0.8;
  const descent = m.actualBoundingBoxDescent || sizePt * scale * 0.2;
  const w = Math.ceil(m.width) + 4;
  const h = Math.ceil(ascent + descent) + 4;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.fillText(text, 2, 2 + ascent);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
  if (!blob) throw new Error('Your browser could not draw this text.');
  return { kind: 'image', bytes: new Uint8Array(await blob.arrayBuffer()), type: 'png', aspect: w / h, width: w / scale };
}

interface Logo {
  name: string;
  bytes: Uint8Array;
  aspect: number;
}

const MARK_SPOTS: { id: MarkPosition; label: string }[] = [
  { id: 'center', label: 'Centre' },
  { id: 'tile', label: 'Repeat across the page' },
  { id: 'top-left', label: 'Top left' },
  { id: 'top-right', label: 'Top right' },
  { id: 'bottom-left', label: 'Bottom left' },
  { id: 'bottom-right', label: 'Bottom right' },
];

export function WatermarkPdf() {
  const { pdf, loading, open, clear } = usePdf();
  const [kind, setKind] = useState<'text' | 'image'>('text');
  const [text, setText] = useState('CONFIDENTIAL');
  const [size, setSize] = useState(48);
  const [color, setColor] = useState('#d4351c');
  const [bold, setBold] = useState(true);
  const [logo, setLogo] = useState<Logo | null>(null);
  const [width, setWidth] = useState(40);
  const [position, setPosition] = useState<MarkPosition>('center');
  const [angle, setAngle] = useState(45);
  const [opacity, setOpacity] = useState(25);
  const [which, setWhich] = useState<'all' | 'some'>('all');
  const [pages, setPages] = useState('1');
  const [files, setFiles] = useState<OutFile[]>([]);
  const toast = useEditor((s) => s.toast);
  const { busy, run } = useJob();
  const key = JSON.stringify([kind, text, size, color, bold, logo?.name, logo?.bytes.length, width, position, angle, opacity, which, pages]);
  useEffect(() => setFiles([]), [pdf, key]);

  const chooseLogo = async () => {
    const [file] = await pickFile(IMAGE_ACCEPT);
    if (!file) return;
    try {
      const img = await loadImage(file);
      try {
        const canvas = toCanvas(img);
        const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
        if (!blob) throw new Error('Your browser could not read this image.');
        setLogo({ name: file.name, bytes: new Uint8Array(await blob.arrayBuffer()), aspect: img.width / img.height });
      } finally {
        releaseImage(img);
      }
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  const parsed = useMemo(() => (pdf && which === 'some' ? tryRanges(pages, pdf.pages) : { groups: null, error: null }), [pdf, which, pages]);

  if (!pdf) return <PdfDrop label="Drop a PDF to watermark" onFiles={open} loading={loading} />;

  const targets = which === 'some' ? (parsed.groups ? flatPages(parsed.groups) : []) : undefined;
  const ready = kind === 'text' ? !!text.trim() : !!logo;

  const mark = async (): Promise<Mark> => {
    if (kind === 'image') return { kind: 'image', bytes: logo!.bytes, type: 'png', aspect: logo!.aspect, widthFrac: width / 100 };
    const t = text.trim();
    return standardFontCovers(t) ? { kind: 'text', text: t, size, color, bold } : textAsImage(t, size, color, bold);
  };
  const options = async (pagesList?: number[]) => ({ mark: await mark(), position, angle, opacity: opacity / 100, pages: pagesList });

  const preview = async () => {
    if (!ready) return null;
    const one = await loadPdf(await buildPdf(await loadPdf(pdf.bytes), [{ index: targets?.[0] ?? 0 }]));
    return drawPdfPage(await addWatermark(one, await options()));
  };

  const go = () =>
    run('Adding watermark…', async () => {
      const bytes = await addWatermark(await loadPdf(pdf.bytes), await options(targets));
      const out = [{ name: outName(pdf, 'watermarked'), blob: pdfBlob(bytes) }];
      await deliver(out, '');
      setFiles(out);
    });

  const angled = position === 'center' || position === 'tile';

  return (
    <>
      <FileBar pdf={pdf} onChange={clear} />
      <Options>
        <Row label="Watermark">
          <Seg
            label="Watermark type"
            value={kind}
            onChange={setKind}
            options={[
              { id: 'text', label: 'Text' },
              { id: 'image', label: 'Image or logo' },
            ]}
          />
        </Row>
        {kind === 'text' ? (
          <>
            <Row label="Text">
              <TextField label="Watermark text" value={text} onChange={setText} placeholder="CONFIDENTIAL" />
            </Row>
            <Row label="Size">
              <Range label="Text size" value={size} min={10} max={120} onChange={setSize} suffix=" pt" />
            </Row>
            <Row label="Colour">
              <ColorField label="Watermark colour" value={color} onChange={setColor} />
              <Check checked={bold} onChange={setBold}>
                Bold
              </Check>
            </Row>
          </>
        ) : (
          <>
            <Row label="Image" hint="PNG with a transparent background works best.">
              <button className="btn outline" onClick={chooseLogo}>
                {logo ? 'Change image' : 'Choose image'}
              </button>
              {logo && <span className="muted">{logo.name}</span>}
            </Row>
            <Row label="Width">
              <Range label="Image width" value={width} min={5} max={100} onChange={setWidth} suffix="%" />
            </Row>
          </>
        )}
        <Row label="Position">
          <Seg label="Position" value={position} onChange={setPosition} options={MARK_SPOTS} />
        </Row>
        {angled && (
          <Row label="Angle">
            <Seg
              label="Angle"
              value={angle}
              onChange={setAngle}
              options={[
                { id: 0, label: 'Straight' },
                { id: 45, label: 'Up 45°' },
                { id: -45, label: 'Down 45°' },
                { id: 90, label: 'Upright' },
              ]}
            />
          </Row>
        )}
        <Row label="See-through">
          <Range label="Opacity" value={opacity} min={5} max={100} onChange={setOpacity} suffix="%" />
        </Row>
        <Row label="Pages" hint={which === 'some' ? (parsed.error ?? 'Example: 1-3, 5') : undefined}>
          <Seg
            label="Which pages"
            value={which}
            onChange={setWhich}
            options={[
              { id: 'all', label: `All ${pdf.pages}` },
              { id: 'some', label: 'Some pages' },
            ]}
          />
          {which === 'some' && <TextField label="Pages" value={pages} onChange={setPages} placeholder="1-3, 5" />}
        </Row>
      </Options>
      <Preview render={preview} deps={[key, pdf.id]} caption={ready ? `Preview of page ${(targets?.[0] ?? 0) + 1}` : kind === 'image' ? 'Choose an image to see a preview' : 'Type the watermark text'} />
      {files.length ? (
        <FileResults files={files} zipName="" />
      ) : (
        <RunButton busy={busy} disabled={!ready || (which === 'some' && !targets?.length)} onClick={go} icon={<Stamp size={15} strokeWidth={1.75} />}>
          Add watermark
        </RunButton>
      )}
      <PdfPrivacy />
    </>
  );
}
