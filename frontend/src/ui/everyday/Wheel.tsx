// Wheel spinner page. The winner is picked with the browser's secure random source
// before the wheel turns, then the wheel is turned to stop on it. Entries are kept
// in this browser (localStorage).

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownAZ, Shuffle, Trash2, X } from 'lucide-react';
import { Check } from '../image/Shell';
import * as wh from '../../everyday/wheel';
import { track } from '../../analytics';
import { bell, loadJson, saveJson, unlockAudio } from './sound';
import './extras.css';

const KEY = 'editor-wheel';
const START = 'Alice\nBob\nCharlie\nDiana\nEthan\nFatima';

interface Saved {
  text: string;
  removeWinner: boolean;
  sound: boolean;
  history: string[];
}

const DEFAULT: Saved = { text: START, removeWinner: false, sound: true, history: [] };

const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function label(text: string, n: number) {
  const max = n > 24 ? 10 : n > 12 ? 14 : 20;
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export default function Wheel() {
  const [saved, setSaved] = useState<Saved>(() => ({ ...DEFAULT, ...(loadJson<Partial<Saved>>(KEY) ?? {}) }));
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<{ text: string; index: number } | null>(null);
  const [duration, setDuration] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const entries = useMemo(() => wh.parseEntries(saved.text), [saved.text]);
  const n = entries.length;

  const save = (next: Partial<Saved>) =>
    setSaved((cur) => {
      const s = { ...cur, ...next };
      saveJson(KEY, s);
      return s;
    });

  useEffect(() => () => clearTimeout(timer.current), []);

  const spin = () => {
    if (spinning || n < 2) return;
    if (saved.sound) unlockAudio();
    setWinner(null);
    const index = wh.randomIndex(n);
    const quick = reducedMotion();
    const ms = quick ? 600 : 4800 + wh.random01() * 900;
    const turns = quick ? 1 : 6 + wh.randomIndex(3);
    setDuration(ms);
    setRotation((r) => wh.targetRotation(r, index, n, turns, wh.random01()));
    setSpinning(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setSpinning(false);
      const text = entries[index];
      setWinner({ text, index });
      if (saved.sound) bell();
      track('export');
      save({ history: [text, ...saved.history].slice(0, 20) });
      if (saved.removeWinner) removeAt(index);
    }, ms + 50);
  };

  const removeAt = (index: number) => {
    const list = [...entries];
    list.splice(index, 1);
    save({ text: list.join('\n') });
  };

  const C = 200;
  const R = 190;
  const seg = 360 / Math.max(1, n);
  const font = n > 40 ? 9 : n > 24 ? 11 : n > 12 ? 13 : 16;

  return (
    <div className="ev xt wheel-layout">
      <div className="wheel-side">
        <div className="wheel-box">
          <div className="wheel-pointer" aria-hidden />
          <button className="wheel-btn" onClick={spin} disabled={spinning || n < 2} aria-label={n < 2 ? 'Add at least two entries to spin' : 'Spin the wheel'}>
            <svg
              viewBox="0 0 400 400"
              className="wheel-svg"
              style={{ transform: `rotate(${rotation}deg)`, transition: spinning ? `transform ${duration}ms cubic-bezier(0.12, 0.6, 0.12, 1)` : 'none' }}
              aria-hidden
            >
              {n === 0 ? (
                <circle cx={C} cy={C} r={R} fill="var(--surface)" />
              ) : (
                entries.map((e, i) => {
                  const a0 = i * seg;
                  const mid = a0 + seg / 2;
                  const color = wh.COLORS[(n % wh.COLORS.length === 1 && i === n - 1 ? i + 1 : i) % wh.COLORS.length];
                  return (
                    <g key={i}>
                      <path d={wh.slicePath(C, R, a0, a0 + seg)} fill={color} stroke="#fff" strokeWidth={n > 60 ? 0.5 : 1.5} />
                      {n <= 80 && (
                        <text
                          x={C + 28}
                          y={C}
                          transform={`rotate(${mid - 90} ${C} ${C})`}
                          dominantBaseline="middle"
                          fontSize={font}
                          fill="#fff"
                          className="wheel-label"
                          style={{ fontWeight: 500 }}
                        >
                          {label(e, n)}
                        </text>
                      )}
                    </g>
                  );
                })
              )}
              <circle cx={C} cy={C} r={26} fill="var(--bg)" stroke="var(--border)" />
            </svg>
            <span className="wheel-hub">{spinning ? '' : 'Spin'}</span>
          </button>
        </div>
        <div className="wheel-result" aria-live="polite">
          {winner ? (
            <>
              <span className="muted">The wheel picked</span>
              <strong className="wheel-winner">{winner.text}</strong>
              {!saved.removeWinner && entries[winner.index] === winner.text && (
                <button
                  className="btn"
                  onClick={() => {
                    removeAt(winner.index);
                    setWinner(null);
                  }}
                >
                  <X size={14} strokeWidth={1.5} /> Remove it from the wheel
                </button>
              )}
            </>
          ) : (
            <span className="muted">{n < 2 ? 'Add at least two entries.' : spinning ? 'Spinning…' : 'Click the wheel or press Spin.'}</span>
          )}
        </div>
      </div>

      <div className="wheel-form">
        <label className="xt-label" htmlFor="wheel-entries">
          Entries <span className="muted">({n}, one per line)</span>
        </label>
        <textarea id="wheel-entries" className="text-field qr-area wheel-area" value={saved.text} disabled={spinning} onChange={(e) => save({ text: e.target.value })} spellCheck={false} />
        <div className="tool-actions">
          <button className="btn primary" onClick={spin} disabled={spinning || n < 2}>
            Spin
          </button>
          <button className="btn" onClick={() => save({ text: wh.shuffle(entries).join('\n') })} disabled={spinning || n < 2}>
            <Shuffle size={15} strokeWidth={1.5} /> Shuffle
          </button>
          <button className="btn" onClick={() => save({ text: [...entries].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).join('\n') })} disabled={spinning || n < 2}>
            <ArrowDownAZ size={15} strokeWidth={1.5} /> Sort
          </button>
          <button className="btn" onClick={() => save({ text: '' })} disabled={spinning || n === 0}>
            <Trash2 size={15} strokeWidth={1.5} /> Clear
          </button>
        </div>
        <div className="tool-actions">
          <span className="muted xt-small">Quick wheels:</span>
          <button className="uc-cat" disabled={spinning} onClick={() => save({ text: wh.yesNo })}>
            Yes or no
          </button>
          <button className="uc-cat" disabled={spinning} onClick={() => save({ text: wh.numbers(10) })}>
            1 to 10
          </button>
          <button className="uc-cat" disabled={spinning} onClick={() => save({ text: START })}>
            Names
          </button>
        </div>
        <div className="xt-checks">
          <Check checked={saved.removeWinner} onChange={(v) => save({ removeWinner: v })}>
            Remove the winner after each spin
          </Check>
          <Check checked={saved.sound} onChange={(v) => save({ sound: v })}>
            Play a sound when it stops
          </Check>
        </div>
        {saved.history.length > 0 && (
          <div className="wheel-history">
            <div className="xt-label">
              Earlier results{' '}
              <button className="btn xt-link" onClick={() => save({ history: [] })}>
                Clear
              </button>
            </div>
            <ol>
              {saved.history.map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}
