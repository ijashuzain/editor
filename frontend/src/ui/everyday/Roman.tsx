import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { ROMAN_MAX, SYMBOLS, fromRoman, toRoman } from '../../everyday/roman';
import { CopyButton } from '../dev/parts';
import '../dev/dev.css';
import './roman.css';

/** One box for both ways: digits give a Roman numeral, letters give a number. */
export default function RomanTool() {
  const [input, setInput] = useState('');

  const result = useMemo(() => {
    const t = input.trim().replace(/[\s,_]/g, '');
    if (!t) return null;
    if (/^[+-]?\d+(\.\d+)?$/.test(t)) {
      const r = toRoman(Number(t));
      return r.ok ? { ok: true as const, answer: r.roman, kind: 'Roman numeral', parts: r.parts } : { ok: false as const, error: r.error };
    }
    const r = fromRoman(t);
    return r.ok ? { ok: true as const, answer: r.value.toLocaleString('en-US'), kind: 'Number', parts: r.parts, raw: String(r.value) } : { ok: false as const, error: r.error };
  }, [input]);

  const copyValue = result?.ok ? ('raw' in result && result.raw ? result.raw : result.answer) : '';

  return (
    <div className="dev">
      <div className="dev-pane">
        <div className="dev-pane-head">
          <label htmlFor="rn-input">A number or a Roman numeral</label>
          <span className="spacer" />
          {input ? (
            <button className="btn icon" aria-label="Clear" title="Clear" onClick={() => setInput('')}>
              <Trash2 size={15} strokeWidth={1.5} />
            </button>
          ) : (
            <button className="btn" onClick={() => setInput(String(new Date().getFullYear()))}>
              This year
            </button>
          )}
        </div>
        <input
          id="rn-input"
          className={`dev-field mono rn-input${result && !result.ok ? ' invalid' : ''}`}
          value={input}
          placeholder="For example 2026 or MMXXVI"
          spellCheck={false}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          onChange={(e) => setInput(e.target.value)}
        />
      </div>

      {result?.ok && (
        <div className="dev-one" role="status">
          <span className="dev-label">{result.kind}</span>
          <output className="mono rn-answer">{result.answer}</output>
          <CopyButton text={copyValue} />
        </div>
      )}
      {result && !result.ok && (
        <p className="dev-status" role="status">
          <span className="bad">{result.error}</span>
        </p>
      )}

      {result?.ok && (
        <div className="dev-card">
          <h2 className="dev-h">How it adds up</h2>
          <p className="rn-sum mono">
            {result.parts.map(([s, v], i) => (
              <span key={i} className="rn-part">
                <b>{s}</b>
                <small>{v.toLocaleString('en-US')}</small>
              </span>
            ))}
          </p>
        </div>
      )}

      <div className="dev-card">
        <h2 className="dev-h">The seven symbols</h2>
        <table className="dev-table rn-chart">
          <tbody>
            <tr>
              {Object.keys(SYMBOLS).map((s) => (
                <th key={s} className="mono">
                  {s}
                </th>
              ))}
            </tr>
            <tr>
              {Object.values(SYMBOLS).map((v) => (
                <td key={v} className="mono">
                  {v.toLocaleString('en-US')}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
        <p className="muted rn-note">
          A smaller symbol before a bigger one is taken away: IV is 4, IX is 9, XL is 40, XC is 90, CD is 400 and CM is 900. Standard numerals go from 1 to{' '}
          {ROMAN_MAX.toLocaleString('en-US')}.
        </p>
      </div>
    </div>
  );
}
