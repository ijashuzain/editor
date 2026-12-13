// Opening, drawing and saving images in the browser. Decoders for HEIC and TIFF
// are loaded only when such a file is opened.

import { buildBmp, buildIco } from './ico';
import { hasAlpha } from './pixels';

export type OutFormat = 'jpeg' | 'png' | 'webp' | 'avif' | 'bmp' | 'ico';

export const FORMATS: Record<OutFormat, { label: string; mime: string; ext: string; lossy: boolean; alpha: boolean }> = {
  jpeg: { label: 'JPG', mime: 'image/jpeg', ext: 'jpg', lossy: true, alpha: false },
  png: { label: 'PNG', mime: 'image/png', ext: 'png', lossy: false, alpha: true },
  webp: { label: 'WebP', mime: 'image/webp', ext: 'webp', lossy: true, alpha: true },
  avif: { label: 'AVIF', mime: 'image/avif', ext: 'avif', lossy: true, alpha: true },
  bmp: { label: 'BMP', mime: 'image/bmp', ext: 'bmp', lossy: false, alpha: false },
  ico: { label: 'ICO', mime: 'image/x-icon', ext: 'ico', lossy: false, alpha: true },
};

/** What the file chooser offers. */
export const IMAGE_ACCEPT = 'image/*,.heic,.heif,.avif,.tif,.tiff,.svg,.bmp,.ico';

export interface LoadedImage {
  id: string;
  file: File;
  /** File name without its extension. */
  base: string;
  /** The input format, as an OutFormat when it is one we can also write. */
  format: OutFormat | null;
  source: CanvasImageSource;
  width: number;
  height: number;
  /** A URL the browser can show (the file itself, or a converted copy for HEIC and TIFF). */
  url: string;
  /** SVGs can be drawn at any size. */
  vector: boolean;
}

let counter = 0;
const uid = () => `img${Date.now().toString(36)}${(counter++).toString(36)}`;

export const baseName = (name: string) => name.replace(/\.[^./]+$/, '') || 'image';
const ext = (name: string) => (name.match(/\.([^./]+)$/)?.[1] ?? '').toLowerCase();

export function inputFormat(file: File): OutFormat | null {
  const e = ext(file.name);
  const t = file.type;
  if (t === 'image/jpeg' || e === 'jpg' || e === 'jpeg') return 'jpeg';
  if (t === 'image/png' || e === 'png') return 'png';
  if (t === 'image/webp' || e === 'webp') return 'webp';
  if (t === 'image/avif' || e === 'avif') return 'avif';
  if (t === 'image/bmp' || e === 'bmp') return 'bmp';
  if (t === 'image/x-icon' || t === 'image/vnd.microsoft.icon' || e === 'ico') return 'ico';
  return null;
}

export const isHeic = (f: File) => /^image\/hei[cf]/.test(f.type) || ['heic', 'heif'].includes(ext(f.name));
export const isTiff = (f: File) => f.type === 'image/tiff' || ['tif', 'tiff'].includes(ext(f.name));
export const isSvg = (f: File) => f.type === 'image/svg+xml' || ext(f.name) === 'svg';
export const isImageFile = (f: File) => f.type.startsWith('image/') || isHeic(f) || isTiff(f) || ['svg', 'avif', 'bmp', 'ico', 'jfif'].includes(ext(f.name));

export function canvas2d(w: number, h: number, readBack = false) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  const ctx = canvas.getContext('2d', readBack ? { willReadFrequently: true } : undefined)!;
  ctx.imageSmoothingQuality = 'high';
  return { canvas, ctx };
}

function loadElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('This image could not be opened.'));
    img.src = url;
  });
}

async function canvasUrl(c: HTMLCanvasElement) {
  return URL.createObjectURL(await toBlob(c, 'image/jpeg', 0.85));
}

/** Open an image file. Throws a readable error if the browser can't decode it. */
export async function loadImage(file: File): Promise<LoadedImage> {
  const base = baseName(file.name);
  const common = { id: uid(), file, base, format: inputFormat(file), vector: false };

  if (isSvg(file)) {
    const url = URL.createObjectURL(file);
    const img = await loadElement(url);
    let w = img.naturalWidth;
    let h = img.naturalHeight;
    if (!w || !h) {
      // SVGs without a size: use the viewBox's shape at 1024 pixels wide.
      const vb = (await file.text()).match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
      const ratio = vb ? Number(vb[2]) / Number(vb[1]) : 1;
      w = 1024;
      h = Math.round(1024 * (ratio || 1));
    }
    return { ...common, source: img, width: w, height: h, url, vector: true };
  }

  if (isTiff(file)) {
    const UTIF = (await import('utif')).default;
    const buf = await file.arrayBuffer();
    const ifds = UTIF.decode(buf);
    const page = ifds.find((i: { width?: number; t256?: number[] }) => i.t256) ?? ifds[0];
    if (!page) throw new Error('This TIFF has no image in it.');
    UTIF.decodeImage(buf, page);
    const rgba = UTIF.toRGBA8(page);
    const { canvas, ctx } = canvas2d(page.width, page.height);
    ctx.putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer), page.width, page.height), 0, 0);
    return { ...common, source: canvas, width: canvas.width, height: canvas.height, url: await canvasUrl(canvas) };
  }

  try {
    const bmp = await createImageBitmap(file);
    const url = URL.createObjectURL(file);
    return { ...common, source: bmp, width: bmp.width, height: bmp.height, url };
  } catch (e) {
    if (isHeic(file)) {
      const heic2any = (await import('heic2any')).default;
      const out = await heic2any({ blob: file, toType: 'image/png' });
      const blob = Array.isArray(out) ? out[0] : out;
      const bmp = await createImageBitmap(blob);
      return { ...common, source: bmp, width: bmp.width, height: bmp.height, url: URL.createObjectURL(blob) };
    }
    // Some formats (e.g. ICO in a few browsers) only decode through <img>.
    try {
      const url = URL.createObjectURL(file);
      const img = await loadElement(url);
      return { ...common, source: img, width: img.naturalWidth, height: img.naturalHeight, url };
    } catch {
      throw new Error(`${file.name} could not be opened. ${(e as Error).message ? 'Your browser does not support this format.' : ''}`.trim());
    }
  }
}

export function releaseImage(img: LoadedImage) {
  URL.revokeObjectURL(img.url);
  if ('close' in img.source && typeof img.source.close === 'function') img.source.close();
}

/**
 * Draw an image at a new size with good quality. Large reductions are done in halving
 * steps, which avoids the jagged look of a single big downscale.
 */
export function drawScaled(src: CanvasImageSource, sw: number, sh: number, w: number, h: number, crop?: { x: number; y: number; w: number; h: number }): HTMLCanvasElement {
  let cur: CanvasImageSource = src;
  let cx = crop?.x ?? 0;
  let cy = crop?.y ?? 0;
  let cw = crop?.w ?? sw;
  let ch = crop?.h ?? sh;
  while (cw / 2 >= w && ch / 2 >= h && cw > 2 && ch > 2) {
    const step = canvas2d(Math.round(cw / 2), Math.round(ch / 2));
    step.ctx.drawImage(cur, cx, cy, cw, ch, 0, 0, step.canvas.width, step.canvas.height);
    cur = step.canvas;
    cx = 0;
    cy = 0;
    cw = step.canvas.width;
    ch = step.canvas.height;
  }
  const out = canvas2d(w, h);
  out.ctx.drawImage(cur, cx, cy, cw, ch, 0, 0, out.canvas.width, out.canvas.height);
  return out.canvas;
}

/** The whole image on a canvas at its own size (or `scale` times it, for SVGs). */
export function toCanvas(img: LoadedImage, scale = 1): HTMLCanvasElement {
  const { canvas, ctx } = canvas2d(img.width * scale, img.height * scale, true);
  ctx.drawImage(img.source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function toBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Your browser could not save this image.'))), mime, quality),
  );
}

const support = new Map<string, Promise<boolean>>();

/** Whether this browser can write a format (AVIF and WebP vary by browser). */
export function canEncode(f: OutFormat): Promise<boolean> {
  if (f === 'jpeg' || f === 'png' || f === 'bmp' || f === 'ico') return Promise.resolve(true);
  const mime = FORMATS[f].mime;
  if (!support.has(mime)) {
    const { canvas } = canvas2d(2, 2);
    support.set(
      mime,
      new Promise((resolve) => canvas.toBlob((b) => resolve(!!b && b.type === mime), mime, 0.8)),
    );
  }
  return support.get(mime)!;
}

export interface EncodeOptions {
  quality?: number; // 0..1, for lossy formats
  /** Colour behind transparent pixels for formats without transparency. */
  background?: string;
}

/** Fill transparent areas with a colour (for JPG and other formats without transparency). */
export function flatten(c: HTMLCanvasElement, color = '#ffffff'): HTMLCanvasElement {
  const out = canvas2d(c.width, c.height);
  out.ctx.fillStyle = color;
  out.ctx.fillRect(0, 0, c.width, c.height);
  out.ctx.drawImage(c, 0, 0);
  return out.canvas;
}

export async function encode(c: HTMLCanvasElement, f: OutFormat, o: EncodeOptions = {}): Promise<Blob> {
  const bg = o.background ?? '#ffffff';
  if (f === 'bmp') {
    const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    const hex = bg.replace('#', '');
    const rgb: [number, number, number] = [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
    return new Blob([buildBmp(data, c.width, c.height, rgb)], { type: 'image/bmp' });
  }
  if (f === 'ico') {
    const sizes = [16, 32, 48, 64, 128, 256].filter((s) => s <= Math.max(c.width, c.height) || s <= 32);
    const images = await Promise.all(
      sizes.map(async (size) => ({ size, png: new Uint8Array(await (await toBlob(squareIcon(c, size), 'image/png')).arrayBuffer()) })),
    );
    return new Blob([buildIco(images)], { type: 'image/x-icon' });
  }
  const meta = FORMATS[f];
  const src = meta.alpha ? c : flatten(c, bg);
  const blob = await toBlob(src, meta.mime, meta.lossy ? o.quality ?? 0.9 : undefined);
  if (blob.type !== meta.mime) throw new Error(`Your browser can’t save ${meta.label} files. Try Chrome or Firefox, or pick another format.`);
  return blob;
}

/** The image centred on a transparent square, for icons. */
export function squareIcon(c: CanvasImageSource & { width: number; height: number }, size: number, padding = 0, background?: string, radius = 0): HTMLCanvasElement {
  const out = canvas2d(size, size);
  const ctx = out.ctx;
  if (background) {
    ctx.fillStyle = background;
    roundRectPath(ctx, 0, 0, size, size, (radius / 100) * size * 0.5);
    ctx.fill();
  }
  const inner = size * (1 - (2 * padding) / 100);
  const k = Math.min(inner / c.width, inner / c.height);
  const w = c.width * k;
  const h = c.height * k;
  const scaled = drawScaled(c, c.width, c.height, Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  ctx.drawImage(scaled, (size - w) / 2, (size - h) / 2, w, h);
  return out.canvas;
}

export function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function canvasHasAlpha(c: HTMLCanvasElement): boolean {
  return hasAlpha(c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data);
}

export const fmtSize = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1048576).toFixed(1)} MB`);

export const outName = (img: LoadedImage, f: OutFormat, suffix = '') => `${img.base}${suffix}.${FORMATS[f].ext}`;

/** The format to save in when a tool keeps "the same format": JPG/PNG/WebP/AVIF stay, anything else becomes PNG. */
export const sameFormat = (img: LoadedImage): OutFormat => (img.format && img.format !== 'bmp' && img.format !== 'ico' ? img.format : 'png');
