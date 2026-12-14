// Opening a video or audio file the person picked: its container, length, size and
// whether this browser can decode it. Reading happens in the browser with Mediabunny
// (MPL-2.0), which reads only the parts of the file it needs.

import { ALL_FORMATS, BlobSource, Input, MATROSKA, MP3, MP4, QTFF, WAVE, WEBM, ADTS, FLAC, OGG } from 'mediabunny';
import type { InputAudioTrack, InputVideoTrack } from 'mediabunny';

export const VIDEO_ACCEPT = 'video/*,.mp4,.mov,.m4v,.webm,.mkv';
export const AUDIO_ACCEPT = 'audio/*,.mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.flac,video/*,.mp4,.mov,.m4v,.webm,.mkv';

export type Container = 'mp4' | 'mov' | 'webm' | 'mkv' | 'mp3' | 'wav' | 'aac' | 'flac' | 'ogg' | 'other';

export interface MediaInfo {
  file: File;
  input: Input;
  container: Container;
  /** Seconds. */
  duration: number;
  video: null | {
    track: InputVideoTrack;
    width: number;
    height: number;
    codec: string | null;
    canDecode: boolean;
  };
  audio: null | {
    track: InputAudioTrack;
    codec: string | null;
    channels: number;
    sampleRate: number;
    canDecode: boolean;
  };
}

const CONTAINERS: [unknown, Container][] = [
  [MP4, 'mp4'],
  [QTFF, 'mov'],
  [WEBM, 'webm'],
  [MATROSKA, 'mkv'],
  [MP3, 'mp3'],
  [WAVE, 'wav'],
  [ADTS, 'aac'],
  [FLAC, 'flac'],
  [OGG, 'ogg'],
];

const looksLikeMedia = (f: File) =>
  /^(video|audio)\//.test(f.type) || /\.(mp4|m4v|mov|webm|mkv|mp3|wav|m4a|aac|ogg|oga|opus|flac)$/i.test(f.name);

export function isMediaFile(f: File, kind: 'video' | 'audio') {
  if (kind === 'video') return f.type.startsWith('video/') || /\.(mp4|m4v|mov|webm|mkv)$/i.test(f.name);
  return looksLikeMedia(f);
}

export async function openMedia(file: File): Promise<MediaInfo> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  let format;
  try {
    format = await input.getFormat();
  } catch {
    throw new Error(`${file.name} is not a video or audio file this tool can read. Try MP4, MOV, WebM, MP3, WAV or M4A.`);
  }
  const container = CONTAINERS.find(([f]) => f === format)?.[1] ?? 'other';
  const [vt, at] = await Promise.all([input.getPrimaryVideoTrack(), input.getPrimaryAudioTrack()]);
  const duration = await input.computeDuration();
  const video = vt
    ? {
        track: vt,
        width: vt.displayWidth,
        height: vt.displayHeight,
        codec: vt.codec,
        canDecode: await vt.canDecode().catch(() => false),
      }
    : null;
  const audio = at
    ? {
        track: at,
        codec: at.codec,
        channels: at.numberOfChannels,
        sampleRate: at.sampleRate,
        canDecode: await at.canDecode().catch(() => false),
      }
    : null;
  if (!video && !audio) throw new Error(`${file.name} has no video or sound in it.`);
  if (!(duration > 0)) throw new Error(`${file.name} looks empty: it has no length.`);
  return { file, input, container, duration, video, audio };
}

export function closeMedia(m: MediaInfo | null) {
  try {
    m?.input.dispose();
  } catch {
    /* already closed */
  }
}

/** Whether this browser has the video encoding and decoding parts (WebCodecs). */
export const hasWebCodecs = () => typeof globalThis.VideoDecoder === 'function' && typeof globalThis.VideoEncoder === 'function';

export const NO_DECODE =
  'This browser can’t decode this video. Try the latest Chrome, Edge or Safari on a computer, or convert the video to MP4 (H.264) first.';
