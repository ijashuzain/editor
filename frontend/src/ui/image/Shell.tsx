// Shared parts of the image tools: opening files, the file list, option controls,
// a live preview, and the results with single and ZIP downloads.

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, CircleCheck, Download, Plus, ShieldCheck, X } from 'lucide-react';
import { pickFile, saveBytes } from '../../actions';
import { track } from '../../analytics';
import { useEditor } from '../../store';
import { DropZone } from '../Tools';
import { AD_SLOTS, AdSlot } from '../AdSlot';
import { IMAGE_ACCEPT, fmtSize, isImageFile, loadImage, releaseImage } from '../../image/io';
import type { LoadedImage } from '../../image/io';
import { zip } from '../../image/zip';
import './image.css';

/* ---------- files ---------- */

export function useImages(multiple = true) {
  const [images, setImages] = useState<LoadedImage[]>([]);
  const [loading, setLoading] = useState(false);
  const toast = useEditor((s) => s.toast);
  const live = useRef(images);
  live.current = images;
  useEffect(() => () => live.current.forEach(releaseImage), []);

  const add = async (files: File[]) => {
    const list = files.filter(isImageFile);
    if (list.length < files.length) toast('Only image files can be used here.', 'error');
    if (!list.length) return;
    setLoading(true);
    const read: LoadedImage[] = [];
    for (const f of multiple ? list : list.slice(0, 1)) {
      try {
        read.push(await loadImage(f));
      } catch (e) {
        toast((e as Error).message, 'error');
      }
    }
    setLoading(false);
    setImages((cur) => {
      if (multiple) return [...cur, ...read];
      cur.forEach(releaseImage);
      return read;
    });
  };
  const remove = (id: string) =>
    setImages((cur) => {
      cur.filter((i) => i.id === id).forEach(releaseImage);
      return cur.filter((i) => i.id !== id);
    });
  const move = (from: number, to: number) =>
    setImages((cur) => {
      if (to < 0 || to >= cur.length) return cur;
      const next = [...cur];
      const [m] = next.splice(from, 1);
      next.splice(to, 0, m);
      return next;
    });
  const clear = () =>
    setImages((cur) => {
      cur.forEach(releaseImage);
      return [];
    });
  return { images, loading, add, remove, move, clear };
}

export function ImageDrop({ multiple, label, onFiles, loading }: { multiple: boolean; label: string; onFiles: (f: File[]) => void; loading?: boolean }) {
  return (
    <>
      <DropZone multiple={multiple} label={label} accept={IMAGE_ACCEPT} hint="or click to choose · JPG, PNG, WebP, HEIC, AVIF, GIF, SVG, TIFF" onFiles={onFiles} />
      {loading && (
        <p className="busy tool-note">
          <span className="spin" /> Opening…
        </p>
      )}
    </>
  );
}

export function FileList({
  images,
  onRemove,
  onMove,
  onAdd,
  multiple,
  onChange,
}: {
  images: LoadedImage[];
  onRemove: (id: string) => void;
  onMove?: (from: number, to: number) => void;
  onAdd?: (f: File[]) => void;
  multiple: boolean;
  onChange?: () => void;
}) {
  return (
    <>
      <ol className="merge-list img-files">
        {images.map((img, i) => (
          <li key={img.id}>
            {onMove && <span className="mono muted merge-n">{i + 1}</span>}
            <div className="img-thumb checker">
              <img src={img.url} alt="" />
            </div>
            <div className="merge-info">
              <b>{img.file.name}</b>
              <span className="muted mono">
                {img.width} × {img.height} · {fmtSize(img.file.size)}
              </span>
            </div>
            {onMove && (
              <>
                <button className="btn icon" aria-label="Move up" disabled={i === 0} onClick={() => onMove(i, i - 1)}>
                  <ArrowUp size={15} strokeWidth={1.5} />
                </button>
                <button className="btn icon" aria-label="Move down" disabled={i === images.length - 1} onClick={() => onMove(i, i + 1)}>
                  <ArrowDown size={15} strokeWidth={1.5} />
                </button>
              </>
            )}
            {multiple ? (
              <button className="btn icon danger" aria-label={`Remove ${img.file.name}`} onClick={() => onRemove(img.id)}>
                <X size={15} strokeWidth={1.5} />
              </button>
            ) : (
              <button className="btn" onClick={onChange}>
                Change image
              </button>
            )}
          </li>
        ))}
      </ol>
      {multiple && onAdd && (
        <div className="tool-actions">
          <button className="btn outline" onClick={async () => onAdd(await pickFile(IMAGE_ACCEPT, true))}>
            <Plus size={15} strokeWidth={1.5} /> Add images
          </button>
          <span className="spacer" />
          <span className="muted tool-count">
            {images.length} {images.length === 1 ? 'image' : 'images'}
          </span>
        </div>
      )}
    </>
  );
}

/* ---------- controls ---------- */

export function Options({ children }: { children: ReactNode }) {
  return <div className="img-options">{children}</div>;
}

export function Row({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div className="img-row">
      <span className="img-label">{label}</span>
      <div className="img-control">
        {children}
        {hint && <span className="note">{hint}</span>}
      </div>
    </div>
  );
}

export function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: { id: T; label: string; disabled?: boolean }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.id)} role="radio" aria-checked={value === o.id} disabled={o.disabled} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Range({ value, min, max, step = 1, onChange, suffix = '', label }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void; suffix?: string; label: string }) {
  return (
    <span className="range">
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="mono range-v">
        {value}
        {suffix}
      </span>
    </span>
  );
}

export function Num({ value, onChange, min = 1, max = 20000, label, suffix }: { value: number; onChange: (v: number) => void; min?: number; max?: number; label: string; suffix?: string }) {
  return (
    <span className="num">
      <input
        type="number"
        inputMode="numeric"
        aria-label={label}
        min={min}
        max={max}
        value={Number.isFinite(value) ? value : ''}
        onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || 0)))}
      />
      {suffix && <span className="muted">{suffix}</span>}
    </span>
  );
}

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}

export function ColorField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <span className="color-field">
      <input type="color" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
      <input
        className="mono"
        aria-label={`${label} hex`}
        value={value}
        maxLength={7}
        onChange={(e) => /^#[0-9a-f]{6}$/i.test(e.target.value) && onChange(e.target.value.toLowerCase())}
      />
    </span>
  );
}

export function TextField({ value, onChange, label, placeholder }: { value: string; onChange: (v: string) => void; label: string; placeholder?: string }) {
  return <input className="text-field" aria-label={label} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />;
}

/* ---------- preview ---------- */

/** Shows a canvas (re-rendered when `deps` change) on a checkerboard so transparency is visible. */
export function Preview({ render, deps, caption }: { render: () => Promise<HTMLCanvasElement | null> | HTMLCanvasElement | null; deps: unknown[]; caption?: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const t = setTimeout(async () => {
      setBusy(true);
      try {
        const c = await render();
        if (!alive || !host.current) return;
        host.current.replaceChildren(...(c ? [c] : []));
        setError(null);
      } catch (e) {
        if (alive) {
          setError((e as Error).message);
          track('error');
        }
      } finally {
        if (alive) setBusy(false);
      }
    }, 120);
    return () => {
      alive = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return (
    <figure className="img-preview">
      <div className="img-stage checker" ref={host} />
      {(caption || busy || error) && (
        <figcaption className="muted">
          {busy ? <span className="spin" /> : null} {error ?? caption}
        </figcaption>
      )}
    </figure>
  );
}

/** A copy of a canvas scaled down to fit `max` pixels, for previews. */
export function previewSize(w: number, h: number, max = 900) {
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)), k };
}

/* ---------- results ---------- */

export interface Output {
  blob: Blob;
  name: string;
  width?: number;
  height?: number;
  /** Size of the input, to show how much smaller (or larger) the result is. */
  before?: number;
  note?: string;
}

async function blobBytes(b: Blob) {
  return new Uint8Array(await b.arrayBuffer());
}

export function downloadBlob(name: string, blob: Blob) {
  saveBytes(name, blob, blob.type);
}

export async function downloadZip(name: string, outputs: Output[]) {
  const entries = await Promise.all(outputs.map(async (o) => ({ name: o.name, data: await blobBytes(o.blob) })));
  saveBytes(name, zip(entries), 'application/zip');
}

export function Results({ outputs, zipName, onReset }: { outputs: Output[]; zipName: string; onReset?: () => void }) {
  if (!outputs.length) return null;
  const single = outputs.length === 1;
  const before = outputs.reduce((n, o) => n + (o.before ?? 0), 0);
  const after = outputs.reduce((n, o) => n + o.blob.size, 0);
  return (
    <>
      <div className="result">
        <CircleCheck size={20} strokeWidth={1.75} />
        <div className="grow">
          <b>
            {single ? outputs[0].name : `${outputs.length} images are ready`}
            {before > 0 && ` · ${fmtSize(before)} → ${fmtSize(after)}`}
            {before > 0 && after < before && ` · ${Math.round((1 - after / before) * 100)}% smaller`}
          </b>
          <span className="muted">{single ? 'The download has started.' : 'Download them one by one or all together as a ZIP.'}</span>
        </div>
        {single ? (
          <button className="btn primary" onClick={() => downloadBlob(outputs[0].name, outputs[0].blob)}>
            <Download size={15} strokeWidth={1.75} /> Download again
          </button>
        ) : (
          <button className="btn primary" onClick={() => downloadZip(zipName, outputs)}>
            <Download size={15} strokeWidth={1.75} /> Download all (.zip)
          </button>
        )}
      </div>
      {!single && (
        <ul className="img-results">
          {outputs.map((o, i) => (
            <li key={i}>
              <div className="merge-info">
                <b>{o.name}</b>
                <span className="muted mono">
                  {o.width && o.height ? `${o.width} × ${o.height} · ` : ''}
                  {o.before ? `${fmtSize(o.before)} → ` : ''}
                  {fmtSize(o.blob.size)}
                  {o.note ? ` · ${o.note}` : ''}
                </span>
              </div>
              <button className="btn" onClick={() => downloadBlob(o.name, o.blob)}>
                <Download size={15} strokeWidth={1.5} /> Download
              </button>
            </li>
          ))}
        </ul>
      )}
      {single && outputs[0].note && <p className="note tool-note">{outputs[0].note}</p>}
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

export function Privacy({ children }: { children?: ReactNode }) {
  return (
    <p className="privacy">
      <ShieldCheck size={15} strokeWidth={1.5} />
      {children ?? 'Your images never leave your device. Everything happens in your browser.'}
    </p>
  );
}

/* ---------- batch tools ---------- */

export interface BatchProps {
  multiple?: boolean;
  dropLabel: string;
  /** Verb for the button: "Resize" makes "Resize 3 images". */
  action: string;
  options?: ReactNode;
  /** Results are cleared when this changes (pass the options). */
  optionsKey: unknown;
  run: (img: LoadedImage) => Promise<Output>;
  /** Live preview of the first image with the current options. */
  preview?: (img: LoadedImage) => Promise<HTMLCanvasElement | null> | HTMLCanvasElement | null;
  previewCaption?: (img: LoadedImage) => ReactNode;
  zipName: string;
  privacy?: ReactNode;
  /** Shown under the file list before any options, e.g. a model download notice. */
  notice?: ReactNode | ((images: LoadedImage[]) => ReactNode);
  disabled?: boolean;
}

export function BatchTool(p: BatchProps) {
  const multiple = p.multiple ?? true;
  const { images, loading, add, remove, clear } = useImages(multiple);
  const [outputs, setOutputs] = useState<Output[]>([]);
  const [progress, setProgress] = useState<string | null>(null);
  const toast = useEditor((s) => s.toast);
  const key = JSON.stringify(p.optionsKey);
  useEffect(() => setOutputs([]), [key, images]);

  const go = async () => {
    const done: Output[] = [];
    try {
      for (let i = 0; i < images.length; i++) {
        setProgress(images.length > 1 ? `${i + 1} of ${images.length}…` : 'Working…');
        // Let the browser paint the progress before heavy work.
        await new Promise((r) => setTimeout(r, 30));
        try {
          done.push(await p.run(images[i]));
        } catch (e) {
          toast(`${images[i].file.name}: ${(e as Error).message}`, 'error');
        }
      }
      if (done.length === 1) downloadBlob(done[0].name, done[0].blob);
      setOutputs(done);
    } finally {
      setProgress(null);
    }
  };

  const verb = `${p.action} ${images.length > 1 ? `${images.length} images` : 'image'}`;

  return (
    <>
      {!images.length ? (
        <ImageDrop multiple={multiple} label={p.dropLabel} onFiles={add} loading={loading} />
      ) : (
        <>
          <FileList images={images} multiple={multiple} onRemove={remove} onAdd={add} onChange={clear} />
          {typeof p.notice === 'function' ? p.notice(images) : p.notice}
          {p.options && <Options>{p.options}</Options>}
          {p.preview && <Preview render={() => p.preview!(images[0])} deps={[key, images[0].id]} caption={p.previewCaption?.(images[0]) ?? (images.length > 1 ? 'Preview of the first image' : 'Preview')} />}
          {outputs.length ? (
            <Results outputs={outputs} zipName={p.zipName} />
          ) : (
            <div className="tool-actions centered">
              <button className="btn primary big" disabled={!!progress || p.disabled} onClick={go}>
                {progress ? <span className="spin" /> : <Download size={15} strokeWidth={1.75} />}
                {progress ?? verb}
              </button>
            </div>
          )}
          <Privacy>{p.privacy}</Privacy>
        </>
      )}
    </>
  );
}
