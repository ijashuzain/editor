// EMI and loan calculator: the monthly instalment for a loan, or the loan an
// instalment pays for, with the interest total and a repayment schedule.

import { useMemo, useState } from 'react';
import { emi, loanFor, schedule, yearly } from '../../calc/emi';
import { inr, num, parseNum } from '../../calc/num';
import { Choice, Empty, Field, Lines, Result, Tabs } from './parts';

type Mode = 'emi' | 'loan';

export default function EmiCalculator() {
  const [mode, setMode] = useState<Mode>('emi');
  const [amount, setAmount] = useState('10,00,000');
  const [payment, setPayment] = useState('20,000');
  const [rate, setRate] = useState('9.5');
  const [tenure, setTenure] = useState('5');
  const [unit, setUnit] = useState<'years' | 'months'>('years');
  const [monthly, setMonthly] = useState(false);

  const p = parseNum(mode === 'emi' ? amount : payment);
  const r = parseNum(rate);
  const t = parseNum(tenure);
  const months = t === null ? null : Math.round(unit === 'years' ? t * 12 : t);
  const ok = p !== null && p > 0 && r !== null && r >= 0 && r <= 100 && months !== null && months >= 1 && months <= 600;
  const principal = ok ? (mode === 'emi' ? p! : loanFor(p!, r!, months!)) : 0;
  const pay = ok ? (mode === 'emi' ? emi(p!, r!, months!) : p!) : 0;
  const rows = useMemo(() => (ok ? schedule(principal, r!, months!) : []), [ok, principal, r, months]);
  const shown = monthly ? rows : yearly(rows);
  const interest = ok ? rows.reduce((s, x) => s + x.interest, 0) : 0;
  const total = principal + interest;
  const share = total > 0 ? (principal / total) * 100 : 100;

  return (
    <div className="cx">
      <Tabs
        label="What to work out"
        value={mode}
        onChange={setMode}
        options={[
          { id: 'emi', label: 'Monthly EMI' },
          { id: 'loan', label: 'Loan I can get' },
        ]}
      />
      <div className="cx-form">
        {mode === 'emi' ? (
          <Field label="Loan amount" prefix="₹" value={amount} onChange={setAmount} error={amount.trim() && (p === null || p <= 0) ? 'Type the amount you want to borrow' : null} />
        ) : (
          <Field label="EMI you can pay each month" prefix="₹" value={payment} onChange={setPayment} error={payment.trim() && (p === null || p <= 0) ? 'Type a monthly amount' : null} />
        )}
        <Field label="Interest rate a year" suffix="%" value={rate} onChange={setRate} error={rate.trim() && (r === null || r < 0 || r > 100) ? 'Type a rate from 0 to 100' : null} />
        <Field
          label="Loan tenure"
          suffix={unit}
          value={tenure}
          onChange={setTenure}
          error={tenure.trim() && (months === null || months < 1 || months > 600) ? 'Type a tenure from 1 month to 50 years' : null}
        />
        <div className="cx-field">
          <span className="cx-legend">Tenure in</span>
          <Choice
            label="Tenure in"
            value={unit}
            onChange={(u) => {
              // Keep the same length of loan when switching units.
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

      {ok ? (
        <>
          <Result
            label={mode === 'emi' ? 'Monthly EMI' : 'Loan amount'}
            value={`₹${inr(mode === 'emi' ? pay : principal, mode === 'emi' ? 2 : 0)}`}
            copy={String(Math.round((mode === 'emi' ? pay : principal) * 100) / 100)}
          >
            <Lines
              rows={[
                ...(mode === 'loan' ? ([['Monthly EMI', `₹${inr(pay)}`]] as [string, string][]) : ([['Loan amount', `₹${inr(principal)}`]] as [string, string][])),
                ['Total interest', `₹${inr(interest)}`],
                [`Total paid over ${months} months`, <b key="t">₹{inr(total)}</b>],
              ]}
            />
            <div className="cx-split" role="img" aria-label={`Principal ${num(share, 0)}%, interest ${num(100 - share, 0)}%`}>
              <span style={{ width: `${share}%` }} />
              <span style={{ width: `${100 - share}%` }} />
            </div>
            <div className="cx-key">
              <span>
                <i style={{ background: 'var(--accent)' }} />
                Principal {num(share, 0)}%
              </span>
              <span>
                <i style={{ background: '#d9730d' }} />
                Interest {num(100 - share, 0)}%
              </span>
            </div>
          </Result>

          <div className="cx-table-wrap">
            <table className="cx-table">
              <caption className="sr-only">Repayment schedule</caption>
              <thead>
                <tr>
                  <th scope="col">{monthly ? 'Month' : 'Year'}</th>
                  <th scope="col">Principal</th>
                  <th scope="col">Interest</th>
                  <th scope="col">Balance</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((x) => (
                  <tr key={x.period}>
                    <td>{x.period}</td>
                    <td>₹{inr(x.principal, 0)}</td>
                    <td>₹{inr(x.interest, 0)}</td>
                    <td>₹{inr(x.balance, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 12 && (
            <button className="btn outline cx-more" onClick={() => setMonthly(!monthly)}>
              {monthly ? 'Show by year' : 'Show every month'}
            </button>
          )}
        </>
      ) : (
        <Empty>Fill in the amount, rate and tenure to see the EMI.</Empty>
      )}
    </div>
  );
}
