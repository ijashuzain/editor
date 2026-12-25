import { useEffect, useMemo, useRef, useState } from 'react';
import { compile, run, CHEATS, FLAGS, SAMPLES, segments } from '../../dev/regex';
import type { RegexRun } from '../../dev/regex';
import { Check, CopyButton, Pane } from './parts';

export const TIMEOUT = 2000;
const FLAG_HELP: Record<string, string> = {
  g: 'Global: find every match',
  i: 'Ignore case',
  m: 'Multiline: ^ and $ match at each line',
  s: 'Dot matches line breaks too',
  u: 'Unicode',
  y: 'Sticky: match only at the current position',
};
const SAMPLE_TEXT = `Write to hello@example.com or sales@vexellab.dev before 2026-12-31.
Our site: https://editor.is-live.dev · Call +91 98765 43210
Colors: #2383e2 and #fff. Server at 192.168.1.20.`;

type State = { run?: RegexRun; error?: string; slow?: boolean };

/** Runs tests in a worker, replacing it when one takes too long. */
function useRegexWorker(pattern: string, flags: string, text: string, replacement: string | undefined): State & { busy: boolean } {
  const worker = useRef<Worker | null>(null);
  const seq = useRef(0);
  const [state, setState] = useState<State>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => () => worker.current?.terminate(), []);

  useEffect(() => {
    if (!pattern) {
      setState({});
      setBusy(false);
      return;
    }
    // Errors in the pattern itself are found at once, without the worker.
    const c = compile(pattern, flags);
    if ('error' in c) {
      setState({ error: c.error });
      setBusy(false);
      return;
    }
    const id = ++seq.current;
    let timer = 0;
    const start = window.setTimeout(() => {
      if (typeof Worker === 'undefined') {
        // No workers (very old browsers, tests): run here, without the time limit.
        setState({ run: run(c.re, text, replacement) });
        return;
      }
      worker.current ??= new Worker(new URL('../../dev/regex.worker.ts', import.meta.url), { type: 'module' });
      const w = worker.current;
      setBusy(true);
      w.onmessage = (e: MessageEvent<{ id: number; result?: RegexRun; error?: string }>) => {
        if (e.data.id !== seq.current) return;
        window.clearTimeout(timer);
        setBusy(false);
        setState(e.data.error ? { error: e.data.error } : { run: e.data.result });
      };
      w.postMessage({ id, pattern, flags, text, replacement });
      timer = window.setTimeout(() => {
        if (id !== seq.current) return;
        w.terminate();
        worker.current = null;
        setBusy(false);
        setState({ slow: true });
      }, TIMEOUT);
    }, 120);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(timer);
    };
  }, [pattern, flags, text, replacement]);

  return { ...state, busy };
}

export function RegexTool() {
  const [pattern, setPattern] = useState('');
  const [flags, setFlags] = useState('g');
  const [text, setText] = useState('');
  const [replaceOn, setReplaceOn] = useState(false);
  const [replacement, setReplacement] = useState('');
  const res = useRegexWorker(pattern, flags, text, replaceOn ? replacement : undefined);
  const matches = res.run?.matches ?? [];
  const segs = useMemo(() => segments(text, matches), [text, matches]);
  const groupCount = matches.reduce((n, m) => Math.max(n, m.groups.length), 0);

  const toggle = (f: string) => setFlags((cur) => (cur.includes(f) ? cur.replace(f, '') : FLAGS.filter((x) => cur.includes(x) || x === f).join('')));

  return (
    <div className="dev wide">
      <div className="dev-pane">
        <div className="dev-pane-head">
          <label htmlFor="rx-pattern">Pattern</label>
          <span className="spacer" />
          <select
            className="dev-select"
            aria-label="Load an example"
            value=""
            onChange={(e) => {
              const s = SAMPLES[Number(e.target.value)];
              if (!s) return;
              setPattern(s.pattern);
              setFlags(s.flags);
              if (!text) setText(SAMPLE_TEXT);
            }}
          >
            <option value="">Examples…</option>
            {SAMPLES.map((s, i) => (
              <option key={s.name} value={i}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div className={`rx-line${res.error || res.slow ? ' invalid' : ''}`}>
          <span className="rx-slash">/</span>
          <input
            id="rx-pattern"
            className="mono"
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            placeholder="[a-z]+@[a-z]+\.com"
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
          />
          <span className="rx-slash">/{flags}</span>
        </div>
        <div className="rx-flags" role="group" aria-label="Flags">
          {FLAGS.map((f) => (
            <button key={f} className="btn mono" aria-pressed={flags.includes(f)} title={FLAG_HELP[f]} onClick={() => toggle(f)}>
              {f}
            </button>
          ))}
          <span className="spacer" />
          <span className="dev-status inline" role="status">
            {res.error && <span className="bad">{res.error}</span>}
            {res.slow && <span className="bad">Stopped: this pattern took over 2 seconds on this text.</span>}
            {res.run && (
              <span className={matches.length ? 'ok' : 'muted'}>
                {matches.length === 0 ? 'No match' : `${matches.length}${res.run.capped ? '+' : ''} ${matches.length === 1 ? 'match' : 'matches'}`}
              </span>
            )}
            {res.busy && <span className="muted">Testing…</span>}
          </span>
        </div>
      </div>

      <div className="dev-split">
        <Pane
          label="Test text"
          value={text}
          onChange={setText}
          rows={10}
          mono
          placeholder="Paste the text to search in"
          actions={!text ? <button className="btn" onClick={() => setText(SAMPLE_TEXT)}>Try a sample</button> : null}
        />
        <div className="dev-pane">
          <div className="dev-pane-head">
            <span className="dev-label">Matches</span>
          </div>
          <pre className="dev-text mono rx-hl" aria-label="Text with matches highlighted">
            {segs.map((s, i) => (s.match === undefined ? <span key={i}>{s.text}</span> : <mark key={i} className={s.match % 2 ? 'odd' : ''}>{s.text}</mark>))}
            {'\n'}
          </pre>
        </div>
      </div>

      {matches.length > 0 && (
        <div className="dev-card">
          <h2 className="dev-h">Match details</h2>
          <div className="dev-scroll">
            <table className="dev-table rx-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>At</th>
                  <th>Match</th>
                  {Array.from({ length: groupCount }, (_, g) => (
                    <th key={g}>${g + 1}</th>
                  ))}
                  {Object.keys(matches[0].named).map((n) => (
                    <th key={n}>{n}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matches.slice(0, 200).map((m, i) => (
                  <tr key={i}>
                    <td className="muted">{i + 1}</td>
                    <td className="muted mono">{m.index}</td>
                    <td className="mono">{m.text || <span className="muted">(empty)</span>}</td>
                    {Array.from({ length: groupCount }, (_, g) => (
                      <td key={g} className="mono">{m.groups[g] ?? <span className="muted">–</span>}</td>
                    ))}
                    {Object.keys(matches[0].named).map((n) => (
                      <td key={n} className="mono">{m.named[n] ?? <span className="muted">–</span>}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {matches.length > 200 && <p className="note">Showing the first 200 of {matches.length} matches.</p>}
        </div>
      )}

      <div className="dev-card">
        <Check checked={replaceOn} onChange={setReplaceOn}>
          Replace
        </Check>
        {replaceOn && (
          <>
            <input className="dev-field mono" value={replacement} onChange={(e) => setReplacement(e.target.value)} placeholder="Replace with, for example [$1] or $<year>" spellCheck={false} aria-label="Replacement" />
            <Pane label="Result" value={res.run?.replaced ?? ''} readOnly rows={6} actions={<CopyButton text={res.run?.replaced ?? ''} />} />
          </>
        )}
      </div>

      <details className="dev-card rx-cheats">
        <summary>Cheat sheet</summary>
        <table className="dev-table">
          <tbody>
            {CHEATS.map((c) => (
              <tr key={c.token}>
                <th className="mono">{c.token}</th>
                <td>{c.meaning}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
