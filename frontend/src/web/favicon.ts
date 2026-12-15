// Favicons drawn from letters or an emoji: the icon itself, every size a site
// needs, a web manifest and the HTML to paste. Drawn on a canvas in the browser.

import { buildIco } from '../image/ico';
import { zip } from '../image/zip';
import type { ZipEntry } from '../image/zip';

export type IconShape = 'square' | 'rounded' | 'circle' | 'none';
export type IconFont = 'sans' | 'serif' | 'mono' | 'rounded';

export interface TextIcon {
  text: string;
  font: IconFont;
  bold: boolean;
  color: string;
  background: string;
  shape: IconShape;
  /** How much of the icon the text fills, 40–100. */
  scale: number;
}

export const DEFAULT_ICON: TextIcon = { text: 'E', font: 'sans', bold: true, color: '#ffffff', background: '#2383e2', shape: 'rounded', scale: 80 };

export const FONTS: Record<IconFont, string> = {
  sans: 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", Times, serif',
  mono: 'ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',
  rounded: 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Varela Round", system-ui, sans-serif',
};

/** At most three characters (an emoji with skin tone counts as one) fit a 16 pixel icon. */
export function iconText(text: string): string {
  const seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
  const parts = seg ? Array.from(seg.segment(text.trim()), (s) => s.segment) : Array.from(text.trim());
  return parts.slice(0, 3).join('');
}

/** The files in the download, by name and size in pixels. favicon.ico holds 16, 32 and 48. */
export const ICON_PNGS: [string, number][] = [
  ['favicon-16x16.png', 16],
  ['favicon-32x32.png', 32],
  ['favicon-48x48.png', 48],
  ['apple-touch-icon.png', 180],
  ['android-chrome-192x192.png', 192],
  ['android-chrome-512x512.png', 512],
];

export const FAVICON_HEAD = `<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">`;

export function webManifest(name: string, themeColor: string): string {
  const n = name.trim() || 'My site';
  return JSON.stringify(
    {
      name: n,
      short_name: n.length > 12 ? n.slice(0, 12).trim() : n,
      icons: [
        { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
        { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
      ],
      theme_color: themeColor,
      background_color: '#ffffff',
      display: 'standalone',
    },
    null,
    2,
  );
}

const isOpaque = (c: string) => !!c && !/^transparent$/i.test(c);

/** Draws the icon at one size. Small sizes get a little less padding so they stay readable. */
export function drawTextIcon(icon: TextIcon, size: number, forceBackground = false): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  // iPhone home screen icons can't be see-through: they get a full square background.
  const shape: IconShape = forceBackground ? 'square' : icon.shape;
  if (shape !== 'none' && isOpaque(icon.background)) {
    ctx.fillStyle = icon.background;
    ctx.beginPath();
    if (shape === 'circle') ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    else if (shape === 'rounded') ctx.roundRect(0, 0, size, size, size * 0.22);
    else ctx.rect(0, 0, size, size);
    ctx.fill();
  } else if (forceBackground) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
  }
  const text = iconText(icon.text);
  if (!text) return c;
  const target = size * (icon.scale / 100) * (shape === 'circle' ? 0.86 : 1) * (size <= 32 ? 1.08 : 1);
  const weight = icon.bold ? '700' : '400';
  const fontAt = (px: number) => `${weight} ${px}px ${FONTS[icon.font]}`;
  ctx.font = fontAt(100);
  const m = ctx.measureText(text);
  const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight || m.width;
  const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent || 72;
  // Fit the text's real ink box, not its line box, so it is centred by eye.
  const px = Math.max(1, (100 * target) / Math.max(w, h));
  ctx.font = fontAt(px);
  const fm = ctx.measureText(text);
  ctx.fillStyle = icon.color;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const inkW = fm.actualBoundingBoxLeft + fm.actualBoundingBoxRight || fm.width;
  const inkH = fm.actualBoundingBoxAscent + fm.actualBoundingBoxDescent || px * 0.72;
  const x = (size - inkW) / 2 + (fm.actualBoundingBoxLeft || 0);
  const y = (size - inkH) / 2 + (fm.actualBoundingBoxAscent || px * 0.72);
  ctx.fillText(text, x, y);
  return c;
}

const pngBytes = (c: HTMLCanvasElement) =>
  new Promise<Uint8Array>((resolve, reject) =>
    c.toBlob((b) => (b ? b.arrayBuffer().then((a) => resolve(new Uint8Array(a)), reject) : reject(new Error('This browser could not make a PNG.'))), 'image/png'),
  );

/** favicon.ico, the PNG sizes, site.webmanifest and a how-to file, in one zip. */
export async function faviconZip(icon: TextIcon, siteName: string): Promise<Uint8Array> {
  const entries: ZipEntry[] = [];
  const pngs = new Map<number, Uint8Array>();
  for (const [name, size] of ICON_PNGS) {
    const bytes = await pngBytes(drawTextIcon(icon, size, name.startsWith('apple')));
    pngs.set(size, bytes);
    entries.push({ name, data: bytes });
  }
  entries.unshift({ name: 'favicon.ico', data: buildIco([16, 32, 48].map((size) => ({ size, png: pngs.get(size)! }))) });
  const theme = icon.shape !== 'none' && isOpaque(icon.background) ? icon.background : '#ffffff';
  entries.push({ name: 'site.webmanifest', data: new TextEncoder().encode(webManifest(siteName, theme)) });
  entries.push({ name: 'how-to-use.html', data: new TextEncoder().encode(`<!-- Put these files at the top of your site, then copy these lines into the <head> of your pages -->\n${FAVICON_HEAD}\n`) });
  return zip(entries);
}
