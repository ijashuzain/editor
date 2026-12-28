// Signature maker: helpers to crop a drawn signature to its ink, as pixels (PNG)
// and as an SVG viewBox. The drawing itself is signature_pad (MIT) in the page.

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The box around every pixel with ink (alpha above a little), or null when blank. */
export function inkBounds(data: Uint8ClampedArray, width: number, height: number, threshold = 8): Box | null {
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (data[row + x * 4 + 3] > threshold) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Grow a box by a margin, kept inside the canvas. */
export function pad(box: Box, margin: number, width: number, height: number): Box {
  const x = Math.max(0, box.x - margin);
  const y = Math.max(0, box.y - margin);
  return { x, y, w: Math.min(width, box.x + box.w + margin) - x, h: Math.min(height, box.y + box.h + margin) - y };
}

/** The box around a drawing's points, with room for the pen width. */
export function pointBounds(groups: { points: { x: number; y: number }[] }[], penWidth: number): Box | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const g of groups)
    for (const p of g.points) {
      x0 = Math.min(x0, p.x);
      y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x);
      y1 = Math.max(y1, p.y);
    }
  if (!Number.isFinite(x0)) return null;
  const m = penWidth;
  return { x: x0 - m, y: y0 - m, w: x1 - x0 + 2 * m, h: y1 - y0 + 2 * m };
}

/** Set an SVG's size and viewBox to a box, so the file holds just the signature. */
export function cropSvg(svg: string, box: Box): string {
  const r = (n: number) => Math.round(n * 100) / 100;
  const vb = `viewBox="${r(box.x)} ${r(box.y)} ${r(box.w)} ${r(box.h)}"`;
  return svg.replace(/<svg\b([^>]*)>/, (_, attrs: string) => {
    const rest = attrs.replace(/\s(viewBox|width|height)="[^"]*"/g, '');
    return `<svg${rest} ${vb} width="${r(box.w)}" height="${r(box.h)}">`;
  });
}

/** Ink colours offered: black and the blue of a ballpoint pen. */
export const INKS = [
  { id: '#111111', label: 'Black' },
  { id: '#1f3a93', label: 'Blue' },
] as const;

/** Handwriting fonts for typed signatures (Google Fonts, SIL Open Font License). */
export const SIGNATURE_FONTS = ['Caveat', 'Dancing Script', 'Great Vibes', 'Homemade Apple'] as const;
