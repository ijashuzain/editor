// RD calculator: the maturity value of a recurring deposit, a fixed amount paid
// in every month with interest compounded quarterly.

import { useState } from 'react';
import { rd } from '../../calc/invest';
import { num, parseNum } from '../../calc/num';
import { Choice, Empty, Field } from './parts';
import { GrowthResult, toMonths } from './growth';

/** The post office 5-year RD rate for October to December 2026, the page's starting rate. */
export const RD_RATE = '6.7';

export default function RdCalculator() {
  const [monthly, setMonthly] = useState('5,000');
  const [rate, setRate] = useState(RD_RATE);
  const [tenure, setTenure] = useState('5');
  const [unit, setUnit] = useState<'years' | 'months'>('years');

  const p = parseNum(monthly);
  const r = parseNum(rate);
  const t = parseNum(tenure);
  const months = toMonths(t, unit);
  const pBad = monthly.trim() && (p === null || p <= 0) ? 'Type the monthly amount' : null;
  const rBad = rate.trim() && (r === null || r < 0 || r > 30) ? 'Type a rate from 0 to 30' : null;
  const tBad = tenure.trim() && (months === null || months < 1 || months > 600) ? 'Type a tenure from 1 month to 50 years' : null;
  const ok = p !== null && p > 0 && r !== null && !rBad && months !== null && !tBad;
  const g = ok ? rd(p!, r!, months!) : null;

  return (
    <div className="cx">
      <div className="cx-form">
        <Field label="Monthly deposit" prefix="₹" value={monthly} onChange={setMonthly} error={pBad} />
        <Field label="Interest rate a year" suffix="%" value={rate} onChange={setRate} error={rBad} />
        <Field label="Tenure" suffix={unit} value={tenure} onChange={setTenure} error={tBad} />
        <div className="cx-field">
          <span className="cx-legend">Tenure in</span>
          <Choice
            label="Tenure in"
            value={unit}
            onChange={(u) => {
              if (t !== null) setTenure(u === 'months' ? String(Math.round(t * 12)) : num(t / 12, 2, 'en-US').replace(/,/g, ''));
              setUnit(u);
            }}
            options={[
              { id: 'years', label: 'Years' },
              { id: 'months', label: 'Months' },
            ]}
          />
        </div>
      </div>
      {g ? (
        <GrowthResult growth={g} label="Maturity value" investedLabel="Total deposited" gainLabel="Interest earned" extra={[['Instalments', String(months)]]} table={months! >= 24} />
      ) : (
        <Empty>Fill in the monthly deposit, rate and tenure to see the maturity value.</Empty>
      )}
    </div>
  );
}
