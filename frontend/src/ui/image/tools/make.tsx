// Image to PDF, collage, favicon generator, split, color picker and background removal.

import { useEffect, useRef, useState } from 'react';
import { Copy, FileDown, Pipette, Scissors } from 'lucide-react';
import { useEditor } from '../../../store';
import { BatchTool, ColorField, FileList, ImageDrop, Num, Options, Preview, Privacy, Range, Results, Row, Seg, downloadBlob, previewSize, useImages } from '../Shell';
import type { Output } from '../Shell';
import { useSingle } from './edit';
import { canvas2d, drawScaled, encode, outName, roundRectPath, sameFormat, squareIcon, toBlob, toCanvas } from '../../../image/io';
import type { LoadedImage } from '../../../image/io';
import { buildIco } from '../../../image/ico';
import { zip } from '../../../image/zip';
import { coverCrop, gridTiles, palette, toHex, toHsl } from '../../../image/pixels';
import type { RGB } from '../../../image/pixels';
import { MODEL } from '../../../image/mask';

/* ---------- image to PDF ---------- */

const PAGE_SIZES = { fit: null, a4: [595.28, 841.89], letter: [612, 792] } as const;

export function ImagesToPdf() {
  const files = useImages(true);
  const [size, setSize] = useState<keyof typeof PAGE_SIZES>('a4');
  const [orient, setOrient] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [margin, setMargin] = useState(24);
  const [outputs, setOutputs] = useState<Output[]>([]);
  const [busy, setBusy] = useState(false);
  const toast = useEditor((s) => s.toast);
  useEffect(() => setOutputs([]), [files.images, size, orient, margin]);

  const make = async () => {
    setBusy(true);
    try {
      const { PDFDocument } = await import('pdf-lib');
      const pdf = await PDFDocument.create();
      for (const img of files.images) {
        // JPGs go in as they are; everything else as PNG (keeps transparency and sharp edges).
        const bytes =
          img.format === 'jpeg' && !img.vector
            ? new Uint8Array(await img.file.arrayBuffer())
            : new Uint8Array(await (await toBlob(toCanvas(img), 'image/png')).arrayBuffer());
        const embedded = img.format === 'jpeg' && !img.vector ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes);
        const iw = img.width * 0.75; // 96 dpi pixels to points
        const ih = img.height * 0.75;
        let pw: number;
        let ph: number;
        const preset = PAGE_SIZES[size];
        if (!preset) {
          pw = iw + margin * 2;
          ph = ih + margin * 2;
        } else {
          const landscape = orient === 'landscape' || (orient === 'auto' && img.width > img.height);
          [pw, ph] = landscape ? [preset[1], preset[0]] : [preset[0], preset[1]];
        }
        const page = pdf.addPage([pw, ph]);
        const k = Math.min((pw - margin * 2) / iw, (ph - margin * 2) / ih, preset ? Infinity : 1);
        const w = iw * k;
        const h = ih * k;
        page.drawImage(embedded, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
      }
      pdf.setProducer('editor');
      const bytes = await pdf.save();
      const out = { blob: new Blob([bytes], { type: 'application/pdf' }), name: files.images.length === 1 ? `${files.images[0].base}.pdf` : 'images.pdf' };
      setOutputs([out]);
      downloadBlob(out.name, out.blob);
    } catch (e) {
      toast(`Could not make the PDF: ${(e as Error).message}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {!files.images.length ? (
        <ImageDrop multiple label="Drop images to turn into a PDF" onFiles={files.add} loading={files.loading} />
      ) : (
        <>
          <FileList images={files.images} multiple onRemove={files.remove} onMove={files.move} onAdd={files.add} />
          <Options>
            <Row label="Page size">
              <Seg label="Page size" value={size} onChange={setSize} options={[{ id: 'a4', label: 'A4' }, { id: 'letter', label: 'Letter' }, { id: 'fit', label: 'Same as image' }]} />
            </Row>
            {size !== 'fit' && (
              <Row label="Orientation">
                <Seg label="Orientation" value={orient} onChange={setOrient} options={[{ id: 'auto', label: 'Match each image' }, { id: 'portrait', label: 'Portrait' }, { id: 'landscape', label: 'Landscape' }]} />
              </Row>
            )}
            <Row label="Margin">
              <Seg label="Margin" value={margin} onChange={setMargin} options={[{ id: 0, label: 'None' }, { id: 24, label: 'Small' }, { id: 56, label: 'Large' }]} />
            </Row>
          </Options>
          {outputs.length ? (
            <Results outputs={outputs} zipName="images.zip" />
          ) : (
            <div className="tool-actions centered">
              <button className="btn primary big" disabled={busy} onClick={make}>
                {busy ? <span className="spin" /> : <FileDown size={15} strokeWidth={1.75} />} Make PDF · {files.images.length} {files.images.length === 1 ? 'page' : 'pages'}
              </button>
            </div>
          )}
          <Privacy />
        </>
      )}
    </>
  );
}

/* ---------- collage ---------- */

type Layout = 'grid' | 'row' | 'column';

export function CollageMaker() {
  const files = useImages(true);
  const [layout, setLayout] = useState<Layout>('grid');
  const [cols, setCols] = useState(2);
  const [cell, setCell] = useState<'1' | '4:3' | '3:4' | '16:9'>('1');
  const [gap, setGap] = useState(2);
  const [radius, setRadius] = useState(0);
  const [bg, setBg] = useState('#ffffff');
  const [width, setWidth] = useState(2000);
  const [outputs, setOutputs] = useState<Output[]>([]);
  const [busy, setBusy] = useState(false);
  const imgs = files.images;
  useEffect(() => setOutputs([]), [imgs, layout, cols, cell, gap, radius, bg, width]);

  const render = (W: number) => {
    const n = imgs.length;
    const g = Math.round((gap / 100) * W);
    const tiles: { img: LoadedImage; x: number; y: number; w: number; h: number; crop?: { x: number; y: number; w: number; h: number } }[] = [];
    let H: number;
    if (layout === 'grid') {
      const c = Math.min(cols, n);
      const rows = Math.ceil(n / c);
      const [aw, ah] = cell === '1' ? [1, 1] : cell.split(':').map(Number);
      const tw = (W - g * (c + 1)) / c;
      const th = (tw * ah) / aw;
      H = Math.round(rows * th + g * (rows + 1));
      imgs.forEach((img, i) => {
        const r = Math.floor(i / c);
        const inRow = Math.min(c, n - r * c);
        const offset = ((c - inRow) * (tw + g)) / 2; // centre a short last row
        tiles.push({ img, x: g + offset + (i % c) * (tw + g), y: g + r * (th + g), w: tw, h: th, crop: coverCrop(img.width, img.height, tw / th) });
      });
    } else if (layout === 'row') {
      // Same height, widths follow each image's shape.
      const sumAspect = imgs.reduce((s, i) => s + i.width / i.height, 0);
      const th = (W - g * (n + 1)) / sumAspect;
      H = Math.round(th + g * 2);
      let x = g;
      for (const img of imgs) {
        const tw = (th * img.width) / img.height;
        tiles.push({ img, x, y: g, w: tw, h: th });
        x += tw + g;
      }
    } else {
      const tw = W - g * 2;
      let y = g;
      for (const img of imgs) {
        const th = (tw * img.height) / img.width;
        tiles.push({ img, x: g, y, w: tw, h: th });
        y += th + g;
      }
      H = Math.round(y);
    }
    const { canvas, ctx } = canvas2d(W, H);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    for (const t of tiles) {
      const c = t.crop ?? { x: 0, y: 0, w: t.img.width, h: t.img.height };
      const scaled = drawScaled(t.img.source, t.img.width, t.img.height, Math.max(1, Math.round(t.w)), Math.max(1, Math.round(t.h)), c);
      ctx.save();
      roundRectPath(ctx, t.x, t.y, t.w, t.h, (radius / 100) * Math.min(t.w, t.h));
      ctx.clip();
      ctx.drawImage(scaled, t.x, t.y, t.w, t.h);
      ctx.restore();
    }
    return canvas;
  };

  const make = async () => {
    setBusy(true);
    await new Promise((r) => setTimeout(r, 30));
    try {
      const c = render(width);
      const blob = await encode(c, 'jpeg', { quality: 0.92 });
      const out = { blob, name: 'collage.jpg', width: c.width, height: c.height };
      setOutputs([out]);
      downloadBlob(out.name, out.blob);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {!imgs.length ? (
        <ImageDrop multiple label="Drop 2 or more images" onFiles={files.add} loading={files.loading} />
      ) : (
        <>
          <FileList images={imgs} multiple onRemove={files.remove} onMove={files.move} onAdd={files.add} />
          <Options>
            <Row label="Layout">
              <Seg label="Layout" value={layout} onChange={setLayout} options={[{ id: 'grid', label: 'Grid' }, { id: 'row', label: 'Side by side' }, { id: 'column', label: 'Stacked' }]} />
            </Row>
            {layout === 'grid' && (
              <>
                <Row label="Columns">
                  <Seg label="Columns" value={cols} onChange={setCols} options={[1, 2, 3, 4, 5].map((n) => ({ id: n, label: String(n) }))} />
                </Row>
                <Row label="Tile shape">
                  <Seg label="Tile shape" value={cell} onChange={setCell} options={[{ id: '1', label: 'Square' }, { id: '4:3', label: '4:3' }, { id: '3:4', label: '3:4' }, { id: '16:9', label: '16:9' }]} />
                </Row>
              </>
            )}
            <Row label="Spacing">
              <Range label="Spacing" value={gap} min={0} max={8} step={0.5} onChange={setGap} suffix="%" />
            </Row>
            <Row label="Rounded tiles">
              <Range label="Rounded tiles" value={radius} min={0} max={50} onChange={setRadius} suffix="%" />
            </Row>
            <Row label="Background">
              <ColorField label="Background" value={bg} onChange={setBg} />
            </Row>
            <Row label="Width">
              <Seg label="Width" value={width} onChange={setWidth} options={[1080, 2000, 3000, 4000].map((w) => ({ id: w, label: `${w}px` }))} />
            </Row>
          </Options>
          {imgs.length > 0 && <Preview deps={[imgs.map((i) => i.id).join(), layout, cols, cell, gap, radius, bg]} render={() => render(720)} />}
          {outputs.length ? (
            <Results outputs={outputs} zipName="collage.zip" />
          ) : (
            <div className="tool-actions centered">
              <button className="btn primary big" disabled={busy || imgs.length < 2} onClick={make}>
                {busy && <span className="spin" />} Download collage
              </button>
            </div>
          )}
          {imgs.length < 2 && <p className="note tool-note">Add at least one more image.</p>}
          <Privacy />
        </>
      )}
    </>
  );
}

/* ---------- favicon ---------- */

const FAV_PNGS: [string, number][] = [
  ['favicon-16x16.png', 16],
  ['favicon-32x32.png', 32],
  ['apple-touch-icon.png', 180],
  ['android-chrome-192x192.png', 192],
  ['android-chrome-512x512.png', 512],
];

export const FAVICON_HTML = `<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">`;

export function FaviconGenerator() {
  const s = useSingle();
  const [padding, setPadding] = useState(0);
  const [bg, setBg] = useState<'none' | 'color'>('none');
  const [bgColor, setBgColor] = useState('#2383e2');
  const [radius, setRadius] = useState(20);
  const [name, setName] = useState('My site');
  const toast = useEditor((st) => st.toast);
  const img = s.img;
  useEffect(() => s.setOutputs([]), [padding, bg, bgColor, radius, name]); // eslint-disable-line react-hooks/exhaustive-deps

  const icon = (size: number, opaque = false) => {
    const src = img!.vector ? toCanvas(img!, Math.max(1, 512 / Math.max(img!.width, img!.height))) : toCanvas(img!);
    // iPhone home screen icons can't be see-through: give them a white background if none is set.
    const fill = bg === 'color' ? bgColor : opaque ? '#ffffff' : undefined;
    return squareIcon(src, size, padding, fill, bg === 'color' ? radius : 0);
  };

  const make = () =>
    s.make(async () => {
      const png = async (c: HTMLCanvasElement) => new Uint8Array(await (await toBlob(c, 'image/png')).arrayBuffer());
      const ico = buildIco(await Promise.all([16, 32, 48].map(async (size) => ({ size, png: await png(icon(size)) }))));
      const entries = [{ name: 'favicon.ico', data: ico }];
      for (const [file, size] of FAV_PNGS) entries.push({ name: file, data: await png(icon(size, file.startsWith('apple'))) });
      const manifest = {
        name,
        short_name: name,
        icons: [
          { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
        theme_color: bg === 'color' ? bgColor : '#ffffff',
        background_color: '#ffffff',
        display: 'standalone',
      };
      entries.push({ name: 'site.webmanifest', data: new TextEncoder().encode(JSON.stringify(manifest, null, 2)) });
      entries.push({ name: 'how-to-use.html', data: new TextEncoder().encode(`<!-- Copy these into the <head> of your pages -->\n${FAVICON_HTML}\n`) });
      return { blob: new Blob([zip(entries)], { type: 'application/zip' }), name: 'favicon.zip', note: '8 files: favicon.ico, PNG icons, site.webmanifest and how-to-use.html' };
    });

  return (
    <>
      {!img ? (
        <ImageDrop multiple={false} label="Drop a logo or image" onFiles={s.add} loading={s.loading} />
      ) : (
        <>
          <FileList images={s.images} multiple={false} onRemove={s.remove} onChange={s.clear} />
          <Options>
            <Row label="Background">
              <Seg label="Background" value={bg} onChange={setBg} options={[{ id: 'none', label: 'See-through' }, { id: 'color', label: 'Color' }]} />
              {bg === 'color' && <ColorField label="Background color" value={bgColor} onChange={setBgColor} />}
            </Row>
            {bg === 'color' && (
              <Row label="Rounded">
                <Range label="Rounded" value={radius} min={0} max={100} step={5} onChange={setRadius} suffix="%" />
              </Row>
            )}
            <Row label="Space around">
              <Range label="Space around" value={padding} min={0} max={30} onChange={setPadding} suffix="%" />
            </Row>
            <Row label="Site name" hint="Used in site.webmanifest for phones' home screens.">
              <input className="text-field" aria-label="Site name" value={name} onChange={(e) => setName(e.target.value)} />
            </Row>
          </Options>
          <Preview
            deps={[img.id, padding, bg, bgColor, radius]}
            caption="512, 180, 32 and 16 pixels"
            render={() => {
              const { canvas, ctx } = canvas2d(512 + 180 + 32 + 16 + 72, 512);
              let x = 0;
              for (const size of [512, 180, 32, 16]) {
                ctx.drawImage(icon(size, size === 180), x, 512 - size);
                x += size + 24;
              }
              return canvas;
            }}
          />
          {s.outputs.length ? (
            <>
              <Results outputs={s.outputs} zipName="favicon.zip" />
              <div className="code-block">
                <div className="code-head">
                  <span className="muted">Add to your page’s &lt;head&gt;</span>
                  <button
                    className="btn"
                    onClick={() => navigator.clipboard.writeText(FAVICON_HTML).then(() => toast('Copied.', 'ok'))}
                  >
                    <Copy size={14} strokeWidth={1.5} /> Copy
                  </button>
                </div>
                <pre>{FAVICON_HTML}</pre>
              </div>
            </>
          ) : (
            <div className="tool-actions centered">
              <button className="btn primary big" disabled={s.busy} onClick={make}>
                {s.busy && <span className="spin" />} Download favicon package
              </button>
            </div>
          )}
          <Privacy />
        </>
      )}
    </>
  );
}

/* ---------- split ---------- */

export function SplitImage() {
  const s = useSingle();
  const [rows, setRows] = useState(1);
  const [cols, setCols] = useState(3);
  const img = s.img;
  useEffect(() => s.setOutputs([]), [rows, cols]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {!img ? (
        <ImageDrop multiple={false} label="Drop an image to split" onFiles={s.add} loading={s.loading} />
      ) : (
        <>
          <FileList images={s.images} multiple={false} onRemove={s.remove} onChange={s.clear} />
          <Options>
            <Row label="Grid" hint="1 × 3 makes a panorama for an Instagram carousel; 3 × 3 makes a profile grid.">
              <Num label="Rows" value={rows} min={1} max={10} onChange={setRows} suffix="rows" />
              <span className="muted">×</span>
              <Num label="Columns" value={cols} min={1} max={10} onChange={setCols} suffix="columns" />
            </Row>
          </Options>
          <Preview
            deps={[img.id, rows, cols]}
            caption={`${rows * cols} pieces of about ${Math.round(img.width / cols)} × ${Math.round(img.height / rows)}`}
            render={() => {
              const p = previewSize(img.width, img.height, 720);
              const c = drawScaled(img.source, img.width, img.height, p.w, p.h);
              const ctx = c.getContext('2d')!;
              ctx.strokeStyle = 'rgba(255,255,255,0.9)';
              ctx.lineWidth = 2;
              ctx.setLineDash([6, 4]);
              for (const t of gridTiles(p.w, p.h, rows, cols)) ctx.strokeRect(t.x, t.y, t.w, t.h);
              return c;
            }}
          />
          {s.outputs.length ? (
            <Results outputs={s.outputs} zipName={`${img.base}-pieces.zip`} />
          ) : (
            <div className="tool-actions centered">
              <button
                className="btn primary big"
                disabled={s.busy || rows * cols < 2}
                onClick={() =>
                  s.make(async () => {
                    const f = sameFormat(img);
                    const out: Output[] = [];
                    const tiles = gridTiles(img.width, img.height, rows, cols);
                    for (let i = 0; i < tiles.length; i++) {
                      const t = tiles[i];
                      const { canvas, ctx } = canvas2d(t.w, t.h);
                      ctx.drawImage(img.source, t.x, t.y, t.w, t.h, 0, 0, t.w, t.h);
                      const r = Math.floor(i / cols) + 1;
                      const c = (i % cols) + 1;
                      out.push({ blob: await encode(canvas, f, { quality: 0.95 }), name: outName(img, f, `-${r}-${c}`), width: t.w, height: t.h });
                    }
                    return out;
                  })
                }
              >
                {s.busy ? <span className="spin" /> : <Scissors size={15} strokeWidth={1.75} />} Split into {rows * cols} pieces
              </button>
            </div>
          )}
          <Privacy />
        </>
      )}
    </>
  );
}

/* ---------- color picker ---------- */

function ColorChip({ rgb, onCopy }: { rgb: RGB; onCopy: (s: string) => void }) {
  const hex = toHex(rgb);
  const [h, sat, l] = toHsl(rgb);
  return (
    <div className="chip">
      <span className="chip-swatch" style={{ background: hex }} />
      <div className="chip-values">
        {[hex, `rgb(${rgb.join(', ')})`, `hsl(${h}, ${sat}%, ${l}%)`].map((v) => (
          <button key={v} className="btn mono" title="Copy" onClick={() => onCopy(v)}>
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ColorPicker() {
  const s = useSingle();
  const toast = useEditor((st) => st.toast);
  const [picked, setPicked] = useState<RGB[]>([]);
  const [hover, setHover] = useState<RGB | null>(null);
  const [colors, setColors] = useState<{ color: RGB; share: number }[]>([]);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const img = s.img;

  useEffect(() => {
    if (!img || !host.current) return;
    const p = previewSize(img.width, img.height, 1400);
    const c = drawScaled(img.source, img.width, img.height, p.w, p.h);
    canvas.current = c;
    host.current.replaceChildren(c);
    const small = drawScaled(img.source, img.width, img.height, Math.max(1, Math.round(p.w / 4)), Math.max(1, Math.round(p.h / 4)));
    setColors(palette(small.getContext('2d')!.getImageData(0, 0, small.width, small.height).data, 8));
    setPicked([]);
  }, [img]);

  const at = (e: React.PointerEvent): RGB | null => {
    const c = canvas.current;
    if (!c) return null;
    const b = c.getBoundingClientRect();
    const x = Math.floor(((e.clientX - b.left) / b.width) * c.width);
    const y = Math.floor(((e.clientY - b.top) / b.height) * c.height);
    if (x < 0 || y < 0 || x >= c.width || y >= c.height) return null;
    const d = c.getContext('2d')!.getImageData(x, y, 1, 1).data;
    return [d[0], d[1], d[2]];
  };
  const copy = (v: string) => navigator.clipboard.writeText(v).then(() => toast(`Copied ${v}`, 'ok'));
  const eyeDropper = typeof window !== 'undefined' && 'EyeDropper' in window;

  return (
    <>
      {!img ? (
        <ImageDrop multiple={false} label="Drop an image to pick colors from" onFiles={s.add} loading={s.loading} />
      ) : (
        <>
          <FileList images={s.images} multiple={false} onRemove={s.remove} onChange={s.clear} />
          <div className="img-preview">
            <div
              className="img-stage checker pick-stage"
              ref={host}
              onPointerMove={(e) => setHover(at(e))}
              onPointerLeave={() => setHover(null)}
              onClick={(e) => {
                const c = at(e as unknown as React.PointerEvent);
                if (c) setPicked((p) => [c, ...p.filter((x) => toHex(x) !== toHex(c))].slice(0, 12));
              }}
            />
            <figcaption className="muted">
              {hover ? (
                <>
                  <span className="chip-swatch small" style={{ background: toHex(hover) }} /> {toHex(hover)} · click to keep it
                </>
              ) : (
                'Point at the image and click to pick a color.'
              )}
            </figcaption>
          </div>
          {eyeDropper && (
            <div className="tool-actions centered">
              <button
                className="btn outline"
                onClick={async () => {
                  try {
                    const r = await new (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper().open();
                    const hex = r.sRGBHex.startsWith('#') ? r.sRGBHex : '#000000';
                    const rgb: RGB = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
                    setPicked((p) => [rgb, ...p].slice(0, 12));
                  } catch {
                    /* cancelled */
                  }
                }}
              >
                <Pipette size={15} strokeWidth={1.5} /> Pick from anywhere on screen
              </button>
            </div>
          )}
          {picked.length > 0 && (
            <section className="colors">
              <h3>Picked</h3>
              {picked.map((c, i) => (
                <ColorChip key={i} rgb={c} onCopy={copy} />
              ))}
            </section>
          )}
          <section className="colors">
            <h3>Main colors in this image</h3>
            <div className="palette-bar">
              {colors.map((c, i) => (
                <button key={i} title={toHex(c.color)} style={{ background: toHex(c.color), flexGrow: Math.max(0.4, c.share * 10) }} onClick={() => copy(toHex(c.color))} />
              ))}
            </div>
            {colors.map((c, i) => (
              <ColorChip key={i} rgb={c.color} onCopy={copy} />
            ))}
          </section>
          <Privacy />
        </>
      )}
    </>
  );
}

/* ---------- remove background ---------- */

export function RemoveBackground() {
  const [loaded, setLoaded] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [bg, setBg] = useState<'transparent' | 'white' | 'color'>('transparent');
  const [color, setColor] = useState('#2383e2');
  const cutouts = useRef(new Map<string, HTMLCanvasElement>());
  const toast = useEditor((st) => st.toast);

  const ensureModel = async () => {
    if (loaded === 'ready') return;
    setLoaded('loading');
    try {
      const { loadModel } = await import('../../../image/bgremove');
      await loadModel((l, t) => setProgress(Math.round((l / t) * 100)));
      setLoaded('ready');
    } catch (e) {
      setLoaded('error');
      toast((e as Error).message, 'error');
      throw e;
    }
  };

  const cut = async (img: LoadedImage) => {
    const hit = cutouts.current.get(img.id);
    if (hit) return hit;
    await ensureModel();
    const { removeBackground } = await import('../../../image/bgremove');
    const c = await removeBackground(img.source, img.width, img.height);
    cutouts.current.set(img.id, c);
    return c;
  };

  const compose = (c: HTMLCanvasElement) => {
    if (bg === 'transparent') return c;
    const { canvas, ctx } = canvas2d(c.width, c.height);
    ctx.fillStyle = bg === 'white' ? '#ffffff' : color;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(c, 0, 0);
    return canvas;
  };

  return (
    <BatchTool
      dropLabel="Drop photos to remove the background"
      action="Remove background from"
      zipName="no-background.zip"
      optionsKey={{ bg, color }}
      notice={
        loaded === 'loading' ? (
          <div className="tool-progress">
            <p className="busy">
              <span className="spin" /> Getting the background remover ready · {progress}% of {Math.round(MODEL.bytes / 1048576)} MB (first time only)
            </p>
            <div className="bar">
              <span style={{ width: `${progress}%` }} />
            </div>
          </div>
        ) : null
      }
      run={async (img) => {
        const c = compose(await cut(img));
        const f = bg === 'transparent' ? 'png' : sameFormat(img) === 'png' ? 'png' : 'jpeg';
        return { blob: await encode(c, f, { quality: 0.93 }), name: outName(img, f, '-no-bg'), width: c.width, height: c.height };
      }}
      preview={async (img) => {
        const c = compose(await cut(img));
        const p = previewSize(c.width, c.height, 720);
        return drawScaled(c, c.width, c.height, p.w, p.h);
      }}
      previewCaption={() => (loaded === 'ready' ? 'Preview' : 'The first image takes a few seconds')}
      options={
        <Row label="Background">
          <Seg label="Background" value={bg} onChange={setBg} options={[{ id: 'transparent', label: 'See-through (PNG)' }, { id: 'white', label: 'White' }, { id: 'color', label: 'Color' }]} />
          {bg === 'color' && <ColorField label="Background color" value={color} onChange={setColor} />}
        </Row>
      }
      privacy="Your photos never leave your device. The background remover runs in your browser and is downloaded once."
    />
  );
}

