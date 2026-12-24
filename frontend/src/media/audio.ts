// Audio cutter: decode the sound to plain samples, cut the chosen part, fade it in
// and out, and write MP3, WAV or M4A. Decoding uses the browser's WebCodecs through
// Mediabunny, or the Web Audio API where WebCodecs can't read the file. MP3 is
// written with Mediabunny's LAME encoder (LGPL, loaded as a separate worker) when the
// browser has no MP3 encoder of its own.

import { AudioSample, AudioSampleSink, AudioSampleSource, BufferTarget, Mp3OutputFormat, Mp4OutputFormat, Output, WavOutputFormat, canEncodeAudio } from 'mediabunny';
import type { MediaInfo } from './probe';
import { outName } from './time';
import type { Range } from './time';
import { Canceled } from './video';
import type { Job, MediaOutput } from './video';

/** Decoded sound: one Float32Array per channel, values -1..1. */
export interface Pcm {
  channels: Float32Array[];
  sampleRate: number;
}

export const pcmLength = (p: Pcm) => p.channels[0]?.length ?? 0;
export const pcmDuration = (p: Pcm) => pcmLength(p) / p.sampleRate;

/** Decoded sound is kept in memory; past this it would crash the tab on most devices. */
export const MAX_PCM_BYTES = 1_200_000_000;

export async function decodeAudio(m: MediaInfo, job: Job = {}): Promise<Pcm> {
  if (!m.audio) throw new Error(`${m.file.name} has no sound in it.`);
  const channels = Math.min(2, m.audio.channels || 2);
  const rate = m.audio.sampleRate || 48000;
  if (m.duration * rate * channels * 4 > MAX_PCM_BYTES) {
    throw new Error(`${m.file.name} is too long to cut in the browser. Up to about an hour of stereo sound works.`);
  }
  if (m.audio.canDecode) {
    try {
      return await decodeWithWebCodecs(m, channels, rate, job);
    } catch (e) {
      if (e instanceof Canceled) throw e;
      // Fall through to Web Audio, which reads more kinds of files on some browsers.
    }
  }
  return decodeWithWebAudio(m.file, rate);
}

async function decodeWithWebCodecs(m: MediaInfo, channels: number, rate: number, job: Job): Promise<Pcm> {
  const sink = new AudioSampleSink(m.audio!.track);
  let cap = Math.ceil((m.duration + 1) * rate);
  let out = Array.from({ length: channels }, () => new Float32Array(cap));
  let n = 0;
  let canceled = false;
  job.cancel = () => {
    canceled = true;
  };
  let tmp = new Float32Array(0);
  let sampleRate = rate;
  for await (const s of sink.samples()) {
    if (canceled) {
      s.close();
      throw new Canceled();
    }
    sampleRate = s.sampleRate;
    const frames = s.numberOfFrames;
    if (n + frames > cap) {
      cap = Math.ceil((n + frames) * 1.5);
      out = out.map((c) => {
        const bigger = new Float32Array(cap);
        bigger.set(c.subarray(0, n));
        return bigger;
      });
    }
    if (tmp.length < frames) tmp = new Float32Array(frames);
    for (let c = 0; c < channels; c++) {
      // Files with more than two channels keep the first two.
      const plane = Math.min(c, s.numberOfChannels - 1);
      s.copyTo(tmp, { planeIndex: plane, format: 'f32-planar', frameCount: frames });
      out[c].set(tmp.subarray(0, frames), n);
    }
    n += frames;
    s.close();
    job.onProgress?.(Math.min(1, n / sampleRate / m.duration));
  }
  if (!n) throw new Error('No sound could be decoded.');
  return { channels: out.map((c) => c.slice(0, n)), sampleRate };
}

async function decodeWithWebAudio(file: File, rate: number): Promise<Pcm> {
  const Ctx = globalThis.OfflineAudioContext;
  if (!Ctx) throw new Error('This browser can’t decode sound. Try the latest Chrome, Edge, Firefox or Safari.');
  const ctx = new Ctx(1, 1, Math.min(96000, Math.max(8000, rate)));
  let buf: AudioBuffer;
  try {
    buf = await ctx.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw new Error(`This browser can’t decode the sound in ${file.name}. Try MP3, WAV or M4A.`);
  }
  const channels = Array.from({ length: Math.min(2, buf.numberOfChannels) }, (_, i) => buf.getChannelData(i));
  return { channels, sampleRate: buf.sampleRate };
}

/** Loudest level in each of `buckets` slices, 0..1, for drawing the waveform. */
export function peaks(p: Pcm, buckets: number): Float32Array {
  const out = new Float32Array(buckets);
  const len = pcmLength(p);
  if (!len) return out;
  const step = len / buckets;
  // Look at up to ~2000 samples per bucket so long files stay fast.
  for (let b = 0; b < buckets; b++) {
    const from = Math.floor(b * step);
    const to = Math.min(len, Math.floor((b + 1) * step));
    const stride = Math.max(1, Math.floor((to - from) / 2000));
    let max = 0;
    for (const ch of p.channels) {
      for (let i = from; i < to; i += stride) {
        const v = Math.abs(ch[i]);
        if (v > max) max = v;
      }
    }
    out[b] = Math.min(1, max);
  }
  return out;
}

/** A copy of the chosen part. */
export function slicePcm(p: Pcm, r: Range): Pcm {
  const from = Math.max(0, Math.round(r.start * p.sampleRate));
  const to = Math.min(pcmLength(p), Math.round(r.end * p.sampleRate));
  return { sampleRate: p.sampleRate, channels: p.channels.map((c) => c.slice(from, Math.max(from, to))) };
}

/** Fade the start and end, in seconds, in place. The fades never overlap. */
export function applyFades(p: Pcm, fadeIn: number, fadeOut: number): Pcm {
  const len = pcmLength(p);
  const fi = Math.min(Math.round(fadeIn * p.sampleRate), Math.floor(len / 2));
  const fo = Math.min(Math.round(fadeOut * p.sampleRate), len - fi);
  for (const ch of p.channels) {
    for (let i = 0; i < fi; i++) ch[i] *= i / fi;
    for (let i = 0; i < fo; i++) ch[len - 1 - i] *= i / fo;
  }
  return p;
}

export type AudioFormat = 'mp3' | 'wav' | 'm4a';
const AUDIO_MIME: Record<AudioFormat, string> = { mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4' };

/** Which formats this browser can write. MP3 and WAV always work. */
export async function audioFormats(): Promise<AudioFormat[]> {
  const aac = await canEncodeAudio('aac').catch(() => false);
  return aac ? ['mp3', 'wav', 'm4a'] : ['mp3', 'wav'];
}

/** The format a cut is saved in by default: the input's own when we can write it. */
export function defaultAudioFormat(m: Pick<MediaInfo, 'container' | 'audio' | 'video'>, available: AudioFormat[]): AudioFormat {
  if (m.container === 'wav' || m.container === 'flac') return 'wav';
  if (!m.video && (m.container === 'mp4' || m.container === 'aac') && available.includes('m4a')) return 'm4a';
  return 'mp3';
}

let mp3Ready: Promise<void> | null = null;
async function ensureMp3Encoder() {
  mp3Ready ??= (async () => {
    if (await canEncodeAudio('mp3').catch(() => false)) return;
    const { registerMp3Encoder } = await import('@mediabunny/mp3-encoder');
    registerMp3Encoder();
  })();
  return mp3Ready;
}

export interface EncodeOptions {
  format: AudioFormat;
  /** Bits per second for MP3 and M4A. */
  bitrate?: number;
}

export async function encodePcm(p: Pcm, o: EncodeOptions, job: Job = {}): Promise<Blob> {
  if (o.format === 'mp3') await ensureMp3Encoder();
  const format = o.format === 'mp3' ? new Mp3OutputFormat() : o.format === 'wav' ? new WavOutputFormat() : new Mp4OutputFormat({ fastStart: 'in-memory' });
  const output = new Output({ format, target: new BufferTarget() });
  const source = new AudioSampleSource({
    codec: o.format === 'mp3' ? 'mp3' : o.format === 'wav' ? 'pcm-s16' : 'aac',
    ...(o.format === 'wav' ? {} : { bitrate: o.bitrate ?? 192_000 }),
    // MP3 and AAC take at most two channels and 48 kHz.
    ...(o.format === 'wav' ? {} : { transform: { sampleRate: Math.min(48000, p.sampleRate) } }),
  });
  output.addAudioTrack(source);
  await output.start();
  let canceled = false;
  job.cancel = () => {
    canceled = true;
  };
  const len = pcmLength(p);
  const nch = p.channels.length;
  const chunk = p.sampleRate; // one second at a time
  try {
    for (let from = 0; from < len; from += chunk) {
      if (canceled) throw new Canceled();
      const n = Math.min(chunk, len - from);
      const data = new Float32Array(n * nch);
      p.channels.forEach((c, i) => data.set(c.subarray(from, from + n), i * n));
      const sample = new AudioSample({ data, format: 'f32-planar', numberOfChannels: nch, sampleRate: p.sampleRate, timestamp: from / p.sampleRate });
      await source.add(sample);
      sample.close();
      job.onProgress?.(Math.min(1, (from + n) / len));
      if ((from / chunk) % 20 === 19) await new Promise((r) => setTimeout(r, 0));
    }
    source.close();
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  }
  const buf = (output.target as BufferTarget).buffer;
  if (!buf) throw new Error('The sound could not be written.');
  return new Blob([buf], { type: AUDIO_MIME[o.format] });
}

export interface CutOptions extends EncodeOptions {
  range: Range;
  fadeIn: number;
  fadeOut: number;
}

export async function cutAudio(file: File, pcm: Pcm, o: CutOptions, job: Job = {}): Promise<MediaOutput> {
  const part = applyFades(slicePcm(pcm, o.range), o.fadeIn, o.fadeOut);
  if (!pcmLength(part)) throw new Error('The part you chose is empty.');
  const blob = await encodePcm(part, o, job);
  return { blob, name: outName(file.name, '-cut', o.format), before: file.size };
}
