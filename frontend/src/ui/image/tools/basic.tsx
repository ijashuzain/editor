// Resize, compress, convert, rotate and remove metadata: batch tools that share BatchTool.

import { useEffect, useState } from 'react';
import { FlipHorizontal2, FlipVertical2, RotateCcw, RotateCw, TriangleAlert } from 'lucide-react';
import { BatchTool, Check, ColorField, Num, Range, Row, Seg, previewSize } from '../Shell';
import type { Output } from '../Shell';
import { FORMATS, canEncode, canvas2d, drawScaled, encode, outName, sameFormat, toBlob, toCanvas } from '../../../image/io';
import type { LoadedImage, OutFormat } from '../../../image/io';
import { fitInside, rotatedSize } from '../../../image/pixels';
import { readMetadata, stripMetadata } from '../../../image/metadata';
import type { ExifSummary } from '../../../image/metadata';

/** Formats this browser can write, for the format pickers. */
function useEncodable(list: OutFormat[]) {
  const [ok, setOk] = useState<Set<OutFormat>>(new Set(list.filter((f) => f !== 'avif' && f !== 'webp')));
  useEffect(() => {
    Promise.all(list.map(async (f) => [f, await canEncode(f)] as const)).then((r) => setOk(new Set(r.filter(([, y]) => y).map(([f]) => f))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ok;
}

/* ---------- resize ---------- */

type ResizeMode = 'percent' | 'pixels';

export function ResizeImage() {
  const [mode, setMode] = useState<ResizeMode>('pixels');
  const [percent, setPercent] = useState(50);
  const [w, setW] = useState(1200);
  const [h, setH] = useState(1200);
  const [keep, setKeep] = useState(true);
  const [enlarge, setEnlarge] = useState(false);
  const [fmt, setFmt] = useState<'same' | OutFormat>('same');
  const ok = useEncodable(['jpeg', 'png', 'webp']);

  const size = (img: LoadedImage) => {
    if (mode === 'percent') return { w: Math.max(1, Math.round((img.width * percent) / 100)), h: Math.max(1, Math.round((img.height * percent) / 100)) };
    if (keep) return fitInside(img.width, img.height, w, h, enlarge || img.vector);
    return { w, h };
  };

  const run = async (img: LoadedImage): Promise<Output> => {
    const s = size(img);
    const c = img.vector ? (() => { const { canvas, ctx } = canvas2d(s.w, s.h); ctx.drawImage(img.source, 0, 0, s.w, s.h); return canvas; })() : drawScaled(img.source, img.width, img.height, s.w, s.h);
    const f = fmt === 'same' ? sameFormat(img) : fmt;
    return { blob: await encode(c, f, { quality: 0.92 }), name: outName(img, f, `-${s.w}x${s.h}`), width: s.w, height: s.h, before: img.file.size };
  };

  return (
    <BatchTool
      dropLabel="Drop images to resize"
      action="Resize"
      zipName="resized-images.zip"
      optionsKey={{ mode, percent, w, h, keep, enlarge, fmt }}
      run={run}
      previewCaption={(img) => {
        const s = size(img);
        return `${img.width} × ${img.height} → ${s.w} × ${s.h}`;
      }}
      preview={(img) => {
        const s = size(img);
        const p = previewSize(s.w, s.h, 640);
        return drawScaled(img.source, img.width, img.height, p.w, p.h);
      }}
      options={
        <>
          <Row label="Resize by">
            <Seg label="Resize by" value={mode} onChange={setMode} options={[{ id: 'pixels', label: 'Pixels' }, { id: 'percent', label: 'Percentage' }]} />
          </Row>
          {mode === 'percent' ? (
            <Row label="Size">
              <Range label="Percent" value={percent} min={5} max={200} step={5} onChange={setPercent} suffix="%" />
            </Row>
          ) : (
            <>
              <Row label="Width and height">
                <Num label="Width" value={w} onChange={setW} suffix="px" />
                <span className="muted">×</span>
                <Num label="Height" value={h} onChange={setH} suffix="px" />
              </Row>
              <Row label="">
                <Check checked={keep} onChange={setKeep}>
                  Keep the shape (fit inside this box)
                </Check>
                {keep && (
                  <Check checked={enlarge} onChange={setEnlarge}>
                    Make small images bigger
                  </Check>
                )}
              </Row>
            </>
          )}
          <Row label="Save as">
            <Seg
              label="Save as"
              value={fmt}
              onChange={setFmt}
              options={[{ id: 'same', label: 'Same format' }, { id: 'jpeg', label: 'JPG' }, { id: 'png', label: 'PNG' }, { id: 'webp', label: 'WebP', disabled: !ok.has('webp') }]}
            />
          </Row>
        </>
      }
    />
  );
}

/* ---------- compress ---------- */

const MAX_SIDES = [0, 3840, 2560, 1920, 1280, 800];

export function CompressImage() {
  const [quality, setQuality] = useState(75);
  const [fmt, setFmt] = useState<'auto' | 'same' | 'jpeg' | 'webp'>('auto');
  const [maxSide, setMaxSide] = useState(0);
  const ok = useEncodable(['webp', 'avif']);

  const run = async (img: LoadedImage): Promise<Output> => {
    const s = maxSide ? fitInside(img.width, img.height, maxSide, maxSide) : { w: img.width, h: img.height };
    const c = drawScaled(img.source, img.width, img.height, s.w, s.h);
    let f: OutFormat;
    if (fmt === 'same') f = sameFormat(img);
    else if (fmt === 'auto') {
      // JPG for photos, WebP when there is transparency (JPG can't keep it).
      const alpha = img.format === 'png' || img.format === 'webp' || img.format === 'avif' ? hasTransparency(c) : false;
      f = alpha ? (ok.has('webp') ? 'webp' : 'png') : img.format === 'webp' && ok.has('webp') ? 'webp' : 'jpeg';
    } else f = fmt;
    const blob = await encode(c, f, { quality: quality / 100 });
    const sameType = f === img.format && s.w === img.width && s.h === img.height;
    if (sameType && blob.size >= img.file.size) {
      return { blob: img.file, name: outName(img, f, '-compressed'), width: img.width, height: img.height, before: img.file.size, note: 'Already well compressed, kept as it was' };
    }
    return { blob, name: outName(img, f, '-compressed'), width: s.w, height: s.h, before: img.file.size };
  };

  return (
    <BatchTool
      dropLabel="Drop images to compress"
      action="Compress"
      zipName="compressed-images.zip"
      optionsKey={{ quality, fmt, maxSide }}
      run={run}
      options={
        <>
          <Row label="Quality" hint="75 keeps photos looking the same at a fraction of the size.">
            <Range label="Quality" value={quality} min={10} max={95} step={5} onChange={setQuality} />
          </Row>
          <Row label="Format">
            <Seg
              label="Format"
              value={fmt}
              onChange={setFmt}
              options={[
                { id: 'auto', label: 'Best for each' },
                { id: 'same', label: 'Keep format' },
                { id: 'jpeg', label: 'JPG' },
                { id: 'webp', label: 'WebP', disabled: !ok.has('webp') },
              ]}
            />
          </Row>
          <Row label="Largest side">
            <Seg label="Largest side" value={maxSide} onChange={setMaxSide} options={MAX_SIDES.map((s) => ({ id: s, label: s ? `${s}px` : 'Keep size' }))} />
          </Row>
          {fmt === 'same' && <p className="note">PNG is lossless, so “Keep format” only shrinks PNGs when you also make them smaller in size.</p>}
        </>
      }
    />
  );
}

function hasTransparency(c: HTMLCanvasElement) {
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < d.length; i += 16) if (d[i] < 250) return true;
  return false;
}

/* ---------- convert ---------- */

const CONVERT_TO: OutFormat[] = ['jpeg', 'png', 'webp', 'avif', 'bmp', 'ico'];

export function ConvertImage({ to: initial = 'jpeg' }: { to?: OutFormat }) {
  const [to, setTo] = useState<OutFormat>(initial);
  const [quality, setQuality] = useState(90);
  const [bg, setBg] = useState('#ffffff');
  const [svgScale, setSvgScale] = useState(1);
  const ok = useEncodable(CONVERT_TO);

  const run = async (img: LoadedImage): Promise<Output> => {
    const c = toCanvas(img, img.vector ? svgScale : 1);
    const blob = await encode(c, to, { quality: quality / 100, background: bg });
    return { blob, name: outName(img, to), width: c.width, height: c.height, before: img.file.size };
  };

  return (
    <BatchTool
      dropLabel={`Drop images to convert to ${FORMATS[to].label}`}
      action={`Convert to ${FORMATS[to].label}`}
      zipName={`converted-${FORMATS[to].ext}.zip`}
      optionsKey={{ to, quality, bg, svgScale }}
      run={run}
      options={
        <>
          <Row label="Convert to">
            <Seg label="Convert to" value={to} onChange={setTo} options={CONVERT_TO.map((f) => ({ id: f, label: FORMATS[f].label, disabled: !ok.has(f) }))} />
          </Row>
          {FORMATS[to].lossy && (
            <Row label="Quality">
              <Range label="Quality" value={quality} min={10} max={100} step={5} onChange={setQuality} />
            </Row>
          )}
          {!FORMATS[to].alpha && (
            <Row label="Background" hint={`${FORMATS[to].label} has no transparency, so see-through parts get this color.`}>
              <ColorField label="Background" value={bg} onChange={setBg} />
            </Row>
          )}
          <Row label="SVG size" hint="Only for SVG files, which can be drawn at any size.">
            <Seg label="SVG size" value={svgScale} onChange={setSvgScale} options={[1, 2, 4].map((s) => ({ id: s, label: `${s}×` }))} />
          </Row>
          {to === 'ico' && <p className="note">The icon holds sizes from 16 up to 256 pixels. For a full set of website icons, use the Favicon generator.</p>}
          {!ok.has('avif') && to !== 'avif' && <p className="note">AVIF needs a browser that can save it, such as Chrome.</p>}
        </>
      }
    />
  );
}

/* ---------- rotate and flip ---------- */

export function RotateImage() {
  const [angle, setAngle] = useState(0);
  const [flipX, setFlipX] = useState(false);
  const [flipY, setFlipY] = useState(false);
  const [bg, setBg] = useState<'transparent' | 'white' | 'black'>('transparent');

  const render = (img: LoadedImage, scale = 1) => {
    const w = img.width * scale;
    const h = img.height * scale;
    const s = rotatedSize(w, h, angle);
    const { canvas, ctx } = canvas2d(s.w, s.h);
    if (bg !== 'transparent' && angle % 90 !== 0) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, s.w, s.h);
    }
    ctx.translate(s.w / 2, s.h / 2);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    ctx.drawImage(img.source, -w / 2, -h / 2, w, h);
    return canvas;
  };

  const turn = (d: number) => setAngle((a) => {
    const n = (((a + d) % 360) + 540) % 360 - 180;
    return n === -180 ? 180 : n;
  });

  const run = async (img: LoadedImage): Promise<Output> => {
    const c = render(img);
    let f = sameFormat(img);
    if (angle % 90 !== 0 && bg === 'transparent' && f === 'jpeg') f = 'png'; // keep the new corners see-through
    return { blob: await encode(c, f, { quality: 0.95 }), name: outName(img, f, '-rotated'), width: c.width, height: c.height };
  };

  return (
    <BatchTool
      dropLabel="Drop images to rotate"
      action="Save"
      zipName="rotated-images.zip"
      optionsKey={{ angle, flipX, flipY, bg }}
      run={run}
      preview={(img) => render(img, previewSize(img.width, img.height, 520).k)}
      options={
        <>
          <Row label="Turn and flip">
            <button className="btn outline" onClick={() => turn(-90)}>
              <RotateCcw size={15} strokeWidth={1.5} /> Left
            </button>
            <button className="btn outline" onClick={() => turn(90)}>
              <RotateCw size={15} strokeWidth={1.5} /> Right
            </button>
            <button className="btn outline" aria-pressed={flipX} onClick={() => setFlipX((v) => !v)}>
              <FlipHorizontal2 size={15} strokeWidth={1.5} /> Flip across
            </button>
            <button className="btn outline" aria-pressed={flipY} onClick={() => setFlipY((v) => !v)}>
              <FlipVertical2 size={15} strokeWidth={1.5} /> Flip down
            </button>
          </Row>
          <Row label="Angle" hint="Straighten a photo with small angles.">
            <Range label="Angle" value={angle} min={-180} max={180} onChange={setAngle} suffix="°" />
          </Row>
          {angle % 90 !== 0 && (
            <Row label="New corners">
              <Seg label="New corners" value={bg} onChange={setBg} options={[{ id: 'transparent', label: 'See-through' }, { id: 'white', label: 'White' }, { id: 'black', label: 'Black' }]} />
            </Row>
          )}
        </>
      }
    />
  );
}

/* ---------- remove metadata ---------- */

function describe(m: ExifSummary) {
  const parts: string[] = [];
  if (m.gps) parts.push(`location ${m.gps.lat.toFixed(4)}, ${m.gps.lon.toFixed(4)}`);
  if (m.make || m.model) parts.push([m.make, m.model].filter(Boolean).join(' '));
  if (m.date) parts.push(`taken ${m.date.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3')}`);
  if (m.software) parts.push(m.software);
  return parts;
}

function MetaReport({ img, name }: { img: LoadedImage; name: string }) {
  const [meta, setMeta] = useState<ExifSummary | null>(null);
  useEffect(() => {
    img.file.arrayBuffer().then((b) => setMeta(readMetadata(new Uint8Array(b))));
  }, [img]);
  if (!meta) return null;
  const facts = describe(meta);
  return (
    <div className={`meta-report${meta.gps ? ' warn' : ''}`}>
      {meta.gps && <TriangleAlert size={16} strokeWidth={1.75} />}
      <div>
        <b>
          {name}: {meta.blocks.length ? `found ${meta.blocks.join(', ')}` : 'no hidden data found'}
        </b>
        {facts.length > 0 && <span>{facts.join(' · ')}</span>}
      </div>
    </div>
  );
}

export function RemoveMetadata() {
  const run = async (img: LoadedImage): Promise<Output> => {
    const bytes = new Uint8Array(await img.file.arrayBuffer());
    const clean = img.format === 'jpeg' || img.format === 'png' || img.format === 'webp' ? stripMetadata(bytes) : null;
    if (clean) return { blob: new Blob([clean], { type: img.file.type || FORMATS[img.format!].mime }), name: `${img.base}-clean.${FORMATS[img.format!].ext}`, before: img.file.size, width: img.width, height: img.height };
    // Other formats: saving a fresh copy drops everything but the pixels.
    const f = sameFormat(img) === 'avif' ? 'avif' : 'png';
    const c = toCanvas(img);
    const blob = f === 'avif' ? await encode(c, 'avif', { quality: 0.92 }).catch(() => toBlob(c, 'image/png')) : await toBlob(c, 'image/png');
    const ext = blob.type === 'image/avif' ? 'avif' : 'png';
    return { blob, name: `${img.base}-clean.${ext}`, before: img.file.size, width: img.width, height: img.height, note: `Saved as a new ${ext.toUpperCase()}` };
  };
  return (
    <BatchTool
      dropLabel="Drop photos to clean"
      action="Remove data from"
      zipName="clean-images.zip"
      optionsKey={{}}
      run={run}
      notice={(images) => (
        <div className="meta-list">
          {images.map((img) => (
            <MetaReport key={img.id} name={img.file.name} img={img} />
          ))}
        </div>
      )}
      privacy="Your photos never leave your device. JPG, PNG and WebP are cleaned without re-saving, so quality is unchanged."
    />
  );
}

