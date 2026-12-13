import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as RPointerEvent } from 'react';
import { Upload, X } from 'lucide-react';
import { imageFileToDataUrl, pickFile, placeImage } from '../actions';
import { useEditor } from '../store';

const SAVED_KEY = 'editor.signatures';
const FONTS = ['Caveat', 'Dancing Script', 'Great Vibes', 'Homemade Apple'];
const COLORS = ['#111111', '#1F3A93'];

type Tab = 'draw' | 'type' | 'upload';

/**
 * The handwriting fonts for typed signatures. They used to be a stylesheet in every
 * page's <head>, which held up the first paint of pages that never need them; now
 * they load when the signature dialog opens.
 */
let fontsReady: Promise<void> | null = null;
function loadSignatureFonts(): Promise<void> {
  if (!fontsReady) {
    fontsReady = new Promise((resolve) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?${FONTS.map((f) => `family=${f.replace(/ /g, '+')}${f === 'Great Vibes' || f === 'Homemade Apple' ? '' : ':wght@600'}`).join('&')}&display=swap`;
      link.onload = () => resolve();
      link.onerror = () => resolve();
      document.head.appendChild(link);
    });
  }
  return fontsReady;
}

function loadSaved(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function storeSaved(list: string[]) {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(list.slice(0, 6)));
  } catch {
    // Storage full or blocked; the signature is still placed.
  }
}

/** Crop a canvas to its non-transparent pixels. */
function trim(c: HTMLCanvasElement, pad = 6): { src: string; w: number; h: number } | null {
  const { data, width, height } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  x0 = Math.max(0, x0 - pad);
  y0 = Math.max(0, y0 - pad);
  x1 = Math.min(width - 1, x1 + pad);
  y1 = Math.min(height - 1, y1 + pad);
  const out = document.createElement('canvas');
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext('2d')!.drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return { src: out.toDataURL('image/png'), w: out.width, h: out.height };
}

export function SignatureDialog({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('draw');
  const [color, setColor] = useState(COLORS[0]);
  const [saved, setSaved] = useState(loadSaved);
  const [remember, setRemember] = useState(true);
  const [name, setName] = useState('');
  const [font, setFont] = useState(FONTS[0]);
  const [upload, setUpload] = useState<string | null>(null);
  const [empty, setEmpty] = useState(true);
  const pad = useRef<HTMLCanvasElement>(null);

  useEffect(() => void loadSignatureFonts(), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Size the drawing pad to its CSS box.
  useEffect(() => {
    const c = pad.current;
    if (tab !== 'draw' || !c) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = c.clientWidth * dpr;
    c.height = c.clientHeight * dpr;
    setEmpty(true);
  }, [tab]);

  const place = (src: string, w: number, h: number, save: boolean) => {
    if (save && remember) storeSaved([src, ...saved.filter((x) => x !== src)]);
    placeImage(src, w, h, true);
    onClose();
  };

  const placeSaved = (src: string) => {
    const img = new Image();
    img.onload = () => place(src, img.naturalWidth / 2, img.naturalHeight / 2, false);
    img.src = src;
  };

  const onDraw = (e: RPointerEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget;
    c.setPointerCapture(e.pointerId);
    const ctx = c.getContext('2d')!;
    const k = c.width / c.clientWidth;
    const r = c.getBoundingClientRect();
    const pt = (ev: { clientX: number; clientY: number }) => [(ev.clientX - r.left) * k, (ev.clientY - r.top) * k] as const;
    let [lx, ly] = pt(e);
    let [mx, my] = [lx, ly];
    const base = 2.6 * k;
    let lastT = performance.now();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.arc(lx, ly, base / 2, 0, Math.PI * 2);
    ctx.fill();
    setEmpty(false);
    const move = (ev: PointerEvent) => {
      const [x, y] = pt(ev);
      const now = performance.now();
      const speed = Math.hypot(x - lx, y - ly) / Math.max(1, now - lastT) / k;
      // Faster strokes draw thinner, like ink.
      ctx.lineWidth = Math.max(base * 0.55, Math.min(base * 1.2, base * (1.3 - speed * 0.4)));
      const nx = (lx + x) / 2;
      const ny = (ly + y) / 2;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.quadraticCurveTo(lx, ly, nx, ny);
      ctx.stroke();
      [mx, my] = [nx, ny];
      [lx, ly] = [x, y];
      lastT = now;
    };
    const up = () => {
      c.removeEventListener('pointermove', move);
      c.removeEventListener('pointerup', up);
      c.removeEventListener('pointercancel', up);
    };
    c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
  };

  const clearPad = () => {
    const c = pad.current;
    c?.getContext('2d')!.clearRect(0, 0, c.width, c.height);
    setEmpty(true);
  };

  const confirm = async () => {
    if (tab === 'draw') {
      const t = pad.current && trim(pad.current);
      const k = pad.current ? pad.current.width / pad.current.clientWidth : 1;
      if (t) place(t.src, t.w / k, t.h / k, true);
      return;
    }
    if (tab === 'type') {
      if (!name.trim()) return;
      await loadSignatureFonts();
      await document.fonts.load(`96px "${font}"`).catch(() => {});
      const c = document.createElement('canvas');
      const ctx = c.getContext('2d')!;
      ctx.font = `96px "${font}"`;
      c.width = Math.ceil(ctx.measureText(name).width) + 80;
      c.height = 220;
      ctx.font = `96px "${font}"`;
      ctx.fillStyle = color;
      ctx.textBaseline = 'middle';
      ctx.fillText(name, 40, 110);
      const t = trim(c);
      if (t) place(t.src, t.w / 2, t.h / 2, true);
      return;
    }
    if (upload) {
      const img = new Image();
      img.onload = () => place(upload, img.naturalWidth / 2, img.naturalHeight / 2, true);
      img.src = upload;
    }
  };

  const chooseUpload = async () => {
    const [file] = await pickFile('image/png,image/jpeg,image/webp');
    if (!file) return;
    try {
      const { src } = await imageFileToDataUrl(file);
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = document.createElement('canvas');
      const k = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight));
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      // Remove a light paper background: bright pixels become transparent.
      const d = ctx.getImageData(0, 0, c.width, c.height);
      for (let i = 0; i < d.data.length; i += 4) {
        const l = 0.299 * d.data[i] + 0.587 * d.data[i + 1] + 0.114 * d.data[i + 2];
        if (l > 215) d.data[i + 3] = 0;
        else if (l > 170) d.data[i + 3] = Math.round(d.data[i + 3] * ((215 - l) / 45));
      }
      ctx.putImageData(d, 0, 0);
      const t = trim(c);
      setUpload(t ? t.src : null);
      if (!t) useEditor.getState().toast('No signature found in that image.', 'error');
    } catch (e) {
      useEditor.getState().toast((e as Error).message, 'error');
    }
  };

  const ready = tab === 'draw' ? !empty : tab === 'type' ? !!name.trim() : !!upload;

  return (
    <>
      <div className="overlay-bg" onClick={onClose} />
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Add signature">
        <div className="dialog-head">
          <h2>Add signature</h2>
          <button className="btn icon" aria-label="Close" onClick={onClose}>
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        {saved.length > 0 && (
          <div className="saved-sigs">
            {saved.map((src, i) => (
              <div
                key={i + src.slice(-24)}
                className="saved-sig"
                role="button"
                tabIndex={0}
                title="Use this signature"
                onClick={() => placeSaved(src)}
                onKeyDown={(e) => e.key === 'Enter' && placeSaved(src)}
              >
                <img src={src} alt="Saved signature" />
                <button
                  className="rm"
                  aria-label="Forget this signature"
                  onClick={(e) => {
                    e.stopPropagation();
                    const next = saved.filter((x) => x !== src);
                    setSaved(next);
                    storeSaved(next);
                  }}
                >
                  <X size={12} strokeWidth={2} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="tabs" role="tablist">
          {(['draw', 'type', 'upload'] as Tab[]).map((t) => (
            <button key={t} className="tab" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>
              {t === 'draw' ? 'Draw' : t === 'type' ? 'Type' : 'Upload'}
            </button>
          ))}
        </div>

        {tab === 'draw' && (
          <div className="sig-line">
            <canvas ref={pad} className="sigpad" onPointerDown={onDraw} aria-label="Signature pad" />
          </div>
        )}

        {tab === 'type' && (
          <>
            <input className="input" autoFocus placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} style={{ height: 36 }} />
            <div className="sig-fonts">
              {FONTS.map((f) => (
                <button key={f} className="sig-font" style={{ fontFamily: `"${f}", cursive`, color }} aria-pressed={font === f} onClick={() => setFont(f)}>
                  {name || 'Your name'}
                </button>
              ))}
            </div>
          </>
        )}

        {tab === 'upload' && (
          <div className="upload-drop" role="button" tabIndex={0} onClick={chooseUpload} onKeyDown={(e) => e.key === 'Enter' && chooseUpload()}>
            {upload ? (
              <img src={upload} alt="Uploaded signature" />
            ) : (
              <span className="row">
                <Upload size={16} strokeWidth={1.5} /> Choose a photo or scan of your signature
              </span>
            )}
          </div>
        )}

        <div className="dialog-foot">
          {tab !== 'upload' &&
            COLORS.map((c) => (
              <button key={c} className="swatch" style={{ background: c }} aria-label={c === COLORS[0] ? 'Black ink' : 'Blue ink'} aria-pressed={color === c} onClick={() => setColor(c)} />
            ))}
          {tab === 'draw' && (
            <button className="btn" onClick={clearPad} disabled={empty}>
              Clear
            </button>
          )}
          <label className="row muted" style={{ fontSize: 13, marginLeft: 4 }}>
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Save on this device
          </label>
          <span className="spacer" />
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" disabled={!ready} onClick={confirm}>
            Place signature
          </button>
        </div>
      </div>
    </>
  );
}
