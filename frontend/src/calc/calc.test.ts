import { describe, expect, it } from 'vitest';
import { inr, parseNum, round } from './num';
import { gst } from './gst';
import { emi, loanFor, schedule, yearly } from './emi';
import { changeBy, percentChange, percentOf, whatPercent, wholeFrom } from './percent';
import { discount, discountFrom } from './discount';
import { compound, fd, lumpSum, ppf, rd, simpleInterest, sip } from './invest';
import { addMonths, age, daysBetween, longDate, nextBirthday, parseDate, shift, span, weekdaysBetween } from './dates';

const d = (s: string) => parseDate(s)!;

describe('numbers', () => {
  it('reads typed numbers', () => {
    expect(parseNum('1,20,000')).toBe(120000);
    expect(parseNum(' ₹500.50 ')).toBe(500.5);
    expect(parseNum('-3')).toBe(-3);
    expect(parseNum('.5')).toBe(0.5);
    expect(parseNum('')).toBeNull();
    expect(parseNum('12a')).toBeNull();
    expect(parseNum('1.2.3')).toBeNull();
  });
  it('rounds half away from zero', () => {
    expect(round(1.005)).toBe(1.01);
    expect(round(-2.675)).toBe(-2.68);
  });
  it('groups rupees the Indian way', () => {
    expect(inr(1234567.891)).toBe('12,34,567.89');
  });
});

describe('GST', () => {
  it('adds GST', () => {
    const r = gst(1000, 18, 'add');
    expect(r.gst).toBe(180);
    expect(r.total).toBe(1180);
    expect(r.cgst).toBe(90);
    expect(r.sgst).toBe(90);
  });
  it('takes GST out of an inclusive price', () => {
    const r = gst(1180, 18, 'remove');
    expect(round(r.base)).toBe(1000);
    expect(round(r.gst)).toBe(180);
    expect(r.total).toBeCloseTo(1180);
    expect(round(gst(105, 5, 'remove').base)).toBe(100);
    expect(round(gst(140, 40, 'remove').gst)).toBe(40);
  });
  it('handles a zero rate', () => {
    expect(gst(500, 0, 'remove')).toMatchObject({ base: 500, gst: 0, total: 500 });
  });
});

describe('EMI', () => {
  it('matches the standard formula', () => {
    // ₹10 lakh at 10% a year for 20 years: ₹9,650.22 a month.
    expect(round(emi(1_000_000, 10, 240))).toBe(9650.22);
    // ₹1 lakh at 12% for 12 months: ₹8,884.88.
    expect(round(emi(100_000, 12, 12))).toBe(8884.88);
  });
  it('splits evenly with no interest', () => {
    expect(emi(12000, 0, 12)).toBe(1000);
    expect(loanFor(1000, 0, 12)).toBe(12000);
  });
  it('turns an EMI back into a loan amount', () => {
    expect(round(loanFor(emi(500_000, 9.5, 60), 9.5, 60))).toBe(500000);
  });
  it('pays the loan off in the schedule', () => {
    const rows = schedule(100_000, 12, 12);
    expect(rows).toHaveLength(12);
    expect(rows[0].interest).toBe(1000);
    expect(rows[11].balance).toBe(0);
    const paid = rows.reduce((s, r) => s + r.principal, 0);
    expect(round(paid)).toBe(100000);
    const interest = rows.reduce((s, r) => s + r.interest, 0);
    expect(round(interest)).toBe(round(emi(100_000, 12, 12) * 12 - 100_000));
  });
  it('adds the schedule up by year', () => {
    const ys = yearly(schedule(1_000_000, 10, 30));
    expect(ys.map((y) => y.period)).toEqual([1, 2, 3]);
    expect(ys[2].balance).toBe(0);
    expect(round(ys.reduce((s, y) => s + y.principal, 0))).toBe(1000000);
  });
});

describe('percentages', () => {
  it('answers the four questions', () => {
    expect(percentOf(15, 200)).toBe(30);
    expect(whatPercent(30, 200)).toBe(15);
    expect(percentChange(80, 100)).toBe(25);
    expect(percentChange(100, 80)).toBe(-20);
    expect(wholeFrom(30, 15)).toBe(200);
    expect(changeBy(200, -10)).toBe(180);
  });
  it('refuses to divide by zero', () => {
    expect(whatPercent(5, 0)).toBeNull();
    expect(percentChange(0, 5)).toBeNull();
    expect(wholeFrom(5, 0)).toBeNull();
  });
});

describe('discounts', () => {
  it('takes a percent or an amount off', () => {
    expect(discount(2000, 25, 'percent')).toEqual({ final: 1500, saved: 500, percent: 25 });
    expect(discount(2000, 300, 'amount')).toEqual({ final: 1700, saved: 300, percent: 15 });
  });
  it('stacks an extra discount on the reduced price', () => {
    const r = discount(1000, 50, 'percent', 10);
    expect(r.final).toBe(450);
    expect(r.percent).toBeCloseTo(55);
  });
  it('never goes below zero', () => {
    expect(discount(100, 150, 'amount').final).toBe(0);
  });
  it('finds the discount from two prices', () => {
    expect(discountFrom(1200, 900)).toEqual({ saved: 300, percent: 25 });
    expect(discountFrom(0, 10)).toBeNull();
  });
});

describe('dates', () => {
  it('rejects dates that do not exist', () => {
    expect(parseDate('2026-02-29')).toBeNull();
    expect(parseDate('2028-02-29')).toEqual({ y: 2028, m: 2, d: 29 });
    expect(parseDate('15/12/2026')).toBeNull();
  });
  it('counts days across leap years', () => {
    expect(daysBetween(d('2024-01-01'), d('2025-01-01'))).toBe(366);
    expect(daysBetween(d('2026-12-15'), d('2026-12-01'))).toBe(-14);
  });
  it('moves to the end of a short month', () => {
    expect(addMonths(d('2026-01-31'), 1)).toEqual({ y: 2026, m: 2, d: 28 });
    expect(addMonths(d('2026-03-15'), -3)).toEqual({ y: 2025, m: 12, d: 15 });
  });
  it('counts whole months, then days', () => {
    expect(span(d('2026-01-31'), d('2026-03-01'))).toEqual({ years: 0, months: 1, days: 1 });
    expect(span(d('1990-06-20'), d('2026-12-15'))).toEqual({ years: 36, months: 5, days: 25 });
    expect(span(d('2026-12-15'), d('2026-12-15'))).toEqual({ years: 0, months: 0, days: 0 });
  });
  it('counts working days', () => {
    // Mon 14 Dec to Sun 20 Dec 2026.
    expect(weekdaysBetween(d('2026-12-14'), d('2026-12-20'))).toBe(5);
    expect(weekdaysBetween(d('2026-12-01'), d('2026-12-31'))).toBe(23);
  });
  it('works out an age', () => {
    const a = age(d('1990-06-20'), d('2026-12-15'))!;
    expect(a.span.years).toBe(36);
    expect(a.totalMonths).toBe(437);
    expect(a.totalDays).toBe(13327);
    expect(a.bornOn).toBe('Wednesday');
    expect(a.next).toEqual({ y: 2027, m: 6, d: 20 });
    expect(age(d('2027-01-01'), d('2026-12-15'))).toBeNull();
  });
  it('puts a 29 February birthday on 28 February in other years', () => {
    expect(nextBirthday(d('2000-02-29'), d('2026-12-15'))).toEqual({ y: 2027, m: 2, d: 28 });
    expect(nextBirthday(d('2000-02-29'), d('2027-03-01'))).toEqual({ y: 2028, m: 2, d: 29 });
    expect(age(d('2000-02-29'), d('2026-02-28'))!.daysToNext).toBe(0);
  });
  it('adds and subtracts', () => {
    expect(shift(d('2026-12-15'), 100, 'days')).toEqual({ y: 2027, m: 3, d: 25 });
    expect(shift(d('2026-12-15'), -2, 'weeks')).toEqual({ y: 2026, m: 12, d: 1 });
    expect(shift(d('2024-02-29'), 1, 'years')).toEqual({ y: 2025, m: 2, d: 28 });
    expect(longDate(d('2026-12-15'))).toBe('Tuesday, 15 December 2026');
  });
});

describe('savings and investments', () => {
  it('grows a monthly SIP like fund house calculators', () => {
    // ₹10,000 a month at 12% for 10 years: about ₹23,23,391 on ₹12,00,000 invested.
    const g = sip(10_000, 12, 10);
    expect(Math.round(g.value)).toBe(2_323_391);
    expect(g.invested).toBe(1_200_000);
    expect(g.gain).toBeCloseTo(g.value - g.invested);
    expect(g.rows).toHaveLength(10);
    expect(g.rows[9].value).toBe(g.value);
  });
  it('raises a step-up SIP every year', () => {
    const g = sip(10_000, 12, 2, 10);
    expect(g.invested).toBe(10_000 * 12 + 11_000 * 12);
    expect(g.value).toBeGreaterThan(sip(10_000, 12, 2).value);
  });
  it('handles a zero return and part years', () => {
    expect(sip(1000, 0, 1).value).toBe(12_000);
    expect(sip(1000, 12, 1.5).invested).toBe(18_000);
    expect(sip(1000, 12, 1.5).rows).toHaveLength(2);
  });
  it('compounds a lump sum yearly', () => {
    expect(Math.round(lumpSum(100_000, 12, 10).value)).toBe(310_585);
    expect(lumpSum(100_000, 12, 10).invested).toBe(100_000);
  });
  it('matures an FD with quarterly interest', () => {
    // ₹1,00,000 at 7% for 5 years, interest added quarterly: ₹1,41,478.
    expect(Math.round(fd(100_000, 7, 60).value)).toBe(141_478);
    expect(Math.round(fd(100_000, 7, 12, 1).value)).toBe(107_000);
    expect(fd(100_000, 7, 60, 12).value).toBeGreaterThan(fd(100_000, 7, 60, 4).value);
    expect(fd(100_000, 7, 18).rows).toHaveLength(2);
  });
  it('matures an RD the way the standard formula does', () => {
    // Bank formula: R × ((1 + i)^n − 1) ÷ (1 − (1 + i)^(−1/3)), i = rate ÷ 400, n = quarters.
    const i = 6.5 / 400;
    const formula = (10_000 * ((1 + i) ** 20 - 1)) / (1 - (1 + i) ** (-1 / 3));
    expect(rd(10_000, 6.5, 60).value).toBeCloseTo(formula, 4);
    expect(Math.round(rd(5000, 7, 12).value)).toBe(62_311);
    expect(rd(5000, 7, 12).invested).toBe(60_000);
    expect(rd(1000, 0, 7).value).toBe(7000);
  });
  it('matures PPF with yearly interest', () => {
    // ₹1,50,000 a year at 7.1% for 15 years: ₹40,68,209.
    const g = ppf(150_000, 7.1);
    expect(Math.round(g.value)).toBe(4_068_209);
    expect(g.invested).toBe(2_250_000);
    expect(g.rows).toHaveLength(15);
    expect(ppf(150_000, 7.1, 20).value).toBeGreaterThan(g.value);
  });
  it('compounds interest at any frequency, with monthly additions', () => {
    expect(Math.round(compound(100_000, 10, 10).value)).toBe(259_374);
    // Monthly compounding for a year: (1 + 0.10/12)^12.
    expect(compound(100_000, 10, 1, 12).value).toBeCloseTo(100_000 * (1 + 0.1 / 12) ** 12, 6);
    // Quarterly matches (1 + r/4)^(4t) on the compounding dates.
    expect(compound(100_000, 8, 3, 4).value).toBeCloseTo(100_000 * 1.02 ** 12, 6);
    const add = compound(0, 0, 1, 1, 1000);
    expect(add.value).toBeCloseTo(12_000);
    expect(add.invested).toBe(12_000);
    expect(simpleInterest(100_000, 10, 10)).toBe(100_000);
  });
});
