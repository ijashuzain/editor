import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, RefreshCw, Undo2 } from 'lucide-react';
import { countText, formatDuration, keywords } from '../../text/count';
import { CASES, convertCase } from '../../text/case';
import type { CaseId } from '../../text/case';
import { LOREM_MAX, lorem } from '../../text/lorem';
import type { LoremUnit } from '../../text/lorem';
import { HIGHLIGHT_LIMIT, buildPattern, findMatches, replaceAll } from '../../text/replace';
import { compareText } from '../../text/compare';
import type { Comparison, Part, Row } from '../../text/compare';
import { useEditor } from '../../store';
import { track } from '../../analytics';
import { Bar, Check, Choice, ClearButton, CopyButton, DownloadButton, OpenButton, TextBox, useStoredText } from './common';

const fmt = (n: number) => n.toLocaleString();

/* ---------- word counter ---------- */

export function WordCounter() {
  const [text, setText] = useStoredText('count');
  const deferred = useDeferredValue(text);
  const s = useMemo(() => countText(deferred), [deferred]);
  const [skipCommon, setSkipCommon] = useState(true);
  const top = useMemo(() => keywords(deferred, { skipCommon }), [deferred, skipCommon]);

  const cells: [string, string][] = [
    ['Words', fmt(s.words)],
    ['Characters', fmt(s.characters)],
    ['Without spaces', fmt(s.charactersNoSpaces)],
    ['Sentences', fmt(s.sentences)],
    ['Paragraphs', fmt(s.paragraphs)],
    ['Reading time', formatDuration(s.readingSeconds)],
  ];
  return (
    <div className="txt">
      <dl className="txt-stats" aria-live="polite">
        {cells.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <TextBox label="Your text" hideLabel value={text} onChange={setText} placeholder="Type or paste your text here" rows={14} />
      <Bar>
        <span className="txt-meta">
          {fmt(s.lines)} {s.lines === 1 ? 'line' : 'lines'} · speaking time {formatDuration(s.speakingSeconds)}
        </span>
        <span className="grow" />
        <OpenButton onText={setText} />
        <CopyButton text={text} />
        <ClearButton disabled={!text} onClear={() => setText('')} />
      </Bar>
      {top.length > 0 && (
        <section className="txt-panel">
          <div className="txt-panel-head">
            <h2>Most used words</h2>
            <Check checked={skipCommon} onChange={setSkipCommon}>
              Leave out common words
            </Check>
          </div>
          <table className="txt-table">
            <thead>
              <tr>
                <th>Word</th>
                <th>Times</th>
                <th>Share</th>
              </tr>
            </thead>
            <tbody>
              {top.map((k) => (
                <tr key={k.word}>
                  <td>{k.word}</td>
                  <td>{fmt(k.count)}</td>
                  <td>
                    <span className="txt-share">
                      <span style={{ width: `${Math.min(100, k.percent * 4)}%` }} />
                    </span>
                    {k.percent.toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}

/* ---------- case converter ---------- */

export function CaseConverter() {
  const [text, setText] = useStoredText('case');
  const [undo, setUndo] = useState<string | null>(null);
  const [last, setLast] = useState<CaseId | null>(null);

  const apply = (id: CaseId) => {
    const next = convertCase(text, id);
    if (next !== text) setUndo(text);
    setText(next);
    setLast(id);
  };
  const edit = (v: string) => {
    setText(v);
    setUndo(null);
    setLast(null);
  };
  return (
    <div className="txt">
      <TextBox label="Your text" hideLabel value={text} onChange={edit} placeholder="Type or paste your text, then pick a case below" rows={10} />
      <div className="txt-cases" role="group" aria-label="Change to">
        {CASES.map((c) => (
          <button key={c.id} className="btn outline" aria-pressed={last === c.id} disabled={!text} onClick={() => apply(c.id)} title={c.example}>
            {c.label}
          </button>
        ))}
      </div>
      <Bar>
        <button className="btn" disabled={undo === null} onClick={() => {
          setText(undo ?? text);
          setUndo(null);
          setLast(null);
        }}>
          <Undo2 size={15} strokeWidth={1.5} /> Undo
        </button>
        <span className="grow" />
        <OpenButton onText={edit} />
        <DownloadButton text={text} name="text.txt" />
        <CopyButton text={text} primary />
      </Bar>
    </div>
  );
}

/* ---------- compare ---------- */

function Parts({ parts, text }: { parts?: Part[]; text: string }) {
  if (!parts) return <>{text || ' '}</>;
  return (
    <>
      {parts.map((p, i) => (p.changed ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))}
      {!text && ' '}
    </>
  );
}

/** Most rows drawn at once; a page with more would get slow to scroll. */
const ROW_LIMIT = 5000;

function DiffRows({ rows }: { rows: Row[] }) {
  const [open, setOpen] = useState<Set<number>>(new Set());
  useEffect(() => setOpen(new Set()), [rows]);
  const flat: { row: Row; key: string }[] = [];
  rows.forEach((r, i) => {
    if (r.type === 'skip' && open.has(i)) r.rows.forEach((x, j) => flat.push({ row: x, key: `${i}.${j}` }));
    else flat.push({ row: r, key: String(i) });
  });
  const shown = flat.slice(0, ROW_LIMIT);
  return (
    <div className="txt-diff">
      {shown.map(({ row, key }) => {
        if (row.type === 'skip')
          return (
            <button key={key} className="txt-skip" onClick={() => setOpen(new Set(open).add(Number(key)))}>
              Show {fmt(row.count)} unchanged {row.count === 1 ? 'line' : 'lines'}
            </button>
          );
        const oldNo = row.type === 'add' ? '' : row.oldNo;
        const newNo = row.type === 'del' ? '' : row.newNo;
        const sign = row.type === 'add' ? '+' : row.type === 'del' ? '−' : ' ';
        return (
          <div key={key} className={`txt-line ${row.type}`}>
            <span className="ln">{oldNo}</span>
            <span className="ln">{newNo}</span>
            <span className="sign" aria-label={row.type === 'add' ? 'added' : row.type === 'del' ? 'removed' : undefined}>
              {sign}
            </span>
            <code>{row.type === 'same' ? row.text || ' ' : <Parts parts={row.parts} text={row.text} />}</code>
          </div>
        );
      })}
      {flat.length > ROW_LIMIT && <p className="txt-meta txt-more">Showing the first {fmt(ROW_LIMIT)} lines of the result.</p>}
    </div>
  );
}

export function TextCompare() {
  const [a, setA] = useStoredText('compare-a');
  const [b, setB] = useStoredText('compare-b');
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false);
  const [result, setResult] = useState<Comparison | null | 'too-big'>(null);
  const [ran, setRan] = useState(false);

  const run = () => {
    const r = compareText(a, b, { ignoreCase, ignoreWhitespace });
    setResult(r ?? 'too-big');
    setRan(true);
    if (!r) track('error');
  };
  // Once compared, changing an option compares again.
  useEffect(() => {
    if (ran) run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ignoreCase, ignoreWhitespace]);
  // Editing either text hides a result that no longer matches it.
  useEffect(() => {
    setResult(null);
    setRan(false);
  }, [a, b]);

  return (
    <div className="txt">
      <div className="txt-pair">
        <TextBox label="Original text" value={a} onChange={setA} placeholder="Paste the original here" rows={12} mono />
        <TextBox label="Changed text" value={b} onChange={setB} placeholder="Paste the changed version here" rows={12} mono />
      </div>
      <Bar>
        <Check checked={ignoreCase} onChange={setIgnoreCase}>
          Ignore capitals
        </Check>
        <Check checked={ignoreWhitespace} onChange={setIgnoreWhitespace}>
          Ignore spacing
        </Check>
        <span className="grow" />
        <button className="btn" disabled={!a && !b} onClick={() => {
          setA(b);
          setB(a);
        }}>
          <ArrowLeftRight size={15} strokeWidth={1.5} /> Swap
        </button>
        <ClearButton disabled={!a && !b} onClear={() => {
          setA('');
          setB('');
        }} />
        <button className="btn primary" disabled={!a && !b} onClick={run}>
          Compare
        </button>
      </Bar>
      {result === 'too-big' && (
        <p className="txt-status error">These texts are too long and too different to compare in the browser. Try comparing them a part at a time.</p>
      )}
      {result && result !== 'too-big' && (
        <section className="txt-panel" aria-live="polite">
          <div className="txt-panel-head">
            <h2>{result.identical ? 'No differences' : 'Differences'}</h2>
            {!result.identical && (
              <span className="txt-meta">
                <span className="txt-count del">−{fmt(result.removed)} removed</span>
                <span className="txt-count add">+{fmt(result.added)} added</span>
              </span>
            )}
          </div>
          {result.identical ? (
            <p className="txt-meta">
              The two texts are the same{ignoreCase || ignoreWhitespace ? ', apart from what you chose to ignore' : ''}.
            </p>
          ) : (
            <DiffRows rows={result.rows} />
          )}
        </section>
      )}
    </div>
  );
}

/* ---------- lorem ipsum ---------- */

const UNITS: { id: LoremUnit; label: string }[] = [
  { id: 'paragraphs', label: 'Paragraphs' },
  { id: 'sentences', label: 'Sentences' },
  { id: 'words', label: 'Words' },
  { id: 'list', label: 'List items' },
];
const DEFAULT_COUNT: Record<LoremUnit, number> = { paragraphs: 3, sentences: 5, words: 50, list: 5 };

export function LoremIpsum() {
  const [unit, setUnit] = useState<LoremUnit>('paragraphs');
  const [count, setCount] = useState<number | ''>(3);
  const [classicStart, setClassicStart] = useState(true);
  const [format, setFormat] = useState<'plain' | 'html'>('plain');
  const [seed, setSeed] = useState(1);
  const n = typeof count === 'number' && count > 0 ? Math.min(count, LOREM_MAX[unit]) : 1;
  const text = useMemo(() => lorem({ unit, count: n, classicStart, html: format === 'html', seed }), [unit, n, classicStart, format, seed]);

  return (
    <div className="txt">
      <div className="txt-opts">
        <Choice
          label="Amount of"
          value={unit}
          options={UNITS}
          onChange={(u) => {
            setUnit(u);
            setCount(DEFAULT_COUNT[u]);
          }}
        />
        <label className="txt-num">
          <span>How many</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={LOREM_MAX[unit]}
            value={count}
            onChange={(e) => setCount(e.target.value === '' ? '' : Math.max(0, Math.floor(Number(e.target.value))))}
          />
        </label>
        <Choice
          label="Format"
          value={format}
          options={[
            { id: 'plain', label: 'Plain text' },
            { id: 'html', label: 'HTML' },
          ]}
          onChange={setFormat}
        />
        <Check checked={classicStart} onChange={setClassicStart}>
          Start with “Lorem ipsum”
        </Check>
      </div>
      <TextBox label="Placeholder text" hideLabel value={text} readOnly rows={12} mono={format === 'html'} />
      <Bar>
        <span className="txt-meta">
          {fmt(countText(text.replace(/<[^>]+>/g, ' ')).words)} words
        </span>
        <span className="grow" />
        <button className="btn" onClick={() => setSeed(Math.floor(Math.random() * 2 ** 31))}>
          <RefreshCw size={15} strokeWidth={1.5} /> New text
        </button>
        <DownloadButton text={text} name={format === 'html' ? 'lorem-ipsum.html' : 'lorem-ipsum.txt'} type={format === 'html' ? 'text/html' : 'text/plain'} />
        <CopyButton text={text} primary />
      </Bar>
    </div>
  );
}

/* ---------- find and replace ---------- */

/** Matches listed with their surroundings; the count covers all of them. */
const LIST_LIMIT = 100;

export function FindReplace() {
  const [text, setText] = useStoredText('replace');
  const [find, setFind] = useState('');
  const [replacement, setReplacement] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [regex, setRegex] = useState(false);
  const [undo, setUndo] = useState<string | null>(null);
  const toast = useEditor((s) => s.toast);
  const opts = { matchCase, wholeWord, regex };

  const deferredText = useDeferredValue(text);
  const pattern = useMemo(() => buildPattern(find, { matchCase, wholeWord, regex }), [find, matchCase, wholeWord, regex]);
  const found = useMemo(() => (pattern instanceof RegExp ? findMatches(deferredText, pattern, HIGHLIGHT_LIMIT) : null), [pattern, deferredText]);

  const replace = () => {
    if (!(pattern instanceof RegExp)) return;
    const r = replaceAll(text, pattern, replacement, opts);
    if (!r.count) return;
    setUndo(text);
    setText(r.text);
    toast(`Replaced ${fmt(r.count)} ${r.count === 1 ? 'match' : 'matches'}.`, 'ok');
  };

  const lineStarts = useMemo(() => {
    const s = [0];
    for (let i = 0; i < deferredText.length; i++) if (deferredText[i] === '\n') s.push(i + 1);
    return s;
  }, [deferredText]);
  const lineOf = (pos: number) => {
    let lo = 0;
    let hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (lineStarts[mid] <= pos) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
  /** The match with up to 40 characters of its own line on each side. */
  const snippet = (start: number, end: number) => {
    const t = deferredText;
    const lineStart = t.lastIndexOf('\n', start - 1) + 1;
    const nl = t.indexOf('\n', end);
    const lineEnd = nl < 0 ? t.length : nl;
    const from = Math.max(lineStart, start - 40);
    const to = Math.min(lineEnd, end + 40);
    return {
      before: (from > lineStart ? '…' : '') + t.slice(from, start),
      match: t.slice(start, Math.min(end, start + 200)),
      after: t.slice(end, to) + (to < lineEnd ? '…' : ''),
    };
  };

  return (
    <div className="txt">
      <TextBox label="Your text" hideLabel value={text} onChange={(v) => {
        setText(v);
        setUndo(null);
      }} placeholder="Type or paste your text here" rows={12} />
      <div className="txt-find">
        <label className="txt-input">
          <span>Find</span>
          <input value={find} onChange={(e) => setFind(e.target.value)} spellCheck={false} className={regex ? 'mono' : ''} placeholder={regex ? 'Pattern, like \\d+' : 'Word or phrase'} />
        </label>
        <label className="txt-input">
          <span>Replace with</span>
          <input value={replacement} onChange={(e) => setReplacement(e.target.value)} spellCheck={false} className={regex ? 'mono' : ''} placeholder="Leave empty to remove" />
        </label>
      </div>
      <Bar>
        <Check checked={matchCase} onChange={setMatchCase}>
          Match case
        </Check>
        <Check checked={wholeWord} onChange={setWholeWord}>
          Whole words
        </Check>
        <Check checked={regex} onChange={setRegex}>
          Regular expression
        </Check>
        <span className="grow" />
        <button className="btn primary" disabled={!found?.total} onClick={replace}>
          Replace all
        </button>
      </Bar>
      <p className={`txt-status${typeof pattern === 'string' ? ' error' : ''}`} aria-live="polite">
        {typeof pattern === 'string'
          ? `This pattern doesn’t work: ${pattern}`
          : !find
            ? ' '
            : found?.total
              ? `${fmt(found.total)} ${found.total === 1 ? 'match' : 'matches'}`
              : 'No matches'}
      </p>
      <Bar>
        <button className="btn" disabled={undo === null} onClick={() => {
          setText(undo ?? text);
          setUndo(null);
        }}>
          <Undo2 size={15} strokeWidth={1.5} /> Undo
        </button>
        <span className="grow" />
        <OpenButton onText={(t) => {
          setText(t);
          setUndo(null);
        }} />
        <DownloadButton text={text} name="text.txt" />
        <CopyButton text={text} />
      </Bar>
      {found && found.matches.length > 0 && (
        <section className="txt-panel">
          <div className="txt-panel-head">
            <h2>Matches</h2>
            {found.total > LIST_LIMIT && <span className="txt-meta">First {LIST_LIMIT} shown</span>}
          </div>
          <ol className="txt-hits">
            {found.matches.slice(0, LIST_LIMIT).map((m) => {
              const s = snippet(m.start, m.end);
              return (
                <li key={m.start}>
                  <span className="ln">{lineOf(m.start)}</span>
                  <code>
                    {s.before}
                    <mark>{s.match}</mark>
                    {s.after}
                  </code>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
