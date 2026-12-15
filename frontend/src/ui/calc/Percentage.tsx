// Percentage calculator: the five everyday percentage questions, each as a
// sentence with its answer under it.

import { useState } from 'react';
import { Copy } from 'lucide-react';
import { changeBy, percentChange, percentOf, whatPercent, wholeFrom } from '../../calc/percent';
import { num, parseNum } from '../../calc/num';
import { copyText } from '../everyday/copy';

function In({ value, onChange, label, suffix }: { value: string; onChange: (v: string) => void; label: string; suffix?: string }) {
  return (
    <span className="cx-input">
      <input inputMode="decimal" autoComplete="off" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
      {suffix && <span className="cx-affix">{suffix}</span>}
    </span>
  );
}

function Answer({ value, text, note }: { value: number | null; text?: (v: string) => string; note?: string }) {
  if (value === null) return <p className="cx-q-ans muted">{note ?? 'Type two numbers.'}</p>;
  const shown = num(value, 4);
  return (
    <p className="cx-q-ans" aria-live="polite">
      <b>{text ? text(shown) : shown}</b>
      {note && <span className="muted">{note}</span>}
      <button className="btn icon" aria-label="Copy answer" data-tip="Copy" onClick={() => copyText(String(Math.round(value * 1e4) / 1e4))}>
        <Copy size={14} strokeWidth={1.5} />
      </button>
    </p>
  );
}

const both = (a: string, b: string) => {
  const x = parseNum(a);
  const y = parseNum(b);
  return x === null || y === null ? null : ([x, y] as const);
};

export default function PercentageCalculator() {
  const [q1, setQ1] = useState(['15', '200']);
  const [q2, setQ2] = useState(['30', '200']);
  const [q3, setQ3] = useState(['80', '100']);
  const [q4, setQ4] = useState(['30', '15']);
  const [q5, setQ5] = useState(['200', '10']);
  const [up, setUp] = useState(true);

  const v1 = both(q1[0], q1[1]);
  const v2 = both(q2[0], q2[1]);
  const v3 = both(q3[0], q3[1]);
  const v4 = both(q4[0], q4[1]);
  const v5 = both(q5[0], q5[1]);
  const change = v3 && percentChange(v3[0], v3[1]);
  const dividesByZero = 'That would mean dividing by zero.';

  return (
    <div className="cx cx-qs">
      <div className="cx-q">
        <div className="cx-q-line">
          What is <In label="Percent" suffix="%" value={q1[0]} onChange={(v) => setQ1([v, q1[1]])} /> of{' '}
          <In label="Number" value={q1[1]} onChange={(v) => setQ1([q1[0], v])} />?
        </div>
        <Answer value={v1 && percentOf(v1[0], v1[1])} />
      </div>

      <div className="cx-q">
        <div className="cx-q-line">
          <In label="Part" value={q2[0]} onChange={(v) => setQ2([v, q2[1]])} /> is what percent of{' '}
          <In label="Whole" value={q2[1]} onChange={(v) => setQ2([q2[0], v])} />?
        </div>
        <Answer value={v2 && whatPercent(v2[0], v2[1])} text={(s) => `${s}%`} note={v2 && v2[1] === 0 ? dividesByZero : undefined} />
      </div>

      <div className="cx-q">
        <div className="cx-q-line">
          Percentage change from <In label="From" value={q3[0]} onChange={(v) => setQ3([v, q3[1]])} /> to{' '}
          <In label="To" value={q3[1]} onChange={(v) => setQ3([q3[0], v])} />
        </div>
        <Answer
          value={change ?? null}
          text={(s) => `${change! > 0 ? '+' : ''}${s}%`}
          note={v3 && v3[0] === 0 ? 'A change from zero has no percentage.' : change ? (change > 0 ? 'increase' : 'decrease') : change === 0 ? 'no change' : undefined}
        />
      </div>

      <div className="cx-q">
        <div className="cx-q-line">
          <In label="Part" value={q4[0]} onChange={(v) => setQ4([v, q4[1]])} /> is <In label="Percent" suffix="%" value={q4[1]} onChange={(v) => setQ4([q4[0], v])} /> of what?
        </div>
        <Answer value={v4 && wholeFrom(v4[0], v4[1])} note={v4 && v4[1] === 0 ? dividesByZero : undefined} />
      </div>

      <div className="cx-q">
        <div className="cx-q-line">
          <In label="Number" value={q5[0]} onChange={(v) => setQ5([v, q5[1]])} />
          <span className="cx-seg" role="radiogroup" aria-label="Increase or decrease">
            <button role="radio" aria-checked={up} onClick={() => setUp(true)}>
              increased
            </button>
            <button role="radio" aria-checked={!up} onClick={() => setUp(false)}>
              decreased
            </button>
          </span>
          by <In label="Percent" suffix="%" value={q5[1]} onChange={(v) => setQ5([q5[0], v])} />
        </div>
        <Answer value={v5 && changeBy(v5[0], up ? v5[1] : -v5[1])} />
      </div>
    </div>
  );
}
