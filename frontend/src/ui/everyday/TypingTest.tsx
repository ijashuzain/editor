// Typing speed test page. The clock starts with the first key; speed is correct
// characters / 5 per minute. Best scores stay in this browser (localStorage).

import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Shuffle } from 'lucide-react';
import { Privacy, Seg } from '../image/Shell';
import { DEFAULT_DURATION, DURATIONS, band, buildText, charStates, score } from '../../everyday/typing';
import type { Duration, Score } from '../../everyday/typing';
import { loadJson, saveJson } from './sound';
import './extras2.css';

const BEST_KEY = 'editor-typing-best';
const LIVE_AFTER_MS = 3000;
type Best = Partial<Record<Duration, { wpm: number; accuracy: number; at: number }>>;

export default function TypingTest() {
  const [duration, setDuration] = useState<Duration>(DEFAULT_DURATION);
  const [target, setTarget] = useState(() => buildText());
  const [typed, setTyped] = useState('');
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [result, setResult] = useState<(Score & { newBest: boolean }) | null>(null);
  const [best, setBest] = useState<Best>(() => loadJson<Best>(BEST_KEY) ?? {});
  const keys = useRef({ keys: 0, misses: 0 });
  const input = useRef<HTMLTextAreaElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);

  const elapsed = startedAt === null ? 0 : Math.min(now - startedAt, duration * 1000);
  const left = Math.max(0, duration - Math.floor(elapsed / 1000));
  // Speed over the first seconds swings wildly, so it shows once a few seconds have passed.
  const live = startedAt !== null && !result ? score(target, typed, Math.max(elapsed, 1000), keys.current.keys, keys.current.misses) : null;
  const liveWpm = live && elapsed >= LIVE_AFTER_MS ? String(live.wpm) : '–';
  const states = useMemo(() => charStates(target, typed), [target, typed]);

  const restart = (fresh = false) => {
    if (fresh) setTarget(buildText());
    setTyped('');
    setStartedAt(null);
    setResult(null);
    keys.current = { keys: 0, misses: 0 };
    if (box.current) box.current.scrollTop = 0;
    setTimeout(() => input.current?.focus(), 0);
  };

  const finish = (at: number, text: string, start = startedAt) => {
    if (start === null) return;
    const ms = Math.min(at - start, duration * 1000);
    const s = score(target, text, ms, keys.current.keys, keys.current.misses);
    const prev = best[duration];
    const newBest = s.correct > 0 && (!prev || s.wpm > prev.wpm);
    if (newBest) {
      const next = { ...best, [duration]: { wpm: s.wpm, accuracy: s.accuracy, at: Date.now() } };
      setBest(next);
      saveJson(BEST_KEY, next);
    }
    setResult({ ...s, newBest });
  };

  // Tick while running, and stop when time is up. One steady timer for the whole
  // run; it reads the latest text from a ref, so typing doesn't restart it.
  const latest = useRef({ typed, finish });
  latest.current = { typed, finish };
  useEffect(() => {
    if (startedAt === null || result) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t - startedAt >= duration * 1000) latest.current.finish(t, latest.current.typed);
    }, 100);
    return () => clearInterval(id);
  }, [startedAt, result, duration]);

  // Keep the line being typed in view.
  useEffect(() => {
    const b = box.current;
    const c = cursor.current;
    if (!b || !c) return;
    const line = parseFloat(getComputedStyle(c).lineHeight) || 36;
    b.scrollTop = Math.max(0, c.offsetTop - line);
  }, [typed.length]);

  const onChange = (value: string) => {
    if (result) return;
    let t = startedAt;
    if (t === null && value.length > 0) {
      t = Date.now();
      setStartedAt(t);
      setNow(t);
    }
    // Count every new character typed, and the wrong ones, for accuracy.
    if (value.length > typed.length) {
      for (let i = typed.length; i < value.length; i++) {
        keys.current.keys++;
        if (value[i] !== target[i]) keys.current.misses++;
      }
    }
    const v = value.slice(0, target.length);
    setTyped(v);
    if (v.length >= target.length && t !== null) {
      const at = Date.now();
      setNow(at);
      finish(at, v, t);
    }
  };

  const pickDuration = (d: Duration) => {
    setDuration(d);
    restart();
  };

  return (
    <div className="ev ty">
      <div className="ty-top">
        <Seg label="Test length" value={duration} onChange={pickDuration} options={DURATIONS.map((d) => ({ id: d, label: d < 60 ? `${d} s` : `${d / 60} min` }))} />
        <span className="spacer" />
        <div className="ty-stats" aria-live="off">
          <span>
            <b className="mono">{left}</b> s
          </span>
          <span>
            <b className="mono">{liveWpm}</b> WPM
          </span>
          <span>
            <b className="mono">{live ? live.accuracy : 100}</b>%
          </span>
        </div>
      </div>

      {!result ? (
        <div className={`ty-box${startedAt === null ? ' idle' : ''}`} onClick={() => input.current?.focus()}>
          <div className="ty-text" ref={box} aria-hidden>
            {[...target].map((ch, i) => (
              <span key={i} ref={i === typed.length ? cursor : undefined} className={`ty-ch ${states[i]}${i === typed.length ? ' at' : ''}${ch === ' ' && states[i] === 'wrong' ? ' sp' : ''}`}>
                {ch}
              </span>
            ))}
          </div>
          <textarea
            ref={input}
            className="ty-input"
            aria-label={`Type this text: ${target.slice(0, 200)}`}
            value={typed}
            autoFocus
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            onPaste={(e) => e.preventDefault()}
            onDrop={(e) => e.preventDefault()}
            onKeyDown={(e) => {
              if (e.key === 'Escape') restart();
              if (e.key === 'Enter') e.preventDefault();
            }}
            onChange={(e) => onChange(e.target.value.replace(/\n/g, ''))}
          />
          {startedAt === null && <p className="ty-start muted">Start typing to begin. The clock starts with your first key.</p>}
        </div>
      ) : (
        <div className="ty-result" role="status">
          <div className="ty-big">
            <span className="mono">{result.wpm}</span>
            <small>words per minute</small>
          </div>
          <p className="ty-band">
            {band(result.wpm)}
            {result.newBest && <span className="ty-best"> · New personal best</span>}
          </p>
          <div className="ty-grid">
            <div>
              <b className="mono">{result.accuracy}%</b>
              <small>accuracy</small>
            </div>
            <div>
              <b className="mono">{result.raw}</b>
              <small>raw WPM</small>
            </div>
            <div>
              <b className="mono">{result.correct}</b>
              <small>correct characters</small>
            </div>
            <div>
              <b className="mono">{result.wrong}</b>
              <small>mistakes left in</small>
            </div>
          </div>
        </div>
      )}

      <div className="qr-acts ty-acts">
        <button className="btn primary" onClick={() => restart()}>
          <RotateCcw size={15} strokeWidth={1.75} /> {result ? 'Try again' : 'Restart'}
        </button>
        <button className="btn outline" onClick={() => restart(true)}>
          <Shuffle size={15} strokeWidth={1.5} /> New text
        </button>
      </div>
      <p className="note ty-keys">Press Esc to restart. Pasting is turned off.</p>

      {Object.keys(best).length > 0 && (
        <div className="ty-bests">
          <span className="muted">Your best in this browser:</span>
          {DURATIONS.filter((d) => best[d]).map((d) => (
            <span key={d}>
              {d < 60 ? `${d} s` : `${d / 60} min`} <b className="mono">{best[d]!.wpm} WPM</b>
            </span>
          ))}
        </div>
      )}
      <Privacy>Your typing stays in your browser. Best scores are kept only on this device.</Privacy>
    </div>
  );
}
