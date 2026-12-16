// Shared result for the savings and investment calculators (SIP, FD, RD, PPF,
// compound interest): the final value, what was paid in and what it earned, a
// paid-in and earnings bar, and a year-by-year table.

import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Growth } from '../../calc/invest';
import { inr, num } from '../../calc/num';
import { Lines, Result } from './parts';

export function GrowthResult({
  growth,
  label,
  investedLabel = 'Total invested',
  gainLabel = 'Estimated returns',
  extra = [],
  table = true,
}: {
  growth: Growth;
  label: string;
  investedLabel?: string;
  gainLabel?: string;
  extra?: [ReactNode, ReactNode][];
  table?: boolean;
}) {
  const [all, setAll] = useState(false);
  const { invested, gain, value, rows } = growth;
  const share = value > 0 ? Math.min(100, Math.max(0, (invested / value) * 100)) : 100;
  const shown = all || rows.length <= 10 ? rows : rows.slice(0, 10);
  return (
    <>
      <Result label={label} value={`₹${inr(value, 0)}`} copy={String(Math.round(value))}>
        <Lines
          rows={[
            [investedLabel, `₹${inr(invested, 0)}`],
            [gainLabel, `₹${inr(gain, 0)}`],
            ...extra,
          ]}
        />
        <div className="cx-split" role="img" aria-label={`${investedLabel} ${num(share, 0)}%, ${gainLabel.toLowerCase()} ${num(100 - share, 0)}%`}>
          <span style={{ width: `${share}%` }} />
          <span style={{ width: `${100 - share}%` }} />
        </div>
        <div className="cx-key">
          <span>
            <i style={{ background: 'var(--accent)' }} />
            {investedLabel} {num(share, 0)}%
          </span>
          <span>
            <i style={{ background: '#d9730d' }} />
            {gainLabel} {num(100 - share, 0)}%
          </span>
        </div>
      </Result>

      {table && rows.length > 1 && (
        <>
          <div className="cx-table-wrap">
            <table className="cx-table">
              <caption className="sr-only">Growth by year</caption>
              <thead>
                <tr>
                  <th scope="col">Year</th>
                  <th scope="col">Invested</th>
                  <th scope="col">Returns</th>
                  <th scope="col">Value</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.year}>
                    <td>{r.year}</td>
                    <td>₹{inr(r.invested, 0)}</td>
                    <td>₹{inr(r.value - r.invested, 0)}</td>
                    <td>₹{inr(r.value, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 10 && (
            <button className="btn outline cx-more" onClick={() => setAll(!all)}>
              {all ? 'Show first 10 years' : `Show all ${rows.length} years`}
            </button>
          )}
        </>
      )}
    </>
  );
}

/** Reads a tenure typed in years or months as whole months; null when it isn't one. */
export function toMonths(n: number | null, unit: 'years' | 'months'): number | null {
  if (n === null) return null;
  return Math.round(unit === 'years' ? n * 12 : n);
}
