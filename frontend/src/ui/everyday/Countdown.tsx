// Countdown timer page: a timer you set in hours, minutes and seconds, or a
// countdown to a date. Kept in this browser (localStorage), so a reload carries on.
// A countdown to a date can be shared as a link (?to=…&name=…).

import { useEffect, useRef, useState } from 'react';
import { Bell, Expand, Link2, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import { Check, Options, Row, TextField } from '../image/Shell';
import * as cd from '../../everyday/countdown';
import { clock } from '../../everyday/pomodoro';
import { copyText, toast } from './copy';
import { allowNotifications, bell, loadJson, notify, saveJson, shortcuts, toggleFullscreen, unlockAudio } from './sound';
import './extras.css';

const KEY = 'editor-countdown';

interface Saved {
  mode: 'timer' | 'date';
  timer: cd.CountdownState;
  target: number | null;
  name: string;
  sound: boolean;
  notify: boolean;
}

const DEFAULT: Saved = { mode: 'timer', timer: cd.setLength(5 * 60_000), target: null, name: '', sound: true, notify: false };

function load(): Saved {
  const s = { ...DEFAULT, ...(loadJson<Partial<Saved>>(KEY) ?? {}) };
  // A shared link opens straight on its date.
  try {
    const q = new URLSearchParams(location.search);
    const to = cd.parseLocalInput(q.get('to') ?? '');
    if (Number.isFinite(to)) return { ...s, mode: 'date', target: to, name: (q.get('name') ?? '').slice(0, 80) };
  } catch {
    /* no address to read */
  }
  return s;
}

function presetLabel(ms: number) {
  const m = ms / 60_000;
  return m >= 60 ? `${m / 60} h` : `${m} min`;
}

export default function Countdown() {
  const [saved, setSaved] = useState<Saved>(load);
  const [now, setNow] = useState(() => Date.now());
  const [ended, setEnded] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const baseTitle = useRef(typeof document === 'undefined' ? '' : document.title);
  const { mode, timer } = saved;
  const running = timer.endsAt !== null;
  const left = cd.remaining(timer, now);
  const editing = !running && timer.left === timer.total;

  const save = (next: Partial<Saved>) =>
    setSaved((cur) => {
      const s = { ...cur, ...next };
      saveJson(KEY, s);
      return s;
    });

  // Tick while something is counting; the time itself comes from the clock.
  const ticking = (mode === 'timer' && running) || (mode === 'date' && saved.target !== null);
  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [ticking]);

  // The timer reached zero.
  useEffect(() => {
    if (mode !== 'timer' || !running || left > 0) return;
    save({ timer: { ...timer, endsAt: null, left: 0 } });
    setEnded(true);
    if (saved.sound) bell(3);
    if (saved.notify && document.hidden) notify('Time’s up', `Your ${clock(timer.total)} timer has finished.`, 'editor-countdown');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, running, left]);

  // Time left in the tab title.
  useEffect(() => {
    if (mode === 'timer' && running) document.title = `${clock(left)} · Timer`;
    else if (mode === 'timer' && ended) document.title = '⏰ Time’s up';
    else document.title = baseTitle.current;
  }, [mode, running, left, ended]);
  useEffect(() => {
    const original = baseTitle.current;
    return () => {
      document.title = original;
    };
  }, []);

  const toggle = () => {
    if (mode !== 'timer') return;
    const t = Date.now();
    setNow(t);
    setEnded(false);
    if (saved.sound) unlockAudio();
    if (!running && left <= 0) return save({ timer: cd.start(cd.reset(timer), t) });
    save({ timer: running ? cd.pause(timer, t) : cd.start(timer, t) });
  };
  const resetTimer = () => {
    setEnded(false);
    save({ timer: cd.reset(timer) });
  };
  const setLength = (ms: number) => {
    setEnded(false);
    save({ timer: cd.setLength(ms) });
  };
  const add = (ms: number) => {
    const t = Date.now();
    setNow(t);
    setEnded(false);
    save({ timer: cd.addTime(timer, ms, t) });
  };

  useEffect(() => {
    const key = shortcuts({ ' ': toggle, r: resetTimer, f: () => toggleFullscreen(box.current) });
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const askNotify = async (on: boolean) => {
    if (!on) return save({ notify: false });
    const ok = await allowNotifications();
    if (ok === 'unsupported') return toast('This browser can’t show notifications.', 'error');
    if (ok) save({ notify: true });
    else toast('Notifications are blocked for this site. Allow them in your browser’s site settings.', 'error');
  };

  const parts = cd.toParts(timer.total);
  const setPart = (k: 'h' | 'm' | 's', v: number) => {
    const p = { ...parts, [k]: v };
    setLength(cd.fromParts(p.h, p.m, p.s));
  };

  const shareLink = () => {
    if (saved.target === null) return;
    const q = new URLSearchParams({ to: cd.localInputValue(saved.target) });
    if (saved.name.trim()) q.set('name', saved.name.trim());
    void copyText(`${location.origin}${location.pathname}?${q}`, 'Link copied');
  };

  const R = 108;
  const C = 2 * Math.PI * R;
  const progress = timer.total ? 1 - left / timer.total : 0;
  const u = saved.target !== null ? cd.until(saved.target, now) : null;

  return (
    <div className="ev xt" ref={box}>
      <div className="uc-cats xt-tabs" role="tablist" aria-label="Kind of countdown">
        <button role="tab" className="uc-cat" aria-selected={mode === 'timer'} onClick={() => save({ mode: 'timer' })}>
          Timer
        </button>
        <button role="tab" className="uc-cat" aria-selected={mode === 'date'} onClick={() => save({ mode: 'date' })}>
          Until a date
        </button>
      </div>

      {mode === 'timer' ? (
        <>
          <div className={`pomo-dial xt-dial${ended ? ' xt-ended' : ''}`}>
            <svg viewBox="0 0 240 240" aria-hidden>
              <circle className="pomo-track" cx="120" cy="120" r={R} />
              <circle className="pomo-arc" cx="120" cy="120" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - progress)} transform="rotate(-90 120 120)" />
            </svg>
            <div className="pomo-read">
              {editing ? (
                <div className="xt-set" aria-label="Timer length">
                  {(['h', 'm', 's'] as const).map((k, i) => (
                    <span key={k} className="xt-set-part">
                      {i > 0 && <span className="xt-colon">:</span>}
                      <input
                        className="xt-num mono"
                        type="number"
                        inputMode="numeric"
                        aria-label={k === 'h' ? 'Hours' : k === 'm' ? 'Minutes' : 'Seconds'}
                        min={0}
                        max={k === 'h' ? 99 : 59}
                        value={String(parts[k]).padStart(2, '0')}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => setPart(k, Number(e.target.value))}
                      />
                    </span>
                  ))}
                </div>
              ) : (
                <span className="pomo-time mono" role="timer" aria-live="off">
                  {clock(left)}
                </span>
              )}
              <span className="muted" aria-live="polite">
                {ended ? 'Time’s up' : editing ? 'hours · minutes · seconds' : running ? 'Counting down' : 'Paused'}
              </span>
            </div>
          </div>

          <div className="xt-presets" aria-label="Quick lengths">
            {cd.PRESETS.map((ms) => (
              <button key={ms} className="uc-cat" aria-pressed={timer.total === ms} onClick={() => setLength(ms)}>
                {presetLabel(ms)}
              </button>
            ))}
          </div>

          <div className="pomo-acts">
            <button className="btn icon outline pomo-side" aria-label="Reset" data-tip="Reset (R)" onClick={resetTimer}>
              <RotateCcw size={18} strokeWidth={1.5} />
            </button>
            <button className="btn primary pomo-go" onClick={toggle} disabled={timer.total <= 0}>
              {running ? <Pause size={18} strokeWidth={2} /> : <Play size={18} strokeWidth={2} />}
              {running ? 'Pause' : ended ? 'Restart' : left < timer.total && left > 0 ? 'Resume' : 'Start'}
            </button>
            <button className="btn icon outline pomo-side" aria-label="Add one minute" data-tip="+1 min" onClick={() => add(60_000)}>
              <Plus size={18} strokeWidth={1.5} />
            </button>
          </div>
        </>
      ) : (
        <>
          <Options>
            <Row label="Name">
              <TextField label="What you are counting down to" placeholder="New Year, launch day, holiday…" value={saved.name} onChange={(v) => save({ name: v.slice(0, 80) })} />
            </Row>
            <Row label="Date and time">
              <input
                className="text-field xt-date"
                type="datetime-local"
                aria-label="Date and time to count down to"
                value={saved.target !== null ? cd.localInputValue(saved.target) : ''}
                onChange={(e) => {
                  const t = cd.parseLocalInput(e.target.value);
                  save({ target: Number.isFinite(t) ? t : null });
                }}
              />
            </Row>
          </Options>
          {u ? (
            <div className="xt-until" role="timer" aria-live="off">
              {saved.name.trim() && <p className="xt-until-name">{saved.name.trim()}</p>}
              <div className="xt-until-grid">
                {(
                  [
                    ['d', u.d === 1 ? 'day' : 'days'],
                    ['h', u.h === 1 ? 'hour' : 'hours'],
                    ['m', u.m === 1 ? 'minute' : 'minutes'],
                    ['s', u.s === 1 ? 'second' : 'seconds'],
                  ] as const
                ).map(([k, label]) => (
                  <div key={k} className="xt-until-cell">
                    <span className="xt-until-n mono">{k === 'd' ? u.d : String(u[k]).padStart(2, '0')}</span>
                    <span className="muted">{label}</span>
                  </div>
                ))}
              </div>
              <p className="muted xt-until-when">
                {u.past ? 'Time since' : 'Until'} {new Date(saved.target!).toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'short' })}
              </p>
            </div>
          ) : (
            <p className="muted xt-empty">Pick a date and time to start the countdown.</p>
          )}
        </>
      )}

      <div className="tool-actions centered">
        <button className="btn" onClick={() => toggleFullscreen(box.current)} data-tip="Full screen (F)">
          <Expand size={15} strokeWidth={1.5} /> Full screen
        </button>
        {mode === 'timer' ? (
          <button className="btn" onClick={() => bell()}>
            <Bell size={15} strokeWidth={1.5} /> Test the alarm
          </button>
        ) : (
          <button className="btn" onClick={shareLink} disabled={saved.target === null}>
            <Link2 size={15} strokeWidth={1.5} /> Copy link
          </button>
        )}
      </div>

      {mode === 'timer' && (
        <Options>
          <Row label="">
            <Check checked={saved.sound} onChange={(v) => save({ sound: v })}>
              Ring an alarm when the time is up
            </Check>
          </Row>
          <Row label="">
            <Check checked={saved.notify} onChange={askNotify}>
              Show a notification when this tab is in the background
            </Check>
          </Row>
        </Options>
      )}
    </div>
  );
}
