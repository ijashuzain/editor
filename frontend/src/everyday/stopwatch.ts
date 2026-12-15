// Stopwatch logic, free of React and of real time so it can be tested. The running
// watch stores when it started, so it stays right when the tab sleeps.

export interface StopwatchState {
  /** When running: the time (ms) it was last started. */
  startedAt: number | null;
  /** Time counted before the last start. */
  base: number;
  /** Elapsed time at each lap, oldest first. */
  laps: number[];
}

export const fresh = (): StopwatchState => ({ startedAt: null, base: 0, laps: [] });

export const elapsed = (s: StopwatchState, now: number) => s.base + (s.startedAt === null ? 0 : Math.max(0, now - s.startedAt));

export const start = (s: StopwatchState, now: number): StopwatchState => (s.startedAt !== null ? s : { ...s, startedAt: now });

export const stop = (s: StopwatchState, now: number): StopwatchState => (s.startedAt === null ? s : { ...s, startedAt: null, base: elapsed(s, now) });

/** Marks a lap; only while running. */
export const lap = (s: StopwatchState, now: number): StopwatchState => (s.startedAt === null ? s : { ...s, laps: [...s.laps, elapsed(s, now)] });

export interface LapRow {
  n: number;
  /** This lap's own time. */
  split: number;
  /** Time on the watch at the end of the lap. */
  total: number;
  best: boolean;
  worst: boolean;
}

/** Laps with their own times, newest first; fastest and slowest are marked once there are 2 or more. */
export function lapRows(laps: number[]): LapRow[] {
  const splits = laps.map((t, i) => t - (i ? laps[i - 1] : 0));
  const many = splits.length >= 2;
  const min = Math.min(...splits);
  const max = Math.max(...splits);
  return splits
    .map((split, i) => ({ n: i + 1, split, total: laps[i], best: many && split === min && min !== max, worst: many && split === max && min !== max }))
    .reverse();
}

/** m:ss.cc, or h:mm:ss.cc for an hour or more. Rounds down, like a real stopwatch. */
export function watch(ms: number): string {
  const t = Math.max(0, Math.floor(ms / 10));
  const cs = t % 100;
  const sec = Math.floor(t / 100) % 60;
  const min = Math.floor(t / 6000) % 60;
  const h = Math.floor(t / 360000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${h ? `${h}:${p(min)}` : p(min)}:${p(sec)}.${p(cs)}`;
}

/** Laps as CSV for a spreadsheet, oldest first. */
export function lapsCsv(laps: number[]): string {
  const rows = lapRows(laps).reverse();
  return ['Lap,Lap time,Total time', ...rows.map((r) => `${r.n},${watch(r.split)},${watch(r.total)}`)].join('\n') + '\n';
}
