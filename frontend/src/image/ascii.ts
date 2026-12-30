// Image to ASCII art: the image is shrunk to one pixel per character, and each
// pixel's brightness picks a character from a set that runs from light to dense.

/** Character sets, lightest first. */
export const CHARSETS = {
  standard: ' .:-=+*#%@',
  detailed: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  blocks: ' ░▒▓█',
} as const;
export type Charset = keyof typeof CHARSETS;

/** Width of a character cell divided by its height, for monospace text at 1.2 line height. */
export const CHAR_ASPECT = 0.5;
export const MIN_COLS = 20;
export const MAX_COLS = 240;
export const DEFAULT_COLS = 100;

/** Rows for a given number of columns, so the art keeps the image's shape. */
export function gridSize(width: number, height: number, cols: number) {
  const c = Math.max(MIN_COLS, Math.min(MAX_COLS, Math.round(cols)));
  const rows = Math.max(1, Math.round((c * height * CHAR_ASPECT) / Math.max(1, width)));
  return { cols: c, rows };
}

export interface AsciiOptions {
  charset: Charset;
  /** For light text on a dark background: bright pixels get the dense characters. */
  invert: boolean;
}

export interface AsciiArt {
  lines: string[];
  /** One colour per character, as [r, g, b], row by row. */
  colors: [number, number, number][][];
}

/** Brightness of a pixel from 0 (black) to 1 (white), with transparency laid on the background. */
export function brightness(r: number, g: number, b: number, a = 255, background = 255) {
  const k = a / 255;
  const mix = (v: number) => v * k + background * (1 - k);
  return Math.min(1, Math.max(0, (0.2126 * mix(r) + 0.7152 * mix(g) + 0.0722 * mix(b)) / 255));
}

/** Turns RGBA pixels (one per character) into lines of text. */
export function toAscii(data: Uint8ClampedArray | number[], width: number, height: number, o: AsciiOptions): AsciiArt {
  const chars = [...CHARSETS[o.charset]];
  const last = chars.length - 1;
  // Transparent parts take the background's colour: white on light, black on dark.
  const bg = o.invert ? 0 : 255;
  const lines: string[] = [];
  const colors: [number, number, number][][] = [];
  for (let y = 0; y < height; y++) {
    let line = '';
    const row: [number, number, number][] = [];
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
      const l = brightness(r, g, b, a, bg);
      const density = o.invert ? l : 1 - l;
      line += chars[Math.round(density * last)];
      const k = a / 255;
      row.push([Math.round(r * k + bg * (1 - k)), Math.round(g * k + bg * (1 - k)), Math.round(b * k + bg * (1 - k))]);
    }
    // Trailing spaces add nothing when the text is pasted.
    lines.push(line.replace(/ +$/, ''));
    colors.push(row);
  }
  return { lines, colors };
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const hex = ([r, g, b]: [number, number, number]) => '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');

/** A small web page with the art, in the image's colours or in one colour. */
export function asciiHtml(art: AsciiArt, o: { color: boolean; dark: boolean; title?: string }) {
  const fg = o.dark ? '#ffffff' : '#000000';
  const bg = o.dark ? '#000000' : '#ffffff';
  const body = art.lines
    .map((line, y) => {
      if (!o.color) return escapeHtml(line);
      // Runs of the same colour share one span, so the file stays small.
      let out = '';
      let run = '';
      let cur = '';
      for (let x = 0; x < line.length; x++) {
        const c = hex(art.colors[y][x]);
        if (c !== cur && run) {
          out += `<span style="color:${cur}">${escapeHtml(run)}</span>`;
          run = '';
        }
        cur = c;
        run += line[x];
      }
      if (run) out += `<span style="color:${cur}">${escapeHtml(run)}</span>`;
      return out;
    })
    .join('\n');
  const title = escapeHtml(o.title ?? 'ASCII art');
  return `<!doctype html>
<html><head><meta charset="utf-8"><title>${title}</title></head>
<body style="margin:0;background:${bg}">
<pre style="margin:0;padding:16px;color:${fg};font:10px/1.2 Menlo,Consolas,'Courier New',monospace">${body}</pre>
</body></html>
`;
}
