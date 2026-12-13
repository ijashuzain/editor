// Exports (PNG, SVG, PDF) and image import. Browser only.

import { boardSvg } from './render';
import type { SvgOptions } from './render';
import type { El } from './types';

export function svgBlob(els: El[], files: Record<string, string>, opts: SvgOptions) {
  const { svg } = boardSvg(els, files, opts);
  return new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n', svg], { type: 'image/svg+xml' });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Couldn’t draw this board as an image.'));
    img.src = src;
  });
}

const MAX_SIDE = 8192;
const MAX_PIXELS = 32_000_000;

/** The board drawn to a PNG at up to `scale` times its size, kept within what browsers can draw. */
export async function pngBlob(els: El[], files: Record<string, string>, opts: SvgOptions, scale = 2): Promise<{ blob: Blob; width: number; height: number }> {
  const { svg, width, height } = boardSvg(els, files, opts);
  const k = Math.min(scale, MAX_SIDE / width, MAX_SIDE / height, Math.sqrt(MAX_PIXELS / (width * height)));
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = await loadImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * k));
    canvas.height = Math.max(1, Math.round(height * k));
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
    if (!blob) throw new Error('This board is too big to save as an image. Try exporting a selection.');
    return { blob, width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** One-page PDF, sized to the board, with the board drawn as a sharp image. */
export async function pdfBlob(els: El[], files: Record<string, string>, opts: SvgOptions) {
  const { blob, width, height } = await pngBlob(els, files, opts, 3);
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  // 1 board pixel = 0.75 pt (96 dpi), within the PDF page size limit.
  const k = Math.min(0.75, 14400 / width, 14400 / height);
  const page = doc.addPage([width * k, height * k]);
  const png = await doc.embedPng(new Uint8Array(await blob.arrayBuffer()));
  page.drawImage(png, { x: 0, y: 0, width: width * k, height: height * k });
  doc.setTitle('Whiteboard');
  doc.setCreator('editor');
  return new Blob([await doc.save()], { type: 'application/pdf' });
}

/* ---------- images in ---------- */

const MAX_IMAGE = 2400;

/**
 * An image file as a data URL, scaled down to at most 2,400 px on its longest side.
 * SVG files are kept as they are; photos are saved as JPEG and images with
 * transparency as PNG.
 */
export async function readImage(file: Blob): Promise<{ src: string; w: number; h: number }> {
  const raw = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(new Error('Couldn’t read this image.'));
    r.readAsDataURL(file);
  });
  let img: HTMLImageElement;
  try {
    img = await loadImage(raw);
  } catch {
    throw new Error('This image format can’t be opened here. Try PNG, JPG, WebP, GIF or SVG.');
  }
  const w0 = img.naturalWidth || 300, h0 = img.naturalHeight || 200;
  if (file.type === 'image/svg+xml') return { src: raw, w: w0, h: h0 };
  const k = Math.min(1, MAX_IMAGE / Math.max(w0, h0));
  if (k === 1 && /^data:image\/(png|jpeg|webp);base64,/.test(raw) && file.size < 1_500_000) return { src: raw, w: w0, h: h0 };
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w0 * k);
  canvas.height = Math.round(h0 * k);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  const keepAlpha = file.type === 'image/png' || file.type === 'image/gif' || file.type === 'image/webp';
  const src = keepAlpha ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.9);
  return { src, w: canvas.width, h: canvas.height };
}
