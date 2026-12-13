// Mind map downloads: PNG, SVG and a one-page PDF. Browser only.

import type { Layout } from './layout';
import { mapSvg } from './render';
import type { SvgTheme } from './render';
import { LIGHT } from './render';

export function svgBlob(l: Layout, transparent: boolean): Blob {
  const { svg } = mapSvg(l, { ...LIGHT, background: transparent ? null : LIGHT.background });
  return new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n', svg], { type: 'image/svg+xml' });
}

const MAX_SIDE = 8192;
const MAX_PIXELS = 32_000_000;

export async function pngBlob(l: Layout, theme: SvgTheme = LIGHT, scale = 2): Promise<{ blob: Blob; width: number; height: number }> {
  const { svg, width, height } = mapSvg(l, theme);
  const k = Math.min(scale, MAX_SIDE / width, MAX_SIDE / height, Math.sqrt(MAX_PIXELS / (width * height)));
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error('Couldn’t draw this mind map as an image.'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * k));
    canvas.height = Math.max(1, Math.round(height * k));
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
    if (!blob) throw new Error('This mind map is too big to save as an image. Try SVG instead.');
    return { blob, width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function pdfBlob(l: Layout, title: string): Promise<Blob> {
  const { blob, width, height } = await pngBlob(l, LIGHT, 3);
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const k = Math.min(0.75, 14400 / width, 14400 / height);
  const page = doc.addPage([width * k, height * k]);
  const png = await doc.embedPng(new Uint8Array(await blob.arrayBuffer()));
  page.drawImage(png, { x: 0, y: 0, width: width * k, height: height * k });
  doc.setTitle(title);
  doc.setCreator('editor');
  return new Blob([await doc.save()], { type: 'application/pdf' });
}
