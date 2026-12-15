// Screen recorder helpers, kept free of the browser's media objects so they can be
// tested. The recording itself uses getDisplayMedia and MediaRecorder in the page;
// nothing is uploaded.

/** Formats to try, best first. MP4 plays almost everywhere; Chrome 126+ and Safari can record it, Firefox records WebM. */
export const MIME_CANDIDATES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a.40.2',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];

export function pickMime(isSupported: (t: string) => boolean, prefer: 'mp4' | 'webm' = 'mp4'): string | null {
  const order = prefer === 'webm' ? [...MIME_CANDIDATES.filter((m) => m.includes('webm')), ...MIME_CANDIDATES.filter((m) => m.includes('mp4'))] : MIME_CANDIDATES;
  for (const m of order) {
    try {
      if (isSupported(m)) return m;
    } catch {
      /* keep looking */
    }
  }
  return null;
}

export const extensionFor = (mime: string) => (mime.startsWith('video/mp4') ? 'mp4' : 'webm');

/** "screen-recording-2026-12-15-14-05.mp4" in local time. */
export function fileName(at: Date, mime: string): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `screen-recording-${at.getFullYear()}-${p(at.getMonth() + 1)}-${p(at.getDate())}-${p(at.getHours())}-${p(at.getMinutes())}.${extensionFor(mime)}`;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

/** 0:07, 12:34, 1:02:03. */
export function duration(ms: number): string {
  const t = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

/** Video bitrate for a quality choice, scaled for the captured size. */
export function videoBitrate(quality: 'standard' | 'high', width: number, height: number): number {
  const px = Math.max(1, width * height);
  const perPx = quality === 'high' ? 4 : 2;
  return Math.round(Math.min(16_000_000, Math.max(1_000_000, px * perPx)));
}

/** Why recording can't start here, or null when it can. */
export function unsupportedReason(env: { hasDisplayMedia: boolean; hasRecorder: boolean; secure: boolean; mobile: boolean }): string | null {
  if (!env.secure) return 'Screen recording needs a secure (https) page.';
  if (env.mobile && !env.hasDisplayMedia) return 'Phones and tablets don’t let websites record the screen. Use your device’s built-in screen recorder, or open this page on a computer.';
  if (!env.hasDisplayMedia) return 'This browser can’t share its screen with a website. Try a recent Chrome, Edge, Firefox or Safari on a computer.';
  if (!env.hasRecorder) return 'This browser can’t record video. Try a recent Chrome, Edge, Firefox or Safari.';
  return null;
}
