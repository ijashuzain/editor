// Loan EMI (equated monthly instalment) on a reducing balance, the way Indian banks
// quote home, car and personal loans: interest each month is charged on what is
// still owed, and every instalment is the same.

/** The monthly instalment for `principal` at `annualRate` percent over `months`. */
export function emi(principal: number, annualRate: number, months: number): number {
  if (months <= 0) return 0;
  const r = annualRate / 12 / 100;
  if (r === 0) return principal / months;
  const f = (1 + r) ** months;
  return (principal * r * f) / (f - 1);
}

/** How much can be borrowed when the instalment is `payment` a month. */
export function loanFor(payment: number, annualRate: number, months: number): number {
  if (months <= 0) return 0;
  const r = annualRate / 12 / 100;
  if (r === 0) return payment * months;
  const f = (1 + r) ** months;
  return (payment * (f - 1)) / (r * f);
}

export interface ScheduleRow {
  /** 1-based month or year number. */
  period: number;
  principal: number;
  interest: number;
  /** Still owed after this period. */
  balance: number;
}

/** Month-by-month repayment. The last instalment clears what is left. */
export function schedule(principal: number, annualRate: number, months: number): ScheduleRow[] {
  const r = annualRate / 12 / 100;
  const pay = emi(principal, annualRate, months);
  const rows: ScheduleRow[] = [];
  let balance = principal;
  for (let m = 1; m <= months; m++) {
    const interest = balance * r;
    const toPrincipal = m === months ? balance : pay - interest;
    balance = m === months ? 0 : balance - toPrincipal;
    rows.push({ period: m, principal: toPrincipal, interest, balance: Math.max(0, balance) });
  }
  return rows;
}

/** The same schedule added up per year of the loan (months 1-12 are year 1). */
export function yearly(rows: ScheduleRow[]): ScheduleRow[] {
  const out: ScheduleRow[] = [];
  for (const r of rows) {
    const y = Math.ceil(r.period / 12);
    const last = out[out.length - 1];
    if (last && last.period === y) {
      last.principal += r.principal;
      last.interest += r.interest;
      last.balance = r.balance;
    } else out.push({ period: y, principal: r.principal, interest: r.interest, balance: r.balance });
  }
  return out;
}
