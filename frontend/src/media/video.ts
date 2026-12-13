// Trim and compress videos in the browser. Mediabunny reads and writes the files;
// the browser's own WebCodecs encoders and decoders do the pictures and sound, so
// nothing is uploaded and nothing GPL is shipped.

import {
  BufferTarget,
  CanvasSink,
  Conversion,
  MkvOutputFormat,
  MovOutputFormat,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
  QUALITY_LOW,
  QUALITY_MEDIUM,
  WebMOutputFormat,
  canEncodeAudio,
  canEncodeVideo,
} from 'mediabunny';
import type { ConversionOptions, OutputFormat, Quality } from 'mediabunny';
import type { Container, MediaInfo } from './probe';
import { outName } from './time';
import type { Range } from './time';

export interface Job {
  /** 0..1 */
  onProgress?: (p: number) => void;
  /** Set by the job; call it to stop. */
  cancel?: () => void;
}

export interface MediaOutput {
  blob: Blob;
  name: string;
  before: number;
  width?: number;
  height?: number;
  note?: string;
}

export class Canceled extends Error {
  constructor() {
    super('Stopped.');
  }
}

/** The output container for a trim: the input's own when it can be written, else MP4. */
export function trimContainer(c: Container): 'mp4' | 'mov' | 'webm' | 'mkv' {
  return c === 'mov' || c === 'webm' || c === 'mkv' ? c : 'mp4';
}

function outputFormat(c: 'mp4' | 'mov' | 'webm' | 'mkv'): OutputFormat {
  // fastStart: 'in-memory' puts the index first, so the file plays while it downloads.
  if (c === 'mp4') return new Mp4OutputFormat({ fastStart: 'in-memory' });
  if (c === 'mov') return new MovOutputFormat({ fastStart: 'in-memory' });
  if (c === 'webm') return new WebMOutputFormat();
  return new MkvOutputFormat();
}

const MIME = { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska' };

async function run(opts: ConversionOptions, job: Job): Promise<ArrayBuffer> {
  const conv = await Conversion.init({ ...opts, showWarnings: false });
  if (!conv.isValid) {
    const reasons = conv.discardedTracks.map((d) => d.reason);
    if (reasons.some((r) => r.includes('undecodable'))) throw new Error('This browser can’t decode this video. Try the latest Chrome, Edge or Safari, or convert it to MP4 first.');
    if (reasons.some((r) => r.includes('encod'))) throw new Error('This browser can’t encode video in this format. Try the latest Chrome or Edge.');
    throw new Error('This video can’t be processed here.');
  }
  let canceled = false;
  job.cancel = () => {
    canceled = true;
    void conv.cancel();
  };
  conv.onProgress = (p) => job.onProgress?.(Math.max(0, Math.min(1, p)));
  try {
    await conv.execute();
  } catch (e) {
    if (canceled) throw new Canceled();
    throw e;
  }
  if (canceled) throw new Canceled();
  const buf = (opts.output.target as BufferTarget).buffer;
  if (!buf) throw new Error('The video could not be written.');
  return buf;
}

export interface TrimOptions {
  range: Range;
  /** exact: re-encode where needed so the cut is where you put it. fast: copy, cut at key frames. */
  mode: 'exact' | 'fast';
  mute: boolean;
}

export async function trimVideo(m: MediaInfo, o: TrimOptions, job: Job = {}): Promise<MediaOutput> {
  const container = trimContainer(m.container);
  const output = new Output({ format: outputFormat(container), target: new BufferTarget() });
  const buf = await run(
    {
      input: m.input,
      output,
      tracks: 'primary',
      trim: { start: o.range.start, end: o.range.end },
      // Fast: copy the encoded packets as they are, so no codecs are needed; the start moves back to the key frame before it.
      copy: o.mode === 'fast' ? { mode: 'forced', boundaryPolicy: 'expand', shiftTolerance: Infinity } : {},
      // A quality setting makes the library re-encode, so the fast path leaves it unset.
      video: o.mode === 'fast' ? {} : { quality: QUALITY_HIGH },
      audio: o.mute ? { discard: true } : o.mode === 'fast' ? {} : { quality: QUALITY_HIGH },
    },
    job,
  );
  return {
    blob: new Blob([buf], { type: MIME[container] }),
    name: outName(m.file.name, '-trimmed', container),
    before: m.file.size,
    width: m.video?.width,
    height: m.video?.height,
  };
}

/* ---------- compress ---------- */

export type CompressLevel = 'small' | 'balanced' | 'high';
export const LEVEL_QUALITY: Record<CompressLevel, Quality> = { small: QUALITY_LOW, balanced: QUALITY_MEDIUM, high: QUALITY_HIGH };

/** Output resolution presets, by the short side of the picture. */
export const RESOLUTIONS = [1080, 720, 480, 360] as const;

/** The size for a "720p"-style preset: the short side becomes `p`, never larger than the original, even numbers. */
export function scaledSize(w: number, h: number, p: number | 'original') {
  const short = Math.min(w, h);
  const k = p === 'original' || p >= short ? 1 : p / short;
  const even = (n: number) => Math.max(2, Math.round((n * k) / 2) * 2);
  return { w: even(w), h: even(h) };
}

/** Bits per second for the video when aiming at a file size, leaving room for sound and the container. */
export function bitrateForSize(targetBytes: number, durationSec: number, audioBps: number) {
  const total = (targetBytes * 8 * 0.97) / Math.max(0.1, durationSec);
  return Math.max(100_000, Math.round(total - audioBps));
}

export interface CompressOptions {
  level: CompressLevel;
  /** Short side in pixels, or keep the original size. */
  resolution: number | 'original';
  /** Frames per second, or keep the original. */
  fps: number | 'original';
  mute: boolean;
  /** When set, aim for about this many bytes instead of using `level`. */
  targetBytes?: number;
}

/** The best format this browser can write: MP4 (H.264 + AAC) where possible, else WebM (VP9/VP8 + Opus). */
export async function pickVideoOutput(withAudio: boolean): Promise<{ container: 'mp4' | 'webm'; video: 'avc' | 'vp9' | 'vp8'; audio: 'aac' | 'opus' | null } | null> {
  const [avc, aac, vp9, vp8, opus] = await Promise.all([
    canEncodeVideo('avc').catch(() => false),
    withAudio ? canEncodeAudio('aac').catch(() => false) : false,
    canEncodeVideo('vp9').catch(() => false),
    canEncodeVideo('vp8').catch(() => false),
    withAudio ? canEncodeAudio('opus').catch(() => false) : false,
  ]);
  if (avc && (!withAudio || aac)) return { container: 'mp4', video: 'avc', audio: withAudio ? 'aac' : null };
  if ((vp9 || vp8) && (!withAudio || opus)) return { container: 'webm', video: vp9 ? 'vp9' : 'vp8', audio: withAudio ? 'opus' : null };
  if (avc && opus) return { container: 'mp4', video: 'avc', audio: 'opus' };
  return null;
}

export async function compressVideo(m: MediaInfo, o: CompressOptions, job: Job = {}): Promise<MediaOutput> {
  if (!m.video) throw new Error('This file has no video in it.');
  const withAudio = !!m.audio && !o.mute;
  const plan = await pickVideoOutput(withAudio);
  if (!plan) throw new Error('This browser can’t encode video. Try the latest Chrome, Edge or Safari on a computer.');
  const size = scaledSize(m.video.width, m.video.height, o.resolution);
  const audioBps = o.level === 'small' ? 64_000 : o.level === 'balanced' ? 96_000 : 128_000;
  const videoBitrate = o.targetBytes ? bitrateForSize(o.targetBytes, m.duration, withAudio ? audioBps : 0) : LEVEL_QUALITY[o.level];
  const output = new Output({ format: outputFormat(plan.container), target: new BufferTarget() });
  const buf = await run(
    {
      input: m.input,
      output,
      tracks: 'primary',
      video: {
        codec: plan.video,
        width: size.w,
        height: size.h,
        fit: 'contain',
        bitrate: videoBitrate,
        ...(o.fps === 'original' ? {} : { frameRate: o.fps }),
        forceTranscode: true,
        // Bake rotation into the pixels, so players that ignore the rotation flag show it upright.
        allowTransformationMetadata: false,
      },
      audio: withAudio ? { codec: plan.audio!, bitrate: audioBps, forceTranscode: true } : { discard: true },
    },
    job,
  );
  const blob = new Blob([buf], { type: MIME[plan.container] });
  return {
    blob,
    name: outName(m.file.name, '-compressed', plan.container),
    before: m.file.size,
    width: size.w,
    height: size.h,
    note: blob.size >= m.file.size ? 'This video was already well compressed, so the result is not smaller. Try Small, a lower resolution or a target size.' : undefined,
  };
}

/* ---------- thumbnails ---------- */

/** Evenly spaced frames for the timeline. Empty when the browser can't decode the video. */
export async function thumbnails(m: MediaInfo, count: number, height = 54): Promise<HTMLCanvasElement[]> {
  if (!m.video?.canDecode) return [];
  const width = Math.max(2, Math.round((height * m.video.width) / Math.max(1, m.video.height)));
  const sink = new CanvasSink(m.video.track, { width, height, fit: 'cover', poolSize: 0 });
  const times = Array.from({ length: count }, (_, i) => ((i + 0.5) * m.duration) / count);
  const out: HTMLCanvasElement[] = [];
  for await (const c of sink.canvasesAtTimestamps(times)) {
    if (!c) continue;
    const copy = document.createElement('canvas');
    copy.width = width;
    copy.height = height;
    copy.getContext('2d')!.drawImage(c.canvas as CanvasImageSource, 0, 0);
    out.push(copy);
  }
  return out;
}
