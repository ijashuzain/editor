// Date difference: the time between two dates (with working days), or a date
// moved forward or back by days, weeks, months or years.

import { useState } from 'react';
import { addDays, compare, daysBetween, longDate, parseDate, shift, span, toIso, today, weekday, weekdaysBetween } from '../../calc/dates';
import { num, parseNum } from '../../calc/num';
import { Choice, Empty, Field, Lines, Result, Tabs } from './parts';

type Mode = 'between' | 'shift';
type Unit = 'days' | 'weeks' | 'months' | 'years';

const plural = (n: number, word: string) => `${num(n, 0)} ${word}${Math.abs(n) === 1 ? '' : 's'}`;

function Between() {
  const now = today();
  const [from, setFrom] = useState(() => toIso(now));
  const [to, setTo] = useState(() => toIso({ y: now.y, m: 12, d: 31 }));
  const [inclusive, setInclusive] = useState(false);

  const a0 = parseDate(from);
  const b0 = parseDate(to);
  if (!a0 || !b0)
    return (
      <>
        <Form from={from} to={to} setFrom={setFrom} setTo={setTo} inclusive={inclusive} setInclusive={setInclusive} />
        <Empty>Pick two dates.</Empty>
      </>
    );
  // Count forward from the earlier date.
  const [a, b] = compare(a0, b0) <= 0 ? [a0, b0] : [b0, a0];
  const extra = inclusive ? 1 : 0;
  const days = daysBetween(a, b) + extra;
  const s = span(a, inclusive ? addDays(b, 1) : b);
  // Working days counted the same way: the end date only when it is included.
  const endIsWeekday = weekday(b) !== 0 && weekday(b) !== 6;
  const work = weekdaysBetween(a, b) - (!inclusive && endIsWeekday ? 1 : 0);
  const ymd = [s.years && plural(s.years, 'year'), s.months && plural(s.months, 'month'), plural(s.days, 'day')].filter(Boolean).join(', ');

  return (
    <>
      <Form from={from} to={to} setFrom={setFrom} setTo={setTo} inclusive={inclusive} setInclusive={setInclusive} />
      <Result label={compare(a0, b0) > 0 ? 'Between the dates (the end is earlier)' : 'Between the dates'} value={plural(days, 'day')} copy={String(days)}>
        <Lines
          rows={[
            ['In years, months and days', ymd],
            ['In weeks', `${plural(Math.floor(days / 7), 'week')}${days % 7 ? `, ${plural(days % 7, 'day')}` : ''}`],
            ['Working days (Monday to Friday)', plural(work, 'day')],
            ['From', longDate(a)],
            ['To', longDate(b)],
          ]}
        />
      </Result>
    </>
  );
}

function Form(p: { from: string; to: string; setFrom: (v: string) => void; setTo: (v: string) => void; inclusive: boolean; setInclusive: (v: boolean) => void }) {
  return (
    <div className="cx-form">
      <Field type="date" label="Start date" value={p.from} onChange={p.setFrom} />
      <Field type="date" label="End date" value={p.to} onChange={p.setTo} />
      <label className="cx-check wide">
        <input type="checkbox" checked={p.inclusive} onChange={(e) => p.setInclusive(e.target.checked)} /> Count the end date too (adds 1 day)
      </label>
    </div>
  );
}

function Shift() {
  const [from, setFrom] = useState(() => toIso(today()));
  const [amount, setAmount] = useState('30');
  const [unit, setUnit] = useState<Unit>('days');
  const [dir, setDir] = useState<'add' | 'sub'>('add');

  const d = parseDate(from);
  const n = parseNum(amount);
  const ok = d && n !== null && Number.isInteger(n) && Math.abs(n) <= 100_000;
  const out = ok ? shift(d!, dir === 'add' ? n! : -n!, unit) : null;
  const sane = out && out.y >= 1 && out.y <= 9999;

  return (
    <>
      <div className="cx-form">
        <Field type="date" label="Start date" value={from} onChange={setFrom} />
        <Field label="Amount" value={amount} onChange={setAmount} error={amount.trim() && !(n !== null && Number.isInteger(n)) ? 'Type a whole number' : null} />
        <div className="cx-field">
          <span className="cx-legend">Add or subtract</span>
          <Choice
            label="Add or subtract"
            value={dir}
            onChange={setDir}
            options={[
              { id: 'add', label: 'Add' },
              { id: 'sub', label: 'Subtract' },
            ]}
          />
        </div>
        <div className="cx-field">
          <span className="cx-legend">Unit</span>
          <Choice
            label="Unit"
            value={unit}
            onChange={setUnit}
            options={[
              { id: 'days', label: 'Days' },
              { id: 'weeks', label: 'Weeks' },
              { id: 'months', label: 'Months' },
              { id: 'years', label: 'Years' },
            ]}
          />
        </div>
      </div>
      {sane ? (
        <Result label={`${dir === 'add' ? 'Adding' : 'Subtracting'} ${plural(n!, unit.slice(0, -1))}`} value={longDate(out)} copy={toIso(out)}>
          <Lines rows={[['As a date', toIso(out)], ['Days from the start date', num(daysBetween(d!, out), 0)]]} />
        </Result>
      ) : (
        <Empty>Pick a date and a whole number.</Empty>
      )}
    </>
  );
}

export default function DateDifference() {
  const [mode, setMode] = useState<Mode>('between');
  return (
    <div className="cx">
      <Tabs
        label="What to work out"
        value={mode}
        onChange={setMode}
        options={[
          { id: 'between', label: 'Days between dates' },
          { id: 'shift', label: 'Add or subtract days' },
        ]}
      />
      {mode === 'between' ? <Between /> : <Shift />}
    </div>
  );
}
