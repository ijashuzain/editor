// Countdown timer logic, kept free of React and of real time so it can be tested.
// Like the pomodoro timer, a running countdown stores when it ends rather than a
// counter that ticks, so it stays right when the tab sleeps in the background.

export interface CountdownState {
  /** The length that was set, in ms. */
  total: number;
  /** When running: the time (ms) it ends. */
  endsAt: number | null;
  /** When paused or not started: milliseconds left. */
  left: number;
}

export const MAX_MS = 100 * 3600_000 - 1000;

export const PRESETS = [1, 3, 5, 10, 15, 30, 60].map((m) => m * 60_000);

/** Hours, minutes and seconds to ms, each clamped to a sensible range. */
export function fromParts(h: number, m: number, s: number): number {
  const n = (v: number, max: number) => (Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);
  return Math.min(MAX_MS, (n(h, 99) * 3600 + n(m, 59) * 60 + n(s, 59)) * 1000);
}

export function toParts(ms: number): { h: number; m: number; s: number } {
  const t = Math.max(0, Math.round(ms / 1000));
  return { h: Math.floor(t / 3600), m: Math.floor((t % 3600) / 60), s: t % 60 };
}

export const setLength = (ms: number): CountdownState => ({ total: ms, endsAt: null, left: ms });

export const remaining = (t: CountdownState, now: number) => (t.endsAt === null ? t.left : Math.max(0, t.endsAt - now));

export const start = (t: CountdownState, now: number): CountdownState => (t.endsAt !== null || t.left <= 0 ? t : { ...t, endsAt: now + t.left });

export const pause = (t: CountdownState, now: number): CountdownState => (t.endsAt === null ? t : { ...t, endsAt: null, left: remaining(t, now) });

export const reset = (t: CountdownState): CountdownState => setLength(t.total);

/** Add (or with a negative number, take away) time; a running timer keeps running. */
export function addTime(t: CountdownState, ms: number, now: number): CountdownState {
  const left = Math.min(MAX_MS, Math.max(0, remaining(t, now) + ms));
  const total = Math.max(t.total, left);
  return t.endsAt === null ? { total, endsAt: null, left } : { total, endsAt: now + left, left };
}

/** Days, hours, minutes and seconds left until a moment, for the "until a date" mode. */
export function until(target: number, now: number): { past: boolean; d: number; h: number; m: number; s: number } {
  const diff = target - now;
  const t = Math.ceil(Math.abs(diff) / 1000);
  return { past: diff <= 0, d: Math.floor(t / 86400), h: Math.floor((t % 86400) / 3600), m: Math.floor((t % 3600) / 60), s: t % 60 };
}

/** The value for an <input type="datetime-local"> in local time. */
export function localInputValue(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Reads "2026-12-31T23:59" (local time) or a full ISO time. NaN when it isn't a date. */
export function parseLocalInput(v: string): number {
  if (!v) return NaN;
  return new Date(v).getTime();
}
