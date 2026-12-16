// PPF calculator: the maturity value of a Public Provident Fund account from a
// yearly deposit, over 15 years or extended in blocks of 5.

import { useState } from 'react';
import { PPF_MAX, PPF_MIN, ppf } from '../../calc/invest';
import { inr, parseNum } from '../../calc/num';
import { Choice, Empty, Field } from './parts';
import { GrowthResult } from './growth';

/** The PPF rate for October to December 2026, set by the government each quarter. */
export const PPF_RATE = '7.1';

export default function PpfCalculator() {
  const [yearly, setYearly] = useState('1,50,000');
  const [rate, setRate] = useState(PPF_RATE);
  const [years, setYears] = useState(15);

  const p = parseNum(yearly);
  const r = parseNum(rate);
  const pBad = yearly.trim() && (p === null || p < PPF_MIN || p > PPF_MAX) ? `Type ₹${inr(PPF_MIN)} to ₹${inr(PPF_MAX)} a year` : null;
  const rBad = rate.trim() && (r === null || r < 0 || r > 20) ? 'Type a rate from 0 to 20' : null;
  const ok = p !== null && !pBad && r !== null && !rBad;
  const g = ok ? ppf(p!, r!, years) : null;

  return (
    <div className="cx">
      <div className="cx-form">
        <Field label="Yearly deposit" prefix="₹" value={yearly} onChange={setYearly} error={pBad} hint="₹500 to ₹1,50,000 each financial year." />
        <Field label="Interest rate a year" suffix="%" value={rate} onChange={setRate} error={rBad} hint="7.1% for October to December 2026." />
        <div className="cx-field wide">
          <span className="cx-legend">Years (15, then extend by 5 at a time)</span>
          <Choice
            label="Years"
            value={years}
            onChange={setYears}
            options={[15, 20, 25, 30, 35, 40].map((n) => ({ id: n, label: String(n) }))}
          />
        </div>
      </div>
      {g ? <GrowthResult growth={g} label="Maturity value" investedLabel="Total deposited" gainLabel="Interest earned" /> : <Empty>Fill in the yearly deposit and the rate to see the maturity value.</Empty>}
    </div>
  );
}
