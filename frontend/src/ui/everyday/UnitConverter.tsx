// Unit converter page: type in either box, see the other box and every other unit
// of the same kind update as you type.

import { useState } from 'react';
import { ArrowLeftRight, Copy } from 'lucide-react';
import { CATEGORIES, categoryById, convert, formatNumber, parseNumber, unitById } from '../../everyday/units';
import type { UnitCategory } from '../../everyday/units';
import { copyText } from './copy';

interface State {
  cat: string;
  from: string;
  to: string;
  /** What's typed, and in which box. */
  text: string;
  side: 'from' | 'to';
}

const start = (c: UnitCategory): State => ({ cat: c.id, from: c.from, to: c.to, text: '1', side: 'from' });

function UnitSelect({ cat, value, onChange, label }: { cat: UnitCategory; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <select className="uc-select" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      {cat.units.map((u) => (
        <option key={u.id} value={u.id}>
          {u.name} ({u.symbol})
        </option>
      ))}
    </select>
  );
}

export default function UnitConverter() {
  const [s, setS] = useState<State>(() => start(CATEGORIES[0]));
  const cat = categoryById(s.cat);
  const from = unitById(cat, s.from);
  const to = unitById(cat, s.to);
  const typed = parseNumber(s.text);
  // The value in the "from" unit, whichever box was typed in.
  const value = typed === null ? null : s.side === 'from' ? typed : convert(typed, to, from);
  const fromText = s.side === 'from' ? s.text : value === null ? '' : formatNumber(value);
  const toText = s.side === 'to' ? s.text : value === null ? '' : formatNumber(convert(value, from, to));

  return (
    <div className="ev">
      <div className="uc-cats" role="tablist" aria-label="What to convert">
        {CATEGORIES.map((c) => (
          <button key={c.id} role="tab" aria-selected={c.id === cat.id} className="uc-cat" onClick={() => setS(start(c))}>
            {c.name}
          </button>
        ))}
      </div>

      <div className="uc-pair">
        <div className="uc-side">
          <input
            className="uc-input mono"
            inputMode="decimal"
            aria-label={`Value in ${from.name}`}
            value={fromText}
            onChange={(e) => setS({ ...s, text: e.target.value, side: 'from' })}
          />
          <UnitSelect cat={cat} label="From unit" value={from.id} onChange={(v) => setS({ ...s, from: v })} />
        </div>
        <button
          className="btn icon outline uc-swap"
          aria-label="Swap units"
          data-tip="Swap"
          onClick={() => setS({ ...s, from: s.to, to: s.from, text: toText, side: 'from' })}
        >
          <ArrowLeftRight size={16} strokeWidth={1.5} />
        </button>
        <div className="uc-side">
          <input
            className="uc-input mono"
            inputMode="decimal"
            aria-label={`Value in ${to.name}`}
            value={toText}
            onChange={(e) => setS({ ...s, text: e.target.value, side: 'to' })}
          />
          <UnitSelect cat={cat} label="To unit" value={to.id} onChange={(v) => setS({ ...s, to: v })} />
        </div>
      </div>
      <p className="uc-sentence" aria-live="polite">
        {value === null ? (
          s.text.trim() ? 'Type a number, like 12.5 or 1,200.' : ' '
        ) : (
          <>
            {formatNumber(value)} {from.symbol} = <b>{formatNumber(convert(value, from, to))} {to.symbol}</b>
          </>
        )}
      </p>

      {value !== null && (
        <table className="uc-table">
          <caption>
            {formatNumber(value)} {from.name.toLowerCase()} in every {cat.name.toLowerCase()} unit
          </caption>
          <tbody>
            {cat.units
              .filter((u) => u.id !== from.id)
              .map((u) => {
                const out = formatNumber(convert(value, from, u));
                return (
                  <tr key={u.id} className={u.id === to.id ? 'on' : ''}>
                    <th scope="row">{u.name}</th>
                    <td className="mono">
                      {out} <span className="muted">{u.symbol}</span>
                    </td>
                    <td>
                      <button className="btn icon" aria-label={`Copy ${u.name}`} data-tip="Copy" onClick={() => copyText(out.replace(/,/g, ''))}>
                        <Copy size={14} strokeWidth={1.5} />
                      </button>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      )}
    </div>
  );
}
