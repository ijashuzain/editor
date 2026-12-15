// Discount calculator: the sale price after a discount (and an optional extra
// discount on top), or the discount between a list price and a sale price.

import { useState } from 'react';
import { discount, discountFrom } from '../../calc/discount';
import { num, parseNum } from '../../calc/num';
import { Choice, Empty, Field, Lines, Result, Tabs } from './parts';

type Mode = 'price' | 'find';

export default function DiscountCalculator() {
  const [mode, setMode] = useState<Mode>('price');
  const [price, setPrice] = useState('2,499');
  const [off, setOff] = useState('20');
  const [kind, setKind] = useState<'percent' | 'amount'>('percent');
  const [extra, setExtra] = useState('');
  const [sale, setSale] = useState('1,999');

  const p = parseNum(price);
  const o = parseNum(off);
  const x = extra.trim() ? parseNum(extra) : 0;
  const s = parseNum(sale);
  const priceBad = price.trim() && (p === null || p < 0) ? 'Type a price' : null;
  const offBad = off.trim() && (o === null || o < 0 || (kind === 'percent' && o > 100)) ? (kind === 'percent' ? 'Type a discount from 0 to 100' : 'Type an amount') : null;
  const extraBad = x === null || x < 0 || x > 100 ? 'Type a discount from 0 to 100, or leave it empty' : null;

  const r = mode === 'price' && p !== null && p >= 0 && o !== null && !offBad && !extraBad ? discount(p, o, kind, x ?? 0) : null;
  const f = mode === 'find' && p !== null && p > 0 && s !== null && s >= 0 ? discountFrom(p, s) : null;

  return (
    <div className="cx">
      <Tabs
        label="What to work out"
        value={mode}
        onChange={setMode}
        options={[
          { id: 'price', label: 'Price after discount' },
          { id: 'find', label: 'Find the discount' },
        ]}
      />
      <div className="cx-form">
        <Field label="Original price" value={price} onChange={setPrice} error={priceBad} />
        {mode === 'price' ? (
          <>
            <div className="cx-field">
              <span className="cx-legend">Discount</span>
              <div className="cx-row">
                <span className="cx-input" style={{ flex: 1, minWidth: 0 }}>
                  <input inputMode="decimal" autoComplete="off" aria-label="Discount" value={off} onChange={(e) => setOff(e.target.value)} />
                </span>
                <Choice
                  label="Discount as"
                  value={kind}
                  onChange={setKind}
                  options={[
                    { id: 'percent', label: '%' },
                    { id: 'amount', label: 'Amount' },
                  ]}
                />
              </div>
              {offBad && <span className="cx-err">{offBad}</span>}
            </div>
            <Field label="Extra discount (optional)" suffix="%" value={extra} onChange={setExtra} error={extra.trim() ? extraBad : null} hint="Taken off the already reduced price, like an extra 10% at checkout." />
          </>
        ) : (
          <Field label="Sale price" value={sale} onChange={setSale} error={sale.trim() && (s === null || s < 0) ? 'Type a price' : null} />
        )}
      </div>

      {r ? (
        <Result label="Price after discount" value={num(r.final)} copy={String(Math.round(r.final * 100) / 100)}>
          <Lines
            rows={[
              ['You save', num(r.saved)],
              ['Total discount', `${num(r.percent)}%`],
            ]}
          />
        </Result>
      ) : f ? (
        <Result label={f.saved >= 0 ? 'Discount' : 'Price went up by'} value={`${num(Math.abs(f.percent))}%`} copy={String(Math.round(Math.abs(f.percent) * 100) / 100)}>
          <Lines rows={[[f.saved >= 0 ? 'You save' : 'Extra cost', num(Math.abs(f.saved))]]} />
        </Result>
      ) : (
        <Empty>{mode === 'price' ? 'Type a price and a discount.' : 'Type the original price and the sale price.'}</Empty>
      )}
    </div>
  );
}
