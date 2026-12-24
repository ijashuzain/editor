// Video to GIF: frames are read with Mediabunny at a fixed rate, then each one gets
// its own 256-colour palette and is written with gifenc (MIT).

import { CanvasSink } from 'mediabunny';
import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import type { MediaInfo } from './probe';
import { outName } from './time';
import type { Range } from './time';
import { Canceled } from './video';
import type { Job, MediaOutput } from './video';

/** Longest clip a GIF is made from; beyond this files get huge and browsers run out of memory. */
export const GIF_MAX_SECONDS = 30;

/**
 * Frame delays in milliseconds. GIF stores delays in hundredths of a second, so
 * 15 fps can't be exact: the delays alternate (70, 60, 70…) to keep the total right.
 */
export function gifDelays(fps: number, count: number): number[] {
  const cs = (i: number) => Math.round((i * 100) / fps);
  return Array.from({ length: count }, (_, i) => Math.max(2, cs(i + 1) - cs(i)) * 10);
}

/** Times (seconds) of the frames to take from the video. */
export function frameTimes(range: Range, fps: number): number[] {
  const n = Math.max(1, Math.floor((range.end - range.start) * fps + 1e-6));
  return Array.from({ length: n }, (_, i) => range.start + i / fps);
}

/** Widest GIF the Original setting makes. */
export const GIF_MAX_WIDTH = 800;

/** GIF size for a chosen width, keeping the shape; never wider than the video. */
export function gifSize(videoW: number, videoH: number, width: number | 'original') {
  const w = width === 'original' ? Math.min(videoW, GIF_MAX_WIDTH) : Math.min(width, videoW);
  const k = w / videoW;
  return { w: Math.max(2, Math.round(w)), h: Math.max(2, Math.round(videoH * k)) };
}

export interface Frame {
  rgba: Uint8ClampedArray | Uint8Array;
  width: number;
  height: number;
}

/** Writes frames as one GIF. `repeat`: 0 loops forever, -1 plays once. */
export function encodeGif(frames: Frame[], delays: number[], repeat: number): Uint8Array {
  const gif = GIFEncoder();
  frames.forEach((f, i) => writeFrame(gif, f, delays[i], repeat, i === 0));
  gif.finish();
  return gif.bytes();
}

function writeFrame(gif: ReturnType<typeof GIFEncoder>, f: Frame, delay: number, repeat: number, first: boolean) {
  const palette = quantize(f.rgba, 256);
  const index = applyPalette(f.rgba, palette);
  gif.writeFrame(index, f.width, f.height, { palette, delay, ...(first ? { repeat } : {}) });
}

export interface GifOptions {
  range: Range;
  fps: number;
  width: number | 'original';
  loop: boolean;
  /** 1 is normal speed, 2 plays twice as fast. */
  speed: number;
}

export async function videoToGif(m: MediaInfo, o: GifOptions, job: Job = {}): Promise<MediaOutput> {
  if (!m.video) throw new Error('This file has no video in it.');
  if (!m.video.canDecode) throw new Error('This browser can’t decode this video. Try the latest Chrome, Edge or Safari, or convert it to MP4 first.');
  const size = gifSize(m.video.width, m.video.height, o.width);
  const range = { start: o.range.start, end: Math.min(o.range.end, o.range.start + GIF_MAX_SECONDS) };
  const times = frameTimes(range, o.fps);
  // The GIF plays `speed` times faster: same frames, shorter delays.
  const delays = gifDelays(o.fps * o.speed, times.length);
  const sink = new CanvasSink(m.video.track, { width: size.w, height: size.h, fit: 'fill', poolSize: 1 });
  const scratch = document.createElement('canvas');
  scratch.width = size.w;
  scratch.height = size.h;
  const ctx = scratch.getContext('2d', { willReadFrequently: true })!;
  const gif = GIFEncoder();
  let canceled = false;
  job.cancel = () => {
    canceled = true;
  };
  let i = 0;
  let last: ImageData | null = null;
  for await (const c of sink.canvasesAtTimestamps(times)) {
    if (canceled) throw new Canceled();
    let data: ImageData;
    if (c) {
      ctx.drawImage(c.canvas as CanvasImageSource, 0, 0, size.w, size.h);
      data = ctx.getImageData(0, 0, size.w, size.h);
    } else if (last) {
      data = last;
    } else {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, size.w, size.h);
      data = ctx.getImageData(0, 0, size.w, size.h);
    }
    last = data;
    writeFrame(gif, { rgba: data.data, width: size.w, height: size.h }, delays[i], o.loop ? 0 : -1, i === 0);
    i++;
    job.onProgress?.(i / times.length);
    // Let the page repaint the progress now and then.
    if (i % 3 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  if (canceled) throw new Canceled();
  if (!i) throw new Error('No frames could be read from this part of the video.');
  gif.finish();
  const bytes = gif.bytes();
  return {
    blob: new Blob([bytes], { type: 'image/gif' }),
    name: outName(m.file.name, '', 'gif'),
    before: 0,
    width: size.w,
    height: size.h,
    note: o.range.end - o.range.start > GIF_MAX_SECONDS ? `GIFs are limited to ${GIF_MAX_SECONDS} seconds, so only the first ${GIF_MAX_SECONDS} seconds were used.` : undefined,
  };
}
