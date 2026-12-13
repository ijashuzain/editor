import { describe, expect, it } from 'vitest';
import { ALL_FORMATS, BlobSource, Input } from 'mediabunny';
import { clampRange, fmtTime, outName, parseTime } from './time';
import { bitrateForSize, scaledSize, trimContainer } from './video';
import { encodeGif, frameTimes, gifDelays, gifSize } from './gif';
import { applyFades, cutAudio, decodeAudio, defaultAudioFormat, peaks, pcmDuration, slicePcm } from './audio';
import type { Pcm } from './audio';
import { openMedia } from './probe';

/** A 16-bit PCM WAV file: a 440 Hz tone, `seconds` long. */
function wav(seconds: number, rate = 8000, channels = 2): File {
  const n = Math.round(seconds * rate);
  const buf = new ArrayBuffer(44 + n * channels * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + n * channels * 2, true);
  str(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, channels, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * channels * 2, true);
  v.setUint16(32, channels * 2, true);
  v.setUint16(34, 16, true);
  str(36, 'data');
  v.setUint32(40, n * channels * 2, true);
  for (let i = 0; i < n; i++) for (let c = 0; c < channels; c++) v.setInt16(44 + (i * channels + c) * 2, Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 16000), true);
  return new File([buf], 'tone.wav', { type: 'audio/wav' });
}

describe('times', () => {
  it('format and parse', () => {
    expect(fmtTime(0)).toBe('0:00.0');
    expect(fmtTime(75.25)).toBe('1:15.3');
    expect(fmtTime(59.96)).toBe('1:00.0');
    expect(fmtTime(3725, false)).toBe('1:02:05');
    expect(parseTime('1:15.3')).toBeCloseTo(75.3);
    expect(parseTime('75,5')).toBe(75.5);
    expect(parseTime('1:02:05')).toBe(3725);
    for (const bad of ['', 'abc', '1:75', '1.5:20', '-3']) expect(parseTime(bad), bad).toBeNull();
  });

  it('keep a selection inside the file', () => {
    expect(clampRange({ start: -2, end: 50 }, 10)).toEqual({ start: 0, end: 10 });
    expect(clampRange({ start: 9.99, end: 9.99 }, 10)).toEqual({ start: 9.9, end: 10 });
    expect(clampRange({ start: 6, end: 4 }, 10)).toEqual({ start: 6, end: 6.1 });
  });

  it('name outputs after the input', () => {
    expect(outName('My clip.final.mov', '-trimmed', 'mov')).toBe('My clip.final-trimmed.mov');
    expect(outName('song', '-cut', 'mp3')).toBe('song-cut.mp3');
  });
});

describe('video settings', () => {
  it('keep the container when trimming', () => {
    expect(trimContainer('mov')).toBe('mov');
    expect(trimContainer('webm')).toBe('webm');
    expect(trimContainer('other')).toBe('mp4');
  });

  it('scale by the short side, never up, to even sizes', () => {
    expect(scaledSize(1920, 1080, 720)).toEqual({ w: 1280, h: 720 });
    expect(scaledSize(1080, 1920, 480)).toEqual({ w: 480, h: 854 });
    expect(scaledSize(640, 360, 720)).toEqual({ w: 640, h: 360 });
    expect(scaledSize(641, 361, 'original')).toEqual({ w: 642, h: 362 });
  });

  it('aim a bitrate at a file size', () => {
    // 25 MB over 100 s with 128 kbps sound leaves about 1.81 Mbps for the picture.
    expect(bitrateForSize(25e6, 100, 128_000)).toBe(1_812_000);
    expect(bitrateForSize(1e6, 3600, 128_000)).toBe(100_000);
  });
});

describe('GIF', () => {
  it('keeps the frame rate right with whole hundredths of a second', () => {
    const d = gifDelays(15, 15);
    expect(d.every((x) => x % 10 === 0)).toBe(true);
    expect(d.reduce((a, b) => a + b, 0)).toBe(1000);
    expect(gifDelays(100, 3)).toEqual([20, 20, 20]); // browsers slow anything under 20 ms
  });

  it('takes frames at the chosen rate', () => {
    expect(frameTimes({ start: 1, end: 2 }, 4)).toEqual([1, 1.25, 1.5, 1.75]);
  });

  it('never makes a GIF wider than the video', () => {
    expect(gifSize(1920, 1080, 480)).toEqual({ w: 480, h: 270 });
    expect(gifSize(400, 300, 640)).toEqual({ w: 400, h: 300 });
    expect(gifSize(1920, 1080, 'original')).toEqual({ w: 800, h: 450 });
  });

  it('writes a valid looping GIF', () => {
    const frame = (r: number) => ({ width: 4, height: 2, rgba: new Uint8Array(32).map((_, i) => (i % 4 === 0 ? r : i % 4 === 3 ? 255 : 0)) });
    const bytes = encodeGif([frame(255), frame(0)], [100, 100], 0);
    expect(new TextDecoder().decode(bytes.slice(0, 6))).toBe('GIF89a');
    expect(new TextDecoder().decode(bytes)).toContain('NETSCAPE2.0');
    expect(bytes[bytes.length - 1]).toBe(0x3b);
  });
});

describe('audio cutter', () => {
  const pcm = (): Pcm => ({ sampleRate: 10, channels: [new Float32Array(100).fill(1), new Float32Array(100).fill(-0.5)] });

  it('slices and fades', () => {
    const part = slicePcm(pcm(), { start: 2, end: 6 });
    expect(pcmDuration(part)).toBe(4);
    applyFades(part, 1, 2);
    expect(part.channels[0][0]).toBe(0);
    expect(part.channels[0][10]).toBe(1);
    expect(part.channels[0][39]).toBe(0);
    expect(part.channels[1][15]).toBe(-0.5);
    // Fades longer than the clip never overlap.
    const tiny = applyFades(slicePcm(pcm(), { start: 0, end: 1 }), 5, 5);
    expect(Math.max(...tiny.channels[0])).toBeLessThanOrEqual(1);
  });

  it('measures peaks for the waveform', () => {
    const p = peaks(pcm(), 10);
    expect(p.length).toBe(10);
    expect(p[3]).toBe(1);
  });

  it('saves in the input’s own format where it can', () => {
    expect(defaultAudioFormat({ container: 'wav', audio: null, video: null }, ['mp3', 'wav'])).toBe('wav');
    expect(defaultAudioFormat({ container: 'mp4', audio: null, video: null }, ['mp3', 'wav', 'm4a'])).toBe('m4a');
    expect(defaultAudioFormat({ container: 'mp4', audio: null, video: null }, ['mp3', 'wav'])).toBe('mp3');
    expect(defaultAudioFormat({ container: 'mp3', audio: null, video: null }, ['mp3', 'wav', 'm4a'])).toBe('mp3');
  });

  it('cuts a WAV file end to end', async () => {
    const file = wav(4);
    const info = await openMedia(file);
    expect(info.container).toBe('wav');
    expect(info.duration).toBeCloseTo(4);
    const decoded = await decodeAudio(info);
    expect(decoded.channels.length).toBe(2);
    expect(pcmDuration(decoded)).toBeCloseTo(4, 2);
    const out = await cutAudio(file, decoded, { range: { start: 1, end: 2.5 }, fadeIn: 0.2, fadeOut: 0.2, format: 'wav' });
    expect(out.name).toBe('tone-cut.wav');
    const back = new Input({ source: new BlobSource(out.blob), formats: ALL_FORMATS });
    expect(await back.computeDuration()).toBeCloseTo(1.5, 2);
  });
});
