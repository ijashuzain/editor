// GST calculator: add GST to a price, or take it out of a price that includes it,
// with the CGST and SGST (or IGST) split.

import { useState } from 'react';
import { GST_RATES, gst } from '../../calc/gst';
import type { GstMode } from '../../calc/gst';
import { inr, num, parseNum } from '../../calc/num';
import { Choice, Empty, Field, Lines, Result, Tabs } from './parts';

type RateId = (typeof GST_RATES)[number] | 'other';

export default function GstCalculator() {
  const [mode, setMode] = useState<GstMode>('add');
  const [amount, setAmount] = useState('1000');
  const [rateId, setRateId] = useState<RateId>(18);
  const [other, setOther] = useState('12');
  const [supply, setSupply] = useState<'intra' | 'inter'>('intra');

  const a = parseNum(amount);
  const rate = rateId === 'other' ? parseNum(other) : rateId;
  const rateBad = rate === null || rate < 0 || rate > 100;
  const r = a !== null && a >= 0 && !rateBad ? gst(a, rate!, mode) : null;
  const pct = (n: number) => `${num(n, 3, 'en-IN')}%`;

  return (
    <div className="cx">
      <Tabs
        label="What to do"
        value={mode}
        onChange={setMode}
        options={[
          { id: 'add', label: 'Add GST' },
          { id: 'remove', label: 'Remove GST' },
        ]}
      />
      <div className="cx-form">
        <Field
          label={mode === 'add' ? 'Price before GST' : 'Price including GST'}
          prefix="₹"
          value={amount}
          onChange={setAmount}
          error={amount.trim() && (a === null || a < 0) ? 'Type an amount, like 1500 or 1,250.50' : null}
        />
        <div className="cx-field">
          <span className="cx-legend">GST rate</span>
          <Choice
            label="GST rate"
            value={rateId}
            onChange={setRateId}
            options={[...GST_RATES.map((g) => ({ id: g as RateId, label: `${g}%` })), { id: 'other' as RateId, label: 'Other' }]}
          />
        </div>
        {rateId === 'other' && (
          <Field label="Other rate" suffix="%" value={other} onChange={setOther} error={other.trim() && rateBad ? 'Type a rate from 0 to 100' : null} hint="For example 3, or 12 and 28 for older invoices." />
        )}
        <div className="cx-field">
          <span className="cx-legend">Sale</span>
          <Choice
            label="Sale"
            value={supply}
            onChange={setSupply}
            options={[
              { id: 'intra', label: 'Within the state' },
              { id: 'inter', label: 'To another state' },
            ]}
          />
        </div>
      </div>

      {r ? (
        <Result label={mode === 'add' ? 'Price with GST' : 'Price before GST'} value={`₹${inr(mode === 'add' ? r.total : r.base)}`} copy={String(Math.round((mode === 'add' ? r.total : r.base) * 100) / 100)}>
          <Lines
            rows={[
              ['Price before GST', `₹${inr(r.base)}`],
              ...(supply === 'intra'
                ? ([
                    [`CGST at ${pct(rate! / 2)}`, `₹${inr(r.cgst)}`],
                    [`SGST at ${pct(rate! / 2)}`, `₹${inr(r.sgst)}`],
                  ] as [string, string][])
                : ([[`IGST at ${pct(rate!)}`, `₹${inr(r.gst)}`]] as [string, string][])),
              [`Total GST (${pct(rate!)})`, `₹${inr(r.gst)}`],
              ['Price with GST', <b key="t">₹{inr(r.total)}</b>],
            ]}
          />
        </Result>
      ) : (
        <Empty>Type a price to see the GST.</Empty>
      )}
    </div>
  );
}
