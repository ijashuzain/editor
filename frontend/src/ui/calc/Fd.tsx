// FD calculator: the maturity value of a fixed deposit, with interest added
// quarterly as most Indian banks do, or monthly, half-yearly or yearly.

import { useState } from 'react';
import { fd } from '../../calc/invest';
import type { PerYear } from '../../calc/invest';
import { num, parseNum } from '../../calc/num';
import { Choice, Empty, Field } from './parts';
import { GrowthResult, toMonths } from './growth';

export default function FdCalculator() {
  const [amount, setAmount] = useState('1,00,000');
  const [rate, setRate] = useState('7');
  const [tenure, setTenure] = useState('5');
  const [unit, setUnit] = useState<'years' | 'months'>('years');
  const [perYear, setPerYear] = useState<PerYear>(4);

  const p = parseNum(amount);
  const r = parseNum(rate);
  const t = parseNum(tenure);
  const months = toMonths(t, unit);
  const pBad = amount.trim() && (p === null || p <= 0) ? 'Type the deposit amount' : null;
  const rBad = rate.trim() && (r === null || r < 0 || r > 30) ? 'Type a rate from 0 to 30' : null;
  const tBad = tenure.trim() && (months === null || months < 1 || months > 600) ? 'Type a tenure from 1 month to 50 years' : null;
  const ok = p !== null && p > 0 && r !== null && !rBad && months !== null && !tBad;
  const g = ok ? fd(p!, r!, months!, perYear) : null;
  // The yearly rate that gives the same maturity with interest added once a year.
  const effective = ok ? ((1 + r! / 100 / perYear) ** perYear - 1) * 100 : 0;

  return (
    <div className="cx">
      <div className="cx-form">
        <Field label="Deposit amount" prefix="₹" value={amount} onChange={setAmount} error={pBad} />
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
        <div className="cx-field wide">
          <span className="cx-legend">Interest added</span>
          <Choice
            label="Interest added"
            value={perYear}
            onChange={setPerYear}
            options={[
              { id: 12, label: 'Monthly' },
              { id: 4, label: 'Quarterly' },
              { id: 2, label: 'Half-yearly' },
              { id: 1, label: 'Yearly' },
            ]}
          />
        </div>
      </div>
      {g ? (
        <GrowthResult
          growth={g}
          label="Maturity value"
          investedLabel="Deposit"
          gainLabel="Interest earned"
          extra={[['Effective yearly rate', `${num(effective, 2)}%`]]}
          table={months! >= 24}
        />
      ) : (
        <Empty>Fill in the deposit, rate and tenure to see the maturity value.</Empty>
      )}
    </div>
  );
}
