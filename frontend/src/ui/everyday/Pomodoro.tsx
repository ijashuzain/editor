// Pomodoro timer page. Settings, the running timer and today's count are kept in
// this browser (localStorage), so a reload carries on where it was.

import { useEffect, useRef, useState } from 'react';
import { Bell, Pause, Play, RotateCcw, Settings2, SkipForward } from 'lucide-react';
import { Check, Num, Options, Row } from '../image/Shell';
import { DEFAULTS, PHASE_NAMES, advance, clampMinutes, clock, goTo, initial, lengthOf, pause, remaining, reset, start } from '../../everyday/pomodoro';
import type { Phase, Settings, TimerState } from '../../everyday/pomodoro';
import { toast } from './copy';

const KEY = 'editor-pomodoro';
const today = () => new Date().toDateString();

interface Saved {
  settings: Settings;
  timer: TimerState;
  day: string;
  sessions: number;
}

function load(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
    if (s?.settings && s.timer) {
      const settings = { ...DEFAULTS, ...s.settings };
      return { settings, timer: s.timer, day: s.day, sessions: s.day === today() ? s.sessions : 0 };
    }
  } catch {
    /* fall through to a fresh start */
  }
  return { settings: DEFAULTS, timer: initial(DEFAULTS), day: today(), sessions: 0 };
}

let audio: AudioContext | null = null;
function unlockAudio() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    /* no sound available */
  }
}
/** A soft two-note bell, made in the browser (no sound file). */
function bell() {
  try {
    audio ??= new AudioContext();
    const ctx = audio;
    void ctx.resume();
    [0, 0.35].forEach((delay, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = i ? 660 : 880;
      const t = ctx.currentTime + delay;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 1.5);
    });
  } catch {
    /* no sound available */
  }
}

function notify(title: string, body: string) {
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification(title, { body, tag: 'editor-pomodoro' });
  } catch {
    /* some mobile browsers only allow notifications from a service worker */
  }
}

const ENDED: Record<Phase, [string, string]> = {
  focus: ['Focus session done', 'Time for a break.'],
  short: ['Break over', 'Back to focus.'],
  long: ['Long break over', 'Ready for the next round?'],
};

export default function PomodoroTimer() {
  const [saved, setSaved] = useState<Saved>(load);
  const [now, setNow] = useState(() => Date.now());
  const [showSettings, setShowSettings] = useState(false);
  const { settings, timer } = saved;
  const running = timer.endsAt !== null;
  const left = remaining(timer, now);
  const total = lengthOf(timer.phase, settings);
  const baseTitle = useRef(typeof document === 'undefined' ? '' : document.title);

  const save = (next: Partial<Saved>) =>
    setSaved((cur) => {
      const s = { ...cur, ...next };
      try {
        localStorage.setItem(KEY, JSON.stringify(s));
      } catch {
        /* private mode: keep going without saving */
      }
      return s;
    });

  // Tick while running; the time itself comes from the clock, so a sleeping tab stays right.
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);

  // The phase ended.
  useEffect(() => {
    if (!running || left > 0) return;
    const t = Date.now();
    const ended = timer.phase;
    const day = today();
    const sessions = (saved.day === day ? saved.sessions : 0) + (ended === 'focus' ? 1 : 0);
    // Start the next phase from when this one ended, so a late tick doesn't lose time.
    save({ timer: advance(timer, settings, Math.min(t, timer.endsAt!)), day, sessions });
    if (settings.sound) bell();
    if (settings.notify && document.hidden) notify(...ENDED[ended]);
    setNow(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, left]);

  // Time left in the tab title.
  useEffect(() => {
    document.title = running ? `${clock(left)} · ${PHASE_NAMES[timer.phase]}` : baseTitle.current;
  }, [running, left, timer.phase]);
  useEffect(() => {
    const original = baseTitle.current;
    return () => {
      document.title = original;
    };
  }, []);

  const toggle = () => {
    const t = Date.now();
    setNow(t);
    // Browsers only play sound that a click allowed, so get the audio ready now.
    if (settings.sound) unlockAudio();
    save({ timer: running ? pause(timer, t) : start(timer, t) });
  };
  const skip = () => {
    const t = Date.now();
    setNow(t);
    save({ timer: advance(timer, { ...settings, autoStart: running }, t) });
  };

  // Space, R and N, unless typing in a field.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || el.closest('input, textarea, select, button, [contenteditable]')) return;
      if (e.key === ' ') {
        e.preventDefault();
        toggle();
      } else if (e.key === 'r' || e.key === 'R') save({ timer: reset(timer, settings) });
      else if (e.key === 'n' || e.key === 'N') skip();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const setSetting = <K extends keyof Settings>(k: K, v: Settings[K]) => {
    const next = { ...settings, [k]: v };
    // A stopped timer at its full length follows the new length.
    const fresh = !running && timer.left === lengthOf(timer.phase, settings);
    save({ settings: next, timer: fresh ? reset(timer, next) : timer });
  };

  const askNotify = async (on: boolean) => {
    if (!on) return setSetting('notify', false);
    if (typeof Notification === 'undefined') return toast('This browser can’t show notifications.', 'error');
    const p = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    if (p === 'granted') setSetting('notify', true);
    else toast('Notifications are blocked for this site. Allow them in your browser’s site settings.', 'error');
  };

  const R = 108;
  const C = 2 * Math.PI * R;
  const progress = total ? 1 - left / total : 0;
  const longEvery = Math.max(1, settings.longEvery);

  return (
    <div className="ev pomo">
      <div className="pomo-phases" role="tablist" aria-label="Session">
        {(['focus', 'short', 'long'] as Phase[]).map((p) => (
          <button key={p} role="tab" aria-selected={timer.phase === p} className="uc-cat" onClick={() => save({ timer: goTo(timer, p, settings) })}>
            {PHASE_NAMES[p]}
          </button>
        ))}
      </div>

      <div className={`pomo-dial ${timer.phase}`}>
        <svg viewBox="0 0 240 240" aria-hidden>
          <circle className="pomo-track" cx="120" cy="120" r={R} />
          <circle className="pomo-arc" cx="120" cy="120" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - progress)} transform="rotate(-90 120 120)" />
        </svg>
        <div className="pomo-read">
          <span className="pomo-time mono" role="timer" aria-live="off">
            {clock(left)}
          </span>
          <span className="muted">{PHASE_NAMES[timer.phase]}</span>
        </div>
      </div>

      <div className="pomo-dots" aria-label={`${timer.done % longEvery} of ${longEvery} focus sessions before a long break`}>
        {Array.from({ length: longEvery }, (_, i) => (
          <span key={i} className={i < timer.done % longEvery || (timer.phase === 'long' && i < longEvery) ? 'on' : ''} />
        ))}
      </div>

      <div className="pomo-acts">
        <button className="btn icon outline pomo-side" aria-label="Reset this session" data-tip="Reset (R)" onClick={() => save({ timer: reset(timer, settings) })}>
          <RotateCcw size={18} strokeWidth={1.5} />
        </button>
        <button className="btn primary pomo-go" onClick={toggle}>
          {running ? <Pause size={18} strokeWidth={2} /> : <Play size={18} strokeWidth={2} />}
          {running ? 'Pause' : left < total ? 'Resume' : 'Start'}
        </button>
        <button className="btn icon outline pomo-side" aria-label="Skip to the next session" data-tip="Next (N)" onClick={skip}>
          <SkipForward size={18} strokeWidth={1.5} />
        </button>
      </div>

      <p className="pomo-count muted">
        {saved.sessions === 0 ? 'No focus sessions finished today yet.' : `${saved.sessions} focus session${saved.sessions === 1 ? '' : 's'} finished today.`}
      </p>

      <div className="tool-actions centered">
        <button className="btn" aria-expanded={showSettings} onClick={() => setShowSettings((v) => !v)}>
          <Settings2 size={15} strokeWidth={1.5} /> Settings
        </button>
        <button className="btn" onClick={bell}>
          <Bell size={15} strokeWidth={1.5} /> Test the bell
        </button>
      </div>

      {showSettings && (
        <Options>
          <Row label="Focus">
            <Num label="Focus minutes" min={1} max={180} value={settings.focus} onChange={(v) => setSetting('focus', clampMinutes(v))} suffix="min" />
          </Row>
          <Row label="Short break">
            <Num label="Short break minutes" min={1} max={60} value={settings.short} onChange={(v) => setSetting('short', clampMinutes(v, 60))} suffix="min" />
          </Row>
          <Row label="Long break">
            <Num label="Long break minutes" min={1} max={120} value={settings.long} onChange={(v) => setSetting('long', clampMinutes(v, 120))} suffix="min" />
          </Row>
          <Row label="Long break after">
            <Num label="Focus sessions before a long break" min={1} max={12} value={settings.longEvery} onChange={(v) => setSetting('longEvery', clampMinutes(v, 12))} suffix="sessions" />
          </Row>
          <Row label="">
            <Check checked={settings.autoStart} onChange={(v) => setSetting('autoStart', v)}>
              Start the next session by itself
            </Check>
          </Row>
          <Row label="">
            <Check checked={settings.sound} onChange={(v) => setSetting('sound', v)}>
              Ring a bell when a session ends
            </Check>
          </Row>
          <Row label="">
            <Check checked={settings.notify} onChange={askNotify}>
              Show a notification when this tab is in the background
            </Check>
          </Row>
          <div className="tool-actions">
            <button className="btn outline" onClick={() => save({ settings: DEFAULTS, timer: initial(DEFAULTS) })}>
              Back to 25 / 5 / 15
            </button>
          </div>
        </Options>
      )}
    </div>
  );
}
