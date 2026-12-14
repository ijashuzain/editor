// A mind map as a standalone SVG, for export and for the maps list previews.
// The page itself draws with React (ui/everyday/mindmap/MapView.tsx) from the same layout.

import type { Layout } from './layout';
import { FONT } from './layout';

export interface SvgTheme {
  background: string | null;
  text: string;
  rootFill: string;
  rootText: string;
  topicFill: string;
}

export const LIGHT: SvgTheme = { background: '#ffffff', text: '#37352f', rootFill: '#37352f', rootText: '#ffffff', topicFill: '#f1f1ef' };

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r1 = (n: number) => Math.round(n * 10) / 10;

export function mapSvg(l: Layout, theme: SvgTheme = LIGHT, margin = 32): { svg: string; width: number; height: number } {
  const { x, y, w, h } = l.bounds;
  const width = Math.ceil(w + margin * 2);
  const height = Math.ceil(h + margin * 2);
  const parts: string[] = [];
  if (theme.background) parts.push(`<rect x="${x - margin}" y="${y - margin}" width="${width}" height="${height}" fill="${theme.background}"/>`);
  for (const e of l.edges) parts.push(`<path d="${e.d}" fill="none" stroke="${e.color}" stroke-width="${e.width}" stroke-linecap="round"/>`);
  for (const b of l.boxes) {
    const radius = b.depth === 0 ? b.h / 2 : 8;
    if (b.depth === 0) parts.push(`<rect x="${r1(b.x)}" y="${r1(b.y)}" width="${b.w}" height="${b.h}" rx="${Math.min(radius, 22)}" fill="${theme.rootFill}"/>`);
    else if (b.depth === 1)
      parts.push(
        `<rect x="${r1(b.x)}" y="${r1(b.y)}" width="${b.w}" height="${b.h}" rx="${radius}" fill="${b.color}" fill-opacity="0.14" stroke="${b.color}" stroke-width="1.5"/>`,
      );
    else parts.push(`<rect x="${r1(b.x)}" y="${r1(b.y)}" width="${b.w}" height="${b.h}" rx="${radius}" fill="${theme.topicFill}"/>`);
    const lineH = b.depth === 0 ? 26 : b.depth === 1 ? 22 : 20;
    const top = b.y + (b.h - b.lines.length * lineH) / 2 + lineH * 0.72;
    const fill = b.depth === 0 ? theme.rootText : theme.text;
    const spans = b.lines.map((line, i) => `<tspan x="${r1(b.x + b.w / 2)}" y="${r1(top + i * lineH)}">${esc(line) || ' '}</tspan>`).join('');
    parts.push(`<text text-anchor="middle" font-size="${b.fontSize}" font-weight="${b.bold ? 600 : 400}" fill="${fill}">${spans}</text>`);
    if (b.hidden) {
      const cx = b.side === 1 ? b.x + b.w + 12 : b.x - 12;
      const cy = b.y + b.h / 2;
      parts.push(
        `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="9" fill="${theme.background ?? '#ffffff'}" stroke="${b.color || theme.text}" stroke-width="1.25"/><text x="${r1(cx)}" y="${r1(cy + 3.5)}" text-anchor="middle" font-size="10" fill="${theme.text}">${b.hidden > 99 ? '99+' : b.hidden}</text>`,
      );
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x - margin} ${y - margin} ${width} ${height}" font-family="${esc(FONT)}">${parts.join('')}</svg>`;
  return { svg, width, height };
}
