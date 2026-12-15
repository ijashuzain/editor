// Age calculator: exact age in years, months and days on any date, with totals
// and the next birthday.

import { useState } from 'react';
import { age, longDate, parseDate, toIso, today } from '../../calc/dates';
import { num } from '../../calc/num';
import { Empty, Field, Lines, Result } from './parts';

const plural = (n: number, word: string) => `${num(n, 0)} ${word}${n === 1 ? '' : 's'}`;

export default function AgeCalculator() {
  const [born, setBorn] = useState('2000-01-01');
  const [on, setOn] = useState(() => toIso(today()));

  const b = parseDate(born);
  const o = parseDate(on);
  const a = b && o ? age(b, o) : null;

  return (
    <div className="cx">
      <div className="cx-form">
        <Field type="date" label="Date of birth" value={born} onChange={setBorn} />
        <Field type="date" label="Age on" value={on} onChange={setOn} hint={on !== toIso(today()) ? <a href="#" onClick={(e) => (e.preventDefault(), setOn(toIso(today())))}>Use today</a> : 'Today'} />
      </div>
      {a ? (
        <Result label="Age" value={`${plural(a.span.years, 'year')}, ${plural(a.span.months, 'month')}, ${plural(a.span.days, 'day')}`}>
          <Lines
            rows={[
              ['In months', plural(a.totalMonths, 'month')],
              ['In weeks', `${plural(a.totalWeeks, 'week')}${a.totalDays % 7 ? `, ${plural(a.totalDays % 7, 'day')}` : ''}`],
              ['In days', plural(a.totalDays, 'day')],
              ['Born on a', a.bornOn],
              ['Next birthday', a.daysToNext === 0 ? 'Today. Happy birthday!' : `${longDate(a.next)}, in ${plural(a.daysToNext, 'day')}`],
            ]}
          />
        </Result>
      ) : (
        <Empty>{b && o ? 'The date of birth is after the other date.' : 'Pick a date of birth.'}</Empty>
      )}
    </div>
  );
}
