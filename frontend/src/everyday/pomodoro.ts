// Pomodoro timer logic, kept free of React and of real time so it can be tested.
// The timer stores when the running phase ends, not a counter that ticks, so it
// stays right when the tab sleeps in the background.

export type Phase = 'focus' | 'short' | 'long';

export interface Settings {
  /** Minutes. */
  focus: number;
  short: number;
  long: number;
  /** A long break after this many focus sessions. */
  longEvery: number;
  autoStart: boolean;
  sound: boolean;
  notify: boolean;
}

export const DEFAULTS: Settings = { focus: 25, short: 5, long: 15, longEvery: 4, autoStart: false, sound: true, notify: false };

export interface TimerState {
  phase: Phase;
  /** Focus sessions finished in this cycle (resets after a long break). */
  done: number;
  /** When running: the time (ms) the phase ends. */
  endsAt: number | null;
  /** When paused or not started: milliseconds left. */
  left: number;
}

export const PHASE_NAMES: Record<Phase, string> = { focus: 'Focus', short: 'Short break', long: 'Long break' };

export const lengthOf = (p: Phase, s: Settings) => Math.round((p === 'focus' ? s.focus : p === 'short' ? s.short : s.long) * 60_000);

export const initial = (s: Settings): TimerState => ({ phase: 'focus', done: 0, endsAt: null, left: lengthOf('focus', s) });

export const remaining = (t: TimerState, now: number) => (t.endsAt === null ? t.left : Math.max(0, t.endsAt - now));

export const start = (t: TimerState, now: number): TimerState => (t.endsAt !== null ? t : { ...t, endsAt: now + t.left });

export const pause = (t: TimerState, now: number): TimerState => (t.endsAt === null ? t : { ...t, endsAt: null, left: remaining(t, now) });

/** Back to the start of the current phase, stopped. */
export const reset = (t: TimerState, s: Settings): TimerState => ({ ...t, endsAt: null, left: lengthOf(t.phase, s) });

/** Switch to a phase by hand, stopped at its full length. */
export const goTo = (t: TimerState, phase: Phase, s: Settings): TimerState => ({ ...t, phase, endsAt: null, left: lengthOf(phase, s) });

/** What comes after a phase. */
export function nextPhase(t: TimerState, s: Settings): { phase: Phase; done: number } {
  if (t.phase !== 'focus') return { phase: 'focus', done: t.phase === 'long' ? 0 : t.done };
  const done = t.done + 1;
  return { phase: done >= Math.max(1, s.longEvery) ? 'long' : 'short', done };
}

/**
 * The phase ended (or was skipped) at `now`: move on to the next one, and keep the
 * clock running when auto-start is on.
 */
export function advance(t: TimerState, s: Settings, now: number): TimerState {
  const { phase, done } = nextPhase(t, s);
  const left = lengthOf(phase, s);
  return { phase, done, left, endsAt: s.autoStart ? now + left : null };
}

/** mm:ss, or h:mm:ss for an hour or more. Rounds up, so 0:00 shows only at the end. */
export function clock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? `${h}:` : ''}${mm.padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export const clampMinutes = (v: number, max = 180) => (Number.isFinite(v) ? Math.min(max, Math.max(1, Math.round(v))) : 1);
