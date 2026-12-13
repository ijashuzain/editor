// Crop, blur an area, adjust colors, round corners, watermark and meme maker.

import { useEffect, useRef, useState } from 'react';
import { Crop, Image as ImageIcon, Trash2 } from 'lucide-react';
import { pickFile } from '../../../actions';
import { useEditor } from '../../../store';
import { BatchTool, Check, ColorField, FileList, ImageDrop, Num, Options, Preview, Privacy, Range, Results, Row, Seg, TextField, downloadBlob, previewSize, useImages } from '../Shell';
import type { Output } from '../Shell';
import { Regions, fullRect } from '../Regions';
import { IMAGE_ACCEPT, canvas2d, drawScaled, encode, loadImage, outName, releaseImage, roundRectPath, sameFormat, toCanvas } from '../../../image/io';
import type { LoadedImage, OutFormat } from '../../../image/io';
import { NO_ADJUST, PRESETS, adjust, boxBlur, isNeutral, pixelate } from '../../../image/pixels';
import type { Adjustments, Rect } from '../../../image/pixels';

/** One image, with a primary button that runs `make` and shows the result. */
function useSingle() {
  const files = useImages(false);
  const [outputs, setOutputs] = useState<Output[]>([]);
  const [busy, setBusy] = useState(false);
  const toast = useEditor((s) => s.toast);
  const img = files.images[0] ?? null;
  useEffect(() => setOutputs([]), [img]);
  const make = async (fn: () => Promise<Output | Output[]>) => {
    setBusy(true);
    await new Promise((r) => setTimeout(r, 30));
    try {
      const out = await fn();
      const list = Array.isArray(out) ? out : [out];
      if (list.length === 1) downloadBlob(list[0].name, list[0].blob);
      setOutputs(list);
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return { ...files, img, outputs, setOutputs, busy, make };
}

/* ---------- crop ---------- */

const ASPECTS: { id: string; label: string; v: number | null }[] = [
  { id: 'free', label: 'Free', v: null },
  { id: '1:1', label: '1:1', v: 1 },
  { id: '4:3', label: '4:3', v: 4 / 3 },
  { id: '3:4', label: '3:4', v: 3 / 4 },
  { id: '16:9', label: '16:9', v: 16 / 9 },
  { id: '9:16', label: '9:16', v: 9 / 16 },
  { id: '3:2', label: '3:2', v: 3 / 2 },
  { id: '4:5', label: '4:5', v: 4 / 5 },
];

export function CropImage() {
  const s = useSingle();
  const [aspect, setAspect] = useState('free');
  const [rect, setRect] = useState<Rect>({ x: 0, y: 0, w: 1, h: 1 });
  const img = s.img;
  const a = ASPECTS.find((x) => x.id === aspect)?.v ?? null;

  useEffect(() => {
    if (img) setRect(fullRect(img.width, img.height, a, a ? 1 : 0.8));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, aspect]);
  useEffect(() => s.setOutputs([]), [rect]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: keyof Rect, v: number) => {
    if (!img) return;
    const r = { ...rect, [k]: v };
    r.w = Math.min(r.w, img.width - r.x);
    r.h = Math.min(r.h, img.height - r.y);
    setRect(r);
  };

  return (
    <>
      {!img ? (
        <ImageDrop multiple={false} label="Drop an image to crop" onFiles={s.add} loading={s.loading} />
      ) : (
        <>
          <FileList images={s.images} multiple={false} onRemove={s.remove} onChange={s.clear} />
          <Options>
            <Row label="Shape">
              <Seg label="Shape" value={aspect} onChange={setAspect} options={ASPECTS.map((x) => ({ id: x.id, label: x.label }))} />
            </Row>
            <Row label="Crop area" hint="Drag the box or its corners, or type exact pixels.">
              <Num label="Left" value={rect.x} min={0} max={img.width - 1} onChange={(v) => set('x', v)} suffix="x" />
              <Num label="Top" value={rect.y} min={0} max={img.height - 1} onChange={(v) => set('y', v)} suffix="y" />
              <Num label="Width" value={rect.w} max={img.width} onChange={(v) => set('w', v)} suffix="w" />
              <Num label="Height" value={rect.h} max={img.height} onChange={(v) => set('h', v)} suffix="h" />
            </Row>
          </Options>
          <div className="img-preview">
            <Regions width={img.width} height={img.height} rects={[rect]} onChange={(r) => setRect(r[0])} selected={0} onSelect={() => {}} aspect={a} dim>
              <img src={img.url} alt="" draggable={false} />
            </Regions>
          </div>
          {s.outputs.length ? (
            <Results outputs={s.outputs} zipName="cropped.zip" />
          ) : (
            <div className="tool-actions centered">
              <button
                className="btn primary big"
                disabled={s.busy}
                onClick={() =>
                  s.make(async () => {
                    const { canvas, ctx } = canvas2d(rect.w, rect.h);
                    ctx.drawImage(img.source, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
                    const f = sameFormat(img);
                    return { blob: await encode(canvas, f, { quality: 0.95 }), name: outName(img, f, '-cropped'), width: rect.w, height: rect.h };
                  })
                }
              >
                {s.busy ? <span className="spin" /> : <Crop size={15} strokeWidth={1.75} />} Crop image · {rect.w} × {rect.h}
              </button>
            </div>
          )}
          <Privacy />
        </>
      )}
    </>
  );
}

/* ---------- blur or pixelate an area ---------- */

export function BlurImage() {
  const s = useSingle();
  const [rects, setRects] = useState<Rect[]>([]);
  const [sel, setSel] = useState(-1);
  const [mode, setMode] = useState<'blur' | 'pixelate'>('blur');
  const [strength, setStrength] = useState(60);
  const [whole, setWhole] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const img = s.img;

  useEffect(() => {
    if (img) {
      setRects([fullRect(img.width, img.height, null, 0.3)]);
      setSel(0);
    }
  }, [img]);
  useEffect(() => s.setOutputs([]), [rects, mode, strength, whole]); // eslint-disable-line react-hooks/exhaustive-deps

  const render = (scale: number) => {
    if (!img) return null;
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const c = scale === 1 ? toCanvas(img) : drawScaled(img.source, img.width, img.height, w, h);
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    const data = ctx.getImageData(0, 0, w, h);
    const px = { data: data.data, width: w, height: h };
    const short = Math.min(img.width, img.height);
    const amount = ((strength / 100) * short) / 25; // strength scales with the photo
    const areas = whole ? [undefined] : rects.map((r) => ({ x: r.x * scale, y: r.y * scale, w: r.w * scale, h: r.h * scale }));
    for (const r of areas) {
      if (mode === 'blur') boxBlur(px, Math.max(1, amount * scale), r);
      else pixelate(px, Math.max(2, amount * 1.6 * scale), r);
    }
    ctx.putImageData(data, 0, 0);
    return c;
  };

  // Live result under the boxes.
  useEffect(() => {
    if (!img || !stage.current) return;
    const t = setTimeout(() => {
      const p = previewSize(img.width, img.height, 900);
      const c = render(p.k);
      if (c && stage.current) stage.current.replaceChildren(c);
    }, 80);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img, rects, mode, strength, whole]);

  return (
    <>
      {!img ? (
        <ImageDrop multiple={false} label="Drop an image to blur" onFiles={s.add} loading={s.loading} />
      ) : (
        <>
          <FileList images={s.images} multiple={false} onRemove={s.remove} onChange={s.clear} />
          <Options>
            <Row label="Effect">
              <Seg label="Effect" value={mode} onChange={setMode} options={[{ id: 'blur', label: 'Blur' }, { id: 'pixelate', label: 'Pixelate' }]} />
            </Row>
            <Row label="Strength">
              <Range label="Strength" value={strength} min={5} max={100} step={5} onChange={setStrength} />
            </Row>
            <Row label="Where" hint={whole ? undefined : 'Drag on the image to add an area. Drag a box to move it.'}>
              <Check checked={whole} onChange={setWhole}>
                Whole image
              </Check>
              {!whole && (
                <button className="btn" disabled={sel < 0} onClick={() => (setRects(rects.filter((_, i) => i !== sel)), setSel(-1))}>
                  <Trash2 size={15} strokeWidth={1.5} /> Remove selected area
                </button>
              )}
            </Row>
          </Options>
          <div className="img-preview">
            {whole ? (
              <div className="regions checker" style={{ aspectRatio: `${img.width} / ${img.height}`, width: `min(100%, calc(70vh * ${img.width / img.height}))` }}>
                <div className="regions-base" ref={stage} />
              </div>
            ) : (
              <Regions width={img.width} height={img.height} rects={rects} onChange={setRects} selected={sel} onSelect={setSel} multi>
                <div className="regions-stage" ref={stage} />
              </Regions>
            )}
          </div>
          {s.outputs.length ? (
            <Results outputs={s.outputs} zipName="blurred.zip" />
          ) : (
            <div className="tool-actions centered">
              <button
                className="btn primary big"
                disabled={s.busy || (!whole && !rects.length)}
                onClick={() =>
                  s.make(async () => {
                    const c = render(1)!;
                    const f = sameFormat(img);
                    return { blob: await encode(c, f, { quality: 0.95 }), name: outName(img, f, mode === 'blur' ? '-blurred' : '-pixelated'), width: c.width, height: c.height };
                  })
                }
              >
                {s.busy && <span className="spin" />} {mode === 'blur' ? 'Blur' : 'Pixelate'} and download
              </button>
            </div>
          )}
          <Privacy />
        </>
      )}
    </>
  );
}

/* ---------- adjust and filters ---------- */

const SLIDERS: { k: keyof Adjustments; label: string; min: number; max: number }[] = [
  { k: 'brightness', label: 'Brightness', min: -100, max: 100 },
  { k: 'contrast', label: 'Contrast', min: -100, max: 100 },
  { k: 'saturation', label: 'Saturation', min: -100, max: 100 },
  { k: 'warmth', label: 'Warmth', min: -100, max: 100 },
  { k: 'hue', label: 'Hue', min: -180, max: 180 },
  { k: 'grayscale', label: 'Black and white', min: 0, max: 100 },
  { k: 'sepia', label: 'Sepia', min: 0, max: 100 },
  { k: 'sharpen', label: 'Sharpen', min: 0, max: 100 },
  { k: 'blur', label: 'Blur', min: 0, max: 20 },
  { k: 'vignette', label: 'Vignette', min: 0, max: 100 },
];

function applyAdjust(c: HTMLCanvasElement, a: Adjustments, scale = 1) {
  if (isNeutral(a)) return c;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const d = ctx.getImageData(0, 0, c.width, c.height);
  adjust({ data: d.data, width: c.width, height: c.height }, { ...a, blur: a.blur * scale });
  ctx.putImageData(d, 0, 0);
  return c;
}

export function AdjustImage() {
  const [a, setA] = useState<Adjustments>(NO_ADJUST);
  const [preset, setPreset] = useState('none');
  const pick = (id: string) => {
    setPreset(id);
    setA({ ...NO_ADJUST, ...(PRESETS.find((p) => p.id === id)?.values ?? {}) });
  };
  return (
    <BatchTool
      dropLabel="Drop images to edit"
      action="Save"
      zipName="edited-images.zip"
      optionsKey={a}
      run={async (img) => {
        const c = applyAdjust(toCanvas(img), a);
        const f = sameFormat(img);
        return { blob: await encode(c, f, { quality: 0.93 }), name: outName(img, f, '-edited'), width: c.width, height: c.height };
      }}
      preview={(img) => {
        const p = previewSize(img.width, img.height, 720);
        return applyAdjust(drawScaled(img.source, img.width, img.height, p.w, p.h), a, p.k);
      }}
      options={
        <>
          <Row label="Look">
            <Seg label="Look" value={preset} onChange={pick} options={PRESETS.map((p) => ({ id: p.id, label: p.name }))} />
          </Row>
          <div className="sliders">
            {SLIDERS.map((s) => (
              <Row key={s.k} label={s.label}>
                <Range label={s.label} value={a[s.k] as number} min={s.min} max={s.max} onChange={(v) => setA({ ...a, [s.k]: v })} />
              </Row>
            ))}
          </div>
          <Row label="">
            <Check checked={a.invert} onChange={(v) => setA({ ...a, invert: v })}>
              Invert colors
            </Check>
            <button className="btn" disabled={isNeutral(a)} onClick={() => pick('none')}>
              Reset
            </button>
          </Row>
        </>
      }
    />
  );
}

/* ---------- round corners and border ---------- */

export function RoundImage() {
  const [shape, setShape] = useState<'round' | 'circle'>('round');
  const [radius, setRadius] = useState(8);
  const [border, setBorder] = useState(0);
  const [borderColor, setBorderColor] = useState('#ffffff');
  const [padding, setPadding] = useState(0);
  const [bg, setBg] = useState<'transparent' | 'color'>('transparent');
  const [bgColor, setBgColor] = useState('#f1f1ef');

  const render = (src: CanvasImageSource, w: number, h: number) => {
    let cw = w;
    let ch = h;
    let crop = { x: 0, y: 0, w, h };
    if (shape === 'circle') {
      const side = Math.min(w, h);
      crop = { x: (w - side) / 2, y: (h - side) / 2, w: side, h: side };
      cw = ch = side;
    }
    const short = Math.min(cw, ch);
    const pad = Math.round((padding / 100) * short);
    const bw = Math.round((border / 100) * short);
    const r = shape === 'circle' ? short / 2 : (radius / 100) * short;
    const { canvas, ctx } = canvas2d(cw + pad * 2, ch + pad * 2);
    if (bg === 'color') {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (bw > 0) {
      ctx.fillStyle = borderColor;
      roundRectPath(ctx, pad, pad, cw, ch, r);
      ctx.fill();
    }
    ctx.save();
    roundRectPath(ctx, pad + bw, pad + bw, cw - bw * 2, ch - bw * 2, Math.max(0, r - bw));
    ctx.clip();
    ctx.drawImage(src, crop.x, crop.y, crop.w, crop.h, pad, pad, cw, ch);
    ctx.restore();
    return canvas;
  };

  return (
    <BatchTool
      dropLabel="Drop images to round"
      action="Save"
      zipName="rounded-images.zip"
      optionsKey={{ shape, radius, border, borderColor, padding, bg, bgColor }}
      run={async (img) => {
        const c = render(img.source, img.width, img.height);
        const f: OutFormat = bg === 'color' ? sameFormat(img) : 'png';
        return { blob: await encode(c, f, { quality: 0.95 }), name: outName(img, f, '-rounded'), width: c.width, height: c.height };
      }}
      preview={(img) => {
        const p = previewSize(img.width, img.height, 520);
        return render(drawScaled(img.source, img.width, img.height, p.w, p.h), p.w, p.h);
      }}
      options={
        <>
          <Row label="Shape">
            <Seg label="Shape" value={shape} onChange={setShape} options={[{ id: 'round', label: 'Rounded corners' }, { id: 'circle', label: 'Circle' }]} />
          </Row>
          {shape === 'round' && (
            <Row label="Corner radius">
              <Range label="Corner radius" value={radius} min={0} max={50} onChange={setRadius} suffix="%" />
            </Row>
          )}
          <Row label="Border">
            <Range label="Border width" value={border} min={0} max={15} onChange={setBorder} suffix="%" />
            {border > 0 && <ColorField label="Border color" value={borderColor} onChange={setBorderColor} />}
          </Row>
          <Row label="Space around">
            <Range label="Space around" value={padding} min={0} max={30} onChange={setPadding} suffix="%" />
          </Row>
          <Row label="Background" hint={bg === 'transparent' ? 'Saved as PNG to keep the corners see-through.' : undefined}>
            <Seg label="Background" value={bg} onChange={setBg} options={[{ id: 'transparent', label: 'See-through' }, { id: 'color', label: 'Color' }]} />
            {bg === 'color' && <ColorField label="Background color" value={bgColor} onChange={setBgColor} />}
          </Row>
        </>
      }
    />
  );
}

/* ---------- watermark ---------- */

type Pos = 'tl' | 't' | 'tr' | 'l' | 'c' | 'r' | 'bl' | 'b' | 'br' | 'tile';
const POSITIONS: Pos[] = ['tl', 't', 'tr', 'l', 'c', 'r', 'bl', 'b', 'br'];

function placeAt(pos: Pos, W: number, H: number, w: number, h: number, m: number) {
  const col = pos.includes('l') && pos !== 'tile' ? 0 : pos.includes('r') ? 2 : 1;
  const row = pos.startsWith('t') && pos !== 'tile' ? 0 : pos.startsWith('b') ? 2 : 1;
  return { x: [m, (W - w) / 2, W - w - m][col], y: [m, (H - h) / 2, H - h - m][row] };
}

export function WatermarkImage() {
  const [kind, setKind] = useState<'text' | 'logo'>('text');
  const [text, setText] = useState('© Your name');
  const [color, setColor] = useState('#ffffff');
  const [size, setSize] = useState(5);
  const [opacity, setOpacity] = useState(60);
  const [pos, setPos] = useState<Pos>('br');
  const [angle, setAngle] = useState(-30);
  const [logo, setLogo] = useState<LoadedImage | null>(null);
  const toast = useEditor((s) => s.toast);
  useEffect(() => () => void (logo && releaseImage(logo)), [logo]);

  const render = (src: CanvasImageSource, W: number, H: number) => {
    const { canvas, ctx } = canvas2d(W, H);
    ctx.drawImage(src, 0, 0, W, H);
    ctx.globalAlpha = opacity / 100;
    const short = Math.min(W, H);
    const margin = short * 0.03;
    let w: number;
    let h: number;
    let draw: (x: number, y: number) => void;
    if (kind === 'text') {
      if (!text.trim()) return canvas;
      const fs = Math.max(8, (size / 100) * Math.max(W, H) * 0.6);
      ctx.font = `600 ${fs}px ui-sans-serif, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif`;
      ctx.textBaseline = 'top';
      w = ctx.measureText(text).width;
      h = fs * 1.15;
      ctx.fillStyle = color;
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = fs * 0.08;
      draw = (x, y) => ctx.fillText(text, x, y + fs * 0.05);
    } else {
      if (!logo) return canvas;
      w = (size / 100) * W * 3;
      h = (w * logo.height) / logo.width;
      draw = (x, y) => ctx.drawImage(logo.source, x, y, w, h);
    }
    if (pos === 'tile') {
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate((angle * Math.PI) / 180);
      const stepX = w + short * 0.15;
      const stepY = h + short * 0.15;
      const reach = Math.hypot(W, H);
      for (let y = -reach; y < reach; y += stepY) for (let x = -reach + ((Math.round(y / stepY) % 2) * stepX) / 2; x < reach; x += stepX) draw(x, y);
      ctx.restore();
    } else {
      const p = placeAt(pos, W, H, w, h, margin);
      draw(p.x, p.y);
    }
    return canvas;
  };

  return (
    <BatchTool
      dropLabel="Drop images to watermark"
      action="Watermark"
      zipName="watermarked-images.zip"
      optionsKey={{ kind, text, color, size, opacity, pos, angle, logo: logo?.id }}
      disabled={kind === 'logo' && !logo}
      run={async (img) => {
        const c = render(img.source, img.width, img.height);
        const f = sameFormat(img);
        return { blob: await encode(c, f, { quality: 0.93 }), name: outName(img, f, '-watermarked'), width: c.width, height: c.height };
      }}
      preview={(img) => {
        const p = previewSize(img.width, img.height, 720);
        return render(drawScaled(img.source, img.width, img.height, p.w, p.h), p.w, p.h);
      }}
      options={
        <>
          <Row label="Watermark">
            <Seg label="Watermark" value={kind} onChange={setKind} options={[{ id: 'text', label: 'Text' }, { id: 'logo', label: 'Logo image' }]} />
          </Row>
          {kind === 'text' ? (
            <Row label="Text">
              <TextField label="Watermark text" value={text} onChange={setText} />
              <ColorField label="Text color" value={color} onChange={setColor} />
            </Row>
          ) : (
            <Row label="Logo" hint="A PNG with a see-through background works best.">
              <button
                className="btn outline"
                onClick={async () => {
                  const [f] = await pickFile(IMAGE_ACCEPT);
                  if (!f) return;
                  try {
                    setLogo(await loadImage(f));
                  } catch (e) {
                    toast((e as Error).message, 'error');
                  }
                }}
              >
                <ImageIcon size={15} strokeWidth={1.5} /> {logo ? logo.file.name : 'Choose logo'}
              </button>
            </Row>
          )}
          <Row label="Size">
            <Range label="Size" value={size} min={1} max={20} onChange={setSize} />
          </Row>
          <Row label="Opacity">
            <Range label="Opacity" value={opacity} min={10} max={100} step={5} onChange={setOpacity} suffix="%" />
          </Row>
          <Row label="Position">
            <div className="pos-grid" role="radiogroup" aria-label="Position">
              {POSITIONS.map((p) => (
                <button key={p} role="radio" aria-checked={pos === p} aria-label={p} onClick={() => setPos(p)}>
                  <span />
                </button>
              ))}
            </div>
            <button className="btn outline" aria-pressed={pos === 'tile'} onClick={() => setPos('tile')}>
              Repeat across
            </button>
          </Row>
          {pos === 'tile' && (
            <Row label="Angle">
              <Range label="Angle" value={angle} min={-90} max={90} step={5} onChange={setAngle} suffix="°" />
            </Row>
          )}
        </>
      }
    />
  );
}

/* ---------- meme maker ---------- */

function drawMemeText(ctx: CanvasRenderingContext2D, text: string, W: number, y: number, fs: number, top: boolean, color: string) {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > W * 0.92 && line) {
        lines.push(line);
        line = word;
      } else line = test;
    }
    lines.push(line);
  }
  const lh = fs * 1.08;
  const startY = top ? y : y - lh * lines.length;
  lines.forEach((l, i) => {
    const ly = startY + i * lh;
    ctx.strokeText(l, W / 2, ly);
    ctx.fillStyle = color;
    ctx.fillText(l, W / 2, ly);
  });
}

export function MemeMaker() {
  const s = useSingle();
  const [top, setTop] = useState('When the tool');
  const [bottom, setBottom] = useState('runs in your browser');
  const [size, setSize] = useState(10);
  const [caps, setCaps] = useState(true);
  const [color, setColor] = useState('#ffffff');
  const img = s.img;
  useEffect(() => s.setOutputs([]), [top, bottom, size, caps, color]); // eslint-disable-line react-hooks/exhaustive-deps

  const render = (src: CanvasImageSource, W: number, H: number) => {
    const { canvas, ctx } = canvas2d(W, H);
    ctx.drawImage(src, 0, 0, W, H);
    const fs = (size / 100) * Math.min(W, H) * 1.0;
    ctx.font = `900 ${fs}px Impact, Haettenschweiler, 'Arial Narrow Bold', 'Arial Black', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2, fs / 7);
    ctx.strokeStyle = color.toLowerCase() === '#000000' ? '#ffffff' : '#000000';
    const t = (v: string) => (caps ? v.toUpperCase() : v);
    const m = Math.min(W, H) * 0.03;
    if (top.trim()) drawMemeText(ctx, t(top), W, m, fs, true, color);
    if (bottom.trim()) drawMemeText(ctx, t(bottom), W, H - m, fs, false, color);
    return canvas;
  };

  return (
    <>
      {!img ? (
        <ImageDrop multiple={false} label="Drop an image for your meme" onFiles={s.add} loading={s.loading} />
      ) : (
        <>
          <FileList images={s.images} multiple={false} onRemove={s.remove} onChange={s.clear} />
          <Options>
            <Row label="Top text">
              <TextField label="Top text" value={top} onChange={setTop} />
            </Row>
            <Row label="Bottom text">
              <TextField label="Bottom text" value={bottom} onChange={setBottom} />
            </Row>
            <Row label="Text size">
              <Range label="Text size" value={size} min={4} max={20} onChange={setSize} />
            </Row>
            <Row label="Style">
              <Check checked={caps} onChange={setCaps}>
                Capital letters
              </Check>
              <ColorField label="Text color" value={color} onChange={setColor} />
            </Row>
          </Options>
          <Preview
            deps={[img.id, top, bottom, size, caps, color]}
            render={() => {
              const p = previewSize(img.width, img.height, 720);
              return render(drawScaled(img.source, img.width, img.height, p.w, p.h), p.w, p.h);
            }}
          />
          {s.outputs.length ? (
            <Results outputs={s.outputs} zipName="meme.zip" />
          ) : (
            <div className="tool-actions centered">
              <button
                className="btn primary big"
                disabled={s.busy}
                onClick={() =>
                  s.make(async () => {
                    const c = render(img.source, img.width, img.height);
                    return { blob: await encode(c, 'jpeg', { quality: 0.92 }), name: outName(img, 'jpeg', '-meme'), width: c.width, height: c.height };
                  })
                }
              >
                {s.busy && <span className="spin" />} Download meme
              </button>
            </div>
          )}
          <Privacy />
        </>
      )}
    </>
  );
}

export { useSingle };
