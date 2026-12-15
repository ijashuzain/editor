// Stopwatch page with laps. Kept in this browser (localStorage), so a reload or a
// closed tab carries on counting.

import { useEffect, useRef, useState } from 'react';
import { Copy, Download, Expand, Flag, Pause, Play, RotateCcw } from 'lucide-react';
import { downloadBlob } from '../image/Shell';
import * as sw from '../../everyday/stopwatch';
import { copyText } from './copy';
import { loadJson, saveJson, shortcuts, toggleFullscreen } from './sound';
import './extras.css';

const KEY = 'editor-stopwatch';

function load(): sw.StopwatchState {
  const s = loadJson<sw.StopwatchState>(KEY);
  return s && Array.isArray(s.laps) && typeof s.base === 'number' ? s : sw.fresh();
}

export default function Stopwatch() {
  const [state, setState] = useState(load);
  const [now, setNow] = useState(() => Date.now());
  const box = useRef<HTMLDivElement>(null);
  const baseTitle = useRef(typeof document === 'undefined' ? '' : document.title);
  const running = state.startedAt !== null;
  const time = sw.elapsed(state, now);

  const save = (next: sw.StopwatchState) => {
    saveJson(KEY, next);
    setState(next);
  };

  // Smooth while running; the time itself comes from the clock.
  useEffect(() => {
    if (!running) return;
    let id = 0;
    const tick = () => {
      setNow(Date.now());
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    // Background tabs pause animation frames; keep the title moving with a slow timer.
    const slow = setInterval(() => document.hidden && setNow(Date.now()), 1000);
    return () => {
      cancelAnimationFrame(id);
      clearInterval(slow);
    };
  }, [running]);

  useEffect(() => {
    document.title = running ? `${sw.watch(time).replace(/\.\d+$/, '')} · Stopwatch` : baseTitle.current;
  }, [running, Math.floor(time / 1000)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const original = baseTitle.current;
    return () => {
      document.title = original;
    };
  }, []);

  const toggle = () => {
    const t = Date.now();
    setNow(t);
    save(running ? sw.stop(state, t) : sw.start(state, t));
  };
  const lapOrReset = () => {
    const t = Date.now();
    setNow(t);
    save(running ? sw.lap(state, t) : sw.fresh());
  };

  useEffect(() => {
    const key = shortcuts({
      ' ': toggle,
      l: () => running && lapOrReset(),
      r: () => !running && lapOrReset(),
      f: () => toggleFullscreen(box.current),
    });
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const rows = sw.lapRows(state.laps);
  // The lap that is still going, shown above the finished ones.
  const current = state.laps.length ? time - state.laps[state.laps.length - 1] : time;

  return (
    <div className="ev xt" ref={box}>
      <div className="xt-watch mono" role="timer" aria-live="off">
        {sw.watch(time)}
      </div>

      <div className="pomo-acts">
        <button className="btn outline xt-side" onClick={lapOrReset} disabled={!running && time === 0} data-tip={running ? 'Lap (L)' : 'Reset (R)'}>
          {running ? <Flag size={16} strokeWidth={1.5} /> : <RotateCcw size={16} strokeWidth={1.5} />}
          {running ? 'Lap' : 'Reset'}
        </button>
        <button className="btn primary pomo-go" onClick={toggle}>
          {running ? <Pause size={18} strokeWidth={2} /> : <Play size={18} strokeWidth={2} />}
          {running ? 'Stop' : time > 0 ? 'Resume' : 'Start'}
        </button>
      </div>

      {state.laps.length > 0 && (
        <table className="uc-table xt-laps">
          <thead>
            <tr>
              <td>Lap</td>
              <td className="mono">Lap time</td>
              <td className="mono">Total</td>
            </tr>
          </thead>
          <tbody>
            <tr className="xt-lap-now">
              <td>{state.laps.length + 1}</td>
              <td className="mono">{sw.watch(current)}</td>
              <td className="mono">{sw.watch(time)}</td>
            </tr>
            {rows.map((r) => (
              <tr key={r.n} className={r.best ? 'xt-best' : r.worst ? 'xt-worst' : ''}>
                <td>
                  {r.n}
                  {r.best && <span className="xt-tag"> fastest</span>}
                  {r.worst && <span className="xt-tag"> slowest</span>}
                </td>
                <td className="mono">{sw.watch(r.split)}</td>
                <td className="mono">{sw.watch(r.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="tool-actions centered">
        <button className="btn" onClick={() => toggleFullscreen(box.current)} data-tip="Full screen (F)">
          <Expand size={15} strokeWidth={1.5} /> Full screen
        </button>
        {state.laps.length > 0 && (
          <>
            <button className="btn" onClick={() => void copyText(sw.lapsCsv(state.laps).replace(/,/g, '\t'), 'Laps copied')}>
              <Copy size={15} strokeWidth={1.5} /> Copy laps
            </button>
            <button className="btn" onClick={() => downloadBlob('laps.csv', new Blob([sw.lapsCsv(state.laps)], { type: 'text/csv' }))}>
              <Download size={15} strokeWidth={1.5} /> Download CSV
            </button>
          </>
        )}
      </div>
      <p className="note xt-keys">Space starts and stops, L marks a lap, R resets.</p>
    </div>
  );
}
