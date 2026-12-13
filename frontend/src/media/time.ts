// Times for the video and audio tools: shown as m:ss.s (or h:mm:ss.s) and typed the
// same way, or as plain seconds.

/** 75.25 -> "1:15.3"; with `tenths` false -> "1:15". */
export function fmtTime(sec: number, tenths = true): string {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  // Round once, at the precision shown, so 59.96 becomes "1:00.0" and not "0:60.0".
  const unit = tenths ? 10 : 1;
  const total = Math.round(sec * unit);
  const whole = Math.floor(total / unit);
  const frac = total % unit;
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = whole % 60;
  const ss = String(s).padStart(2, '0') + (tenths ? `.${frac}` : '');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** "1:15.3", "75.3", "1:02:03" -> seconds; null when it isn't a time. */
export function parseTime(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (!t) return null;
  const parts = t.split(':');
  if (parts.length > 3 || parts.some((p) => !/^\d+(\.\d*)?$/.test(p))) return null;
  const nums = parts.map(Number);
  // Only the last part may have a fraction, and minutes/seconds after the first part stay under 60.
  if (nums.slice(0, -1).some((n, i) => !Number.isInteger(n) || (i > 0 && n >= 60))) return null;
  if (parts.length > 1 && nums[nums.length - 1] >= 60) return null;
  return nums.reduce((acc, n) => acc * 60 + n, 0);
}

export interface Range {
  start: number;
  end: number;
}

/** Keeps a selection inside 0..duration, at least `min` seconds long, start before end. */
export function clampRange(r: Range, duration: number, min = 0.1): Range {
  const d = Math.max(0, duration);
  const m = Math.min(min, d);
  let start = Math.min(Math.max(0, r.start), d - m);
  let end = Math.min(Math.max(r.end, start + m), d);
  if (end - start < m) start = Math.max(0, end - m);
  // Avoid floating dust like 2.0000000004.
  start = Math.round(start * 1000) / 1000;
  end = Math.round(end * 1000) / 1000;
  return { start, end };
}

/** "My clip.final.mov" + "-trimmed", "mp4" -> "My clip.final-trimmed.mp4". */
export function outName(fileName: string, suffix: string, ext: string): string {
  const base = fileName.replace(/\.[^./\\]+$/, '') || 'file';
  return `${base}${suffix}.${ext}`;
}
