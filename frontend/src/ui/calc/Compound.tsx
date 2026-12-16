// Compound interest calculator: how an amount grows with interest added monthly,
// quarterly, half-yearly or yearly, with an optional amount added every month,
// next to simple interest on the same amount.

import { useState } from 'react';
import { compound, simpleInterest } from '../../calc/invest';
import type { PerYear } from '../../calc/invest';
import { inr, parseNum } from '../../calc/num';
import { Choice, Empty, Field } from './parts';
import { GrowthResult } from './growth';

export default function CompoundCalculator() {
  const [amount, setAmount] = useState('1,00,000');
  const [rate, setRate] = useState('10');
  const [years, setYears] = useState('10');
  const [perYear, setPerYear] = useState<PerYear>(1);
  const [add, setAdd] = useState('');

  const p = parseNum(amount);
  const r = parseNum(rate);
  const y = parseNum(years);
  const a = add.trim() ? parseNum(add) : 0;
  const pBad = amount.trim() && (p === null || p < 0) ? 'Type an amount' : null;
  const rBad = rate.trim() && (r === null || r < 0 || r > 100) ? 'Type a rate from 0 to 100' : null;
  const yBad = years.trim() && (y === null || y <= 0 || y > 100 || Math.round(y * 12) < 1) ? 'Type up to 100 years' : null;
  const aBad = a === null || a < 0 ? 'Type an amount, or leave it empty' : null;
  const ok = p !== null && !pBad && r !== null && !rBad && y !== null && !yBad && !aBad && (p > 0 || a! > 0);
  const g = ok ? compound(p!, r!, y!, perYear, a!) : null;

  return (
    <div className="cx">
      <div className="cx-form">
        <Field label="Starting amount" prefix="₹" value={amount} onChange={setAmount} error={pBad} />
        <Field label="Interest rate a year" suffix="%" value={rate} onChange={setRate} error={rBad} />
        <Field label="Time" suffix="years" value={years} onChange={setYears} error={yBad} />
        <Field label="Add every month (optional)" prefix="₹" value={add} onChange={setAdd} error={add.trim() ? aBad : null} />
        <div className="cx-field wide">
          <span className="cx-legend">Interest added</span>
          <Choice
            label="Interest added"
            value={perYear}
            onChange={setPerYear}
            options={[
              { id: 1, label: 'Yearly' },
              { id: 2, label: 'Half-yearly' },
              { id: 4, label: 'Quarterly' },
              { id: 12, label: 'Monthly' },
            ]}
          />
        </div>
      </div>
      {g ? (
        <GrowthResult
          growth={g}
          label="Final amount"
          investedLabel="Total put in"
          gainLabel="Interest earned"
          extra={a === 0 ? [['Simple interest instead', `₹${inr(simpleInterest(p!, r!, y!), 0)}`]] : []}
        />
      ) : (
        <Empty>Fill in the amount, rate and time to see how it grows.</Empty>
      )}
    </div>
  );
}
