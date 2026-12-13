// Pixel operations on RGBA buffers. Pure functions (no DOM), so they run in tests
// and behave the same in every browser.

export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export interface Adjustments {
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  warmth: number; // -100..100
  hue: number; // -180..180 degrees
  grayscale: number; // 0..100
  sepia: number; // 0..100
  invert: boolean;
  blur: number; // 0..20 px
  sharpen: number; // 0..100
  vignette: number; // 0..100
}

export const NO_ADJUST: Adjustments = { brightness: 0, contrast: 0, saturation: 0, warmth: 0, hue: 0, grayscale: 0, sepia: 0, invert: false, blur: 0, sharpen: 0, vignette: 0 };

export const PRESETS: { id: string; name: string; values: Partial<Adjustments> }[] = [
  { id: 'none', name: 'Original', values: {} },
  { id: 'vivid', name: 'Vivid', values: { contrast: 15, saturation: 35 } },
  { id: 'bw', name: 'Black and white', values: { grayscale: 100, contrast: 10 } },
  { id: 'noir', name: 'Noir', values: { grayscale: 100, contrast: 45, brightness: -8, vignette: 40 } },
  { id: 'warm', name: 'Warm', values: { warmth: 35, saturation: 10 } },
  { id: 'cool', name: 'Cool', values: { warmth: -35 } },
  { id: 'fade', name: 'Fade', values: { contrast: -25, brightness: 8, saturation: -20 } },
  { id: 'vintage', name: 'Vintage', values: { sepia: 55, contrast: -10, vignette: 35 } },
];

export const isNeutral = (a: Adjustments) => (Object.keys(NO_ADJUST) as (keyof Adjustments)[]).every((k) => a[k] === NO_ADJUST[k]);

const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

/** Apply colour adjustments in place. */
export function adjust(px: Pixels, a: Adjustments): Pixels {
  const { data, width, height } = px;
  if (a.blur > 0) boxBlur(px, a.blur);
  if (a.sharpen > 0) sharpen(px, a.sharpen);
  const b = (a.brightness / 100) * 255 * 0.6;
  const c = a.contrast >= 0 ? 1 + (a.contrast / 100) * 1.5 : 1 + a.contrast / 100;
  const s = 1 + a.saturation / 100;
  const warm = (a.warmth / 100) * 40;
  const g = a.grayscale / 100;
  const sp = a.sepia / 100;
  const rad = (a.hue * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  // Hue rotation matrix (as used by CSS filters).
  const h = [
    0.213 + cos * 0.787 - sin * 0.213, 0.715 - cos * 0.715 - sin * 0.715, 0.072 - cos * 0.072 + sin * 0.928,
    0.213 - cos * 0.213 + sin * 0.143, 0.715 + cos * 0.285 + sin * 0.14, 0.072 - cos * 0.072 - sin * 0.283,
    0.213 - cos * 0.213 - sin * 0.787, 0.715 - cos * 0.715 + sin * 0.715, 0.072 + cos * 0.928 + sin * 0.072,
  ];
  const cx = width / 2;
  const cy = height / 2;
  const maxD = Math.hypot(cx, cy) || 1;
  const vig = a.vignette / 100;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      let r = data[i];
      let gg = data[i + 1];
      let bl = data[i + 2];
      if (a.hue) {
        const nr = r * h[0] + gg * h[1] + bl * h[2];
        const ng = r * h[3] + gg * h[4] + bl * h[5];
        const nb = r * h[6] + gg * h[7] + bl * h[8];
        r = nr;
        gg = ng;
        bl = nb;
      }
      r += b;
      gg += b;
      bl += b;
      r = (r - 128) * c + 128;
      gg = (gg - 128) * c + 128;
      bl = (bl - 128) * c + 128;
      if (s !== 1) {
        const l = 0.2126 * r + 0.7152 * gg + 0.0722 * bl;
        r = l + (r - l) * s;
        gg = l + (gg - l) * s;
        bl = l + (bl - l) * s;
      }
      if (warm) {
        r += warm;
        bl -= warm;
      }
      if (g) {
        const l = 0.2126 * r + 0.7152 * gg + 0.0722 * bl;
        r += (l - r) * g;
        gg += (l - gg) * g;
        bl += (l - bl) * g;
      }
      if (sp) {
        const sr = 0.393 * r + 0.769 * gg + 0.189 * bl;
        const sg = 0.349 * r + 0.686 * gg + 0.168 * bl;
        const sb = 0.272 * r + 0.534 * gg + 0.131 * bl;
        r += (sr - r) * sp;
        gg += (sg - gg) * sp;
        bl += (sb - bl) * sp;
      }
      if (a.invert) {
        r = 255 - r;
        gg = 255 - gg;
        bl = 255 - bl;
      }
      if (vig) {
        const d = Math.hypot(x - cx, y - cy) / maxD;
        const f = 1 - vig * Math.max(0, d - 0.35) * 1.4;
        r *= f;
        gg *= f;
        bl *= f;
      }
      data[i] = clamp(r);
      data[i + 1] = clamp(gg);
      data[i + 2] = clamp(bl);
    }
  }
  return px;
}

/** Box blur, three passes (close to a Gaussian), in place. Alpha is blurred too. */
export function boxBlur(px: Pixels, radius: number, rect?: Rect): Pixels {
  const r = Math.max(1, Math.round(radius));
  const region = rect ? clampRect(rect, px.width, px.height) : { x: 0, y: 0, w: px.width, h: px.height };
  if (region.w < 1 || region.h < 1) return px;
  const sub = crop(px, region);
  for (let pass = 0; pass < 3; pass++) {
    blurLine(sub, r, true);
    blurLine(sub, r, false);
  }
  paste(px, sub, region.x, region.y);
  return px;
}

function blurLine(px: Pixels, r: number, horizontal: boolean) {
  const { data, width, height } = px;
  const len = horizontal ? width : height;
  const lines = horizontal ? height : width;
  const buf = new Float32Array(len * 4);
  for (let l = 0; l < lines; l++) {
    const idx = (k: number) => (horizontal ? (l * width + k) * 4 : (k * width + l) * 4);
    for (let k = 0; k < len; k++) {
      const i = idx(k);
      buf[k * 4] = data[i];
      buf[k * 4 + 1] = data[i + 1];
      buf[k * 4 + 2] = data[i + 2];
      buf[k * 4 + 3] = data[i + 3];
    }
    const sum = [0, 0, 0, 0];
    const at = (k: number) => Math.min(len - 1, Math.max(0, k)) * 4;
    for (let k = -r; k <= r; k++) for (let ch = 0; ch < 4; ch++) sum[ch] += buf[at(k) + ch];
    const n = 2 * r + 1;
    for (let k = 0; k < len; k++) {
      const i = idx(k);
      for (let ch = 0; ch < 4; ch++) data[i + ch] = sum[ch] / n;
      const add = at(k + r + 1);
      const sub = at(k - r);
      for (let ch = 0; ch < 4; ch++) sum[ch] += buf[add + ch] - buf[sub + ch];
    }
  }
}

/** Unsharp mask, in place. amount 0..100. */
export function sharpen(px: Pixels, amount: number): Pixels {
  const blurred = { ...px, data: new Uint8ClampedArray(px.data) };
  for (let pass = 0; pass < 2; pass++) {
    blurLine(blurred, 1, true);
    blurLine(blurred, 1, false);
  }
  const k = (amount / 100) * 1.5;
  const d = px.data;
  for (let i = 0; i < d.length; i += 4) {
    for (let ch = 0; ch < 3; ch++) d[i + ch] = clamp(d[i + ch] + (d[i + ch] - blurred.data[i + ch]) * k);
  }
  return px;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function clampRect(r: Rect, width: number, height: number): Rect {
  const x = Math.max(0, Math.min(width, Math.round(r.x)));
  const y = Math.max(0, Math.min(height, Math.round(r.y)));
  return { x, y, w: Math.max(0, Math.min(width - x, Math.round(r.w + r.x - x))), h: Math.max(0, Math.min(height - y, Math.round(r.h + r.y - y))) };
}

/** Pixelate a region (or the whole image) with square blocks of `size` pixels, in place. */
export function pixelate(px: Pixels, size: number, rect?: Rect): Pixels {
  const s = Math.max(2, Math.round(size));
  const { data, width } = px;
  const r = rect ? clampRect(rect, px.width, px.height) : { x: 0, y: 0, w: px.width, h: px.height };
  for (let by = r.y; by < r.y + r.h; by += s) {
    for (let bx = r.x; bx < r.x + r.w; bx += s) {
      const ex = Math.min(bx + s, r.x + r.w);
      const ey = Math.min(by + s, r.y + r.h);
      const sum = [0, 0, 0, 0];
      let n = 0;
      for (let y = by; y < ey; y++)
        for (let x = bx; x < ex; x++) {
          const i = (y * width + x) * 4;
          for (let ch = 0; ch < 4; ch++) sum[ch] += data[i + ch];
          n++;
        }
      for (let y = by; y < ey; y++)
        for (let x = bx; x < ex; x++) {
          const i = (y * width + x) * 4;
          for (let ch = 0; ch < 4; ch++) data[i + ch] = sum[ch] / n;
        }
    }
  }
  return px;
}

export function crop(px: Pixels, r: Rect): Pixels {
  const out = new Uint8ClampedArray(r.w * r.h * 4);
  for (let y = 0; y < r.h; y++) out.set(px.data.subarray(((r.y + y) * px.width + r.x) * 4, ((r.y + y) * px.width + r.x + r.w) * 4), y * r.w * 4);
  return { data: out, width: r.w, height: r.h };
}

function paste(px: Pixels, sub: Pixels, x: number, y: number) {
  for (let row = 0; row < sub.height; row++) px.data.set(sub.data.subarray(row * sub.width * 4, (row + 1) * sub.width * 4), ((y + row) * px.width + x) * 4);
}

/** True if any pixel is less than fully opaque. */
export function hasAlpha(data: Uint8ClampedArray): boolean {
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true;
  return false;
}

/* ---------- colour ---------- */

export type RGB = [number, number, number];

export const toHex = ([r, g, b]: RGB) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

export function toHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}

export function parseHex(hex: string): RGB {
  const m = hex.replace('#', '');
  const full = m.length === 3 ? m.split('').map((c) => c + c).join('') : m.padEnd(6, '0');
  return [parseInt(full.slice(0, 2), 16) || 0, parseInt(full.slice(2, 4), 16) || 0, parseInt(full.slice(4, 6), 16) || 0];
}

/** The main colours of an image (median cut), most common first. Transparent pixels are ignored. */
export function palette(data: Uint8ClampedArray, count = 8): { color: RGB; share: number }[] {
  const step = Math.max(1, Math.floor(data.length / 4 / 40000));
  const pts: RGB[] = [];
  for (let i = 0; i < data.length; i += 4 * step) if (data[i + 3] > 127) pts.push([data[i], data[i + 1], data[i + 2]]);
  if (!pts.length) return [];
  let boxes: RGB[][] = [pts];
  while (boxes.length < count) {
    // Split the box with the widest channel range (weighted by size).
    let best = -1;
    let bestScore = 0;
    let bestCh = 0;
    boxes.forEach((box, i) => {
      if (box.length < 2) return;
      for (let ch = 0; ch < 3; ch++) {
        let lo = 255;
        let hi = 0;
        for (const p of box) {
          if (p[ch] < lo) lo = p[ch];
          if (p[ch] > hi) hi = p[ch];
        }
        const score = (hi - lo) * Math.sqrt(box.length);
        if (score > bestScore) {
          bestScore = score;
          best = i;
          bestCh = ch;
        }
      }
    });
    if (best < 0 || bestScore === 0) break;
    const box = boxes[best].sort((a, b) => a[bestCh] - b[bestCh]);
    // Split where the values are halfway between the extremes, so two distinct
    // colors land in separate boxes instead of being averaged together.
    const cut = (box[0][bestCh] + box[box.length - 1][bestCh]) / 2;
    let mid = box.findIndex((p) => p[bestCh] > cut);
    if (mid <= 0) mid = box.length >> 1;
    boxes = [...boxes.slice(0, best), box.slice(0, mid), box.slice(mid), ...boxes.slice(best + 1)];
  }
  const colors = boxes
    .filter((b) => b.length)
    .map((box) => {
      const sum = box.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]] as RGB, [0, 0, 0] as RGB);
      return { color: sum.map((v) => Math.round(v / box.length)) as RGB, share: box.length / pts.length };
    })
    .sort((a, b) => b.share - a.share);
  // Merge colors that look the same.
  const out: { color: RGB; share: number }[] = [];
  for (const c of colors) {
    const twin = out.find((o) => Math.hypot(o.color[0] - c.color[0], o.color[1] - c.color[1], o.color[2] - c.color[2]) < 14);
    if (twin) twin.share += c.share;
    else out.push({ ...c });
  }
  return out;
}

/* ---------- geometry ---------- */

/** Fit (w, h) inside (maxW, maxH) keeping the aspect ratio. */
export function fitInside(w: number, h: number, maxW: number, maxH: number, enlarge = false) {
  const k = Math.min(maxW / w, maxH / h, enlarge ? Infinity : 1);
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

/** The size of a w×h image after rotating by `deg` degrees, with the canvas grown to fit. */
export function rotatedSize(w: number, h: number, deg: number) {
  const r = (deg * Math.PI) / 180;
  const c = Math.abs(Math.cos(r));
  const s = Math.abs(Math.sin(r));
  return { w: Math.round(w * c + h * s), h: Math.round(w * s + h * c) };
}

/** Tile rectangles when an image is split into rows × cols. Edges absorb rounding. */
export function gridTiles(w: number, h: number, rows: number, cols: number): Rect[] {
  const out: Rect[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const x0 = Math.round((c * w) / cols);
      const y0 = Math.round((r * h) / rows);
      out.push({ x: x0, y: y0, w: Math.round(((c + 1) * w) / cols) - x0, h: Math.round(((r + 1) * h) / rows) - y0 });
    }
  return out;
}

/** The crop (in source pixels) that makes an image cover a box of the given aspect ratio, centred. */
export function coverCrop(w: number, h: number, aspect: number): Rect {
  if (w / h > aspect) {
    const cw = Math.round(h * aspect);
    return { x: Math.round((w - cw) / 2), y: 0, w: cw, h };
  }
  const ch = Math.round(w / aspect);
  return { x: 0, y: Math.round((h - ch) / 2), w, h: ch };
}
