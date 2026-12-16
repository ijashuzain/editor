// SIP calculator: what a monthly SIP, or a one-time lump sum, may grow to at an
// expected yearly return, with an optional yearly step-up.

import { useState } from 'react';
import { lumpSum, sip } from '../../calc/invest';
import { parseNum } from '../../calc/num';
import { Empty, Field, Tabs } from './parts';
import { GrowthResult } from './growth';

type Mode = 'sip' | 'lump';

export default function SipCalculator() {
  const [mode, setMode] = useState<Mode>('sip');
  const [monthly, setMonthly] = useState('10,000');
  const [amount, setAmount] = useState('1,00,000');
  const [rate, setRate] = useState('12');
  const [years, setYears] = useState('10');
  const [stepUp, setStepUp] = useState('');

  const p = parseNum(mode === 'sip' ? monthly : amount);
  const r = parseNum(rate);
  const y = parseNum(years);
  const s = stepUp.trim() ? parseNum(stepUp) : 0;
  const pBad = (mode === 'sip' ? monthly : amount).trim() && (p === null || p <= 0) ? 'Type an amount' : null;
  const rBad = rate.trim() && (r === null || r < 0 || r > 50) ? 'Type a return from 0 to 50' : null;
  const yBad = years.trim() && (y === null || y < 1 || y > 50) ? 'Type 1 to 50 years' : null;
  const sBad = s === null || s < 0 || s > 100 ? 'Type a step-up from 0 to 100, or leave it empty' : null;
  const ok = p !== null && p > 0 && r !== null && !rBad && y !== null && !yBad && (mode === 'lump' || !sBad);
  const g = ok ? (mode === 'sip' ? sip(p!, r!, y!, s ?? 0) : lumpSum(p!, r!, y!)) : null;

  return (
    <div className="cx">
      <Tabs
        label="Kind of investment"
        value={mode}
        onChange={setMode}
        options={[
          { id: 'sip', label: 'Monthly SIP' },
          { id: 'lump', label: 'Lump sum' },
        ]}
      />
      <div className="cx-form">
        {mode === 'sip' ? (
          <Field label="Monthly investment" prefix="₹" value={monthly} onChange={setMonthly} error={pBad} />
        ) : (
          <Field label="One-time investment" prefix="₹" value={amount} onChange={setAmount} error={pBad} />
        )}
        <Field label="Expected return a year" suffix="%" value={rate} onChange={setRate} error={rBad} />
        <Field label="Time period" suffix="years" value={years} onChange={setYears} error={yBad} />
        {mode === 'sip' && (
          <Field
            label="Yearly step-up (optional)"
            suffix="%"
            value={stepUp}
            onChange={setStepUp}
            error={stepUp.trim() ? sBad : null}
            hint="Raise your SIP by this much every year."
          />
        )}
      </div>
      {g ? (
        <GrowthResult growth={g} label="Estimated value" />
      ) : (
        <Empty>Fill in the amount, return and years to see what your investment may grow to.</Empty>
      )}
    </div>
  );
}
