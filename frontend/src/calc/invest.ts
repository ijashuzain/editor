// Savings and investment growth the way Indian banks, post offices and fund
// houses quote it: SIP and lump sum returns, fixed and recurring deposits, PPF and
// plain compound interest. Every function works on plain numbers; rounding is left
// to the page that shows the result.

export interface GrowthRow {
  /** 1-based year number. */
  year: number;
  /** Everything paid in up to the end of this year. */
  invested: number;
  /** What it is worth at the end of this year. */
  value: number;
}

export interface Growth {
  invested: number;
  value: number;
  /** value − invested. */
  gain: number;
  rows: GrowthRow[];
}

function done(invested: number, value: number, rows: GrowthRow[]): Growth {
  return { invested, value, gain: value - invested, rows };
}

/**
 * Monthly SIP. Each instalment is paid at the start of the month and grows at the
 * yearly `annualRate` percent compounded monthly, the formula mutual fund SIP
 * calculators use: FV = P × ((1 + i)^n − 1) ÷ i × (1 + i). `stepUp` raises the
 * instalment by that percent at the start of every new year.
 */
export function sip(monthly: number, annualRate: number, years: number, stepUp = 0): Growth {
  const i = annualRate / 12 / 100;
  const months = Math.round(years * 12);
  const rows: GrowthRow[] = [];
  let pay = monthly;
  let invested = 0;
  let value = 0;
  for (let m = 1; m <= months; m++) {
    if (m > 1 && (m - 1) % 12 === 0) pay *= 1 + stepUp / 100;
    invested += pay;
    value = (value + pay) * (1 + i);
    if (m % 12 === 0 || m === months) rows.push({ year: Math.ceil(m / 12), invested, value });
  }
  return done(invested, value, rows);
}

/** A one-time investment growing at `annualRate` percent a year, compounded yearly. */
export function lumpSum(amount: number, annualRate: number, years: number): Growth {
  const rows: GrowthRow[] = [];
  const whole = Math.ceil(years);
  for (let y = 1; y <= whole; y++) rows.push({ year: y, invested: amount, value: amount * (1 + annualRate / 100) ** Math.min(y, years) });
  return done(amount, amount * (1 + annualRate / 100) ** years, rows);
}

/** How often interest is added in a year: 12 monthly, 4 quarterly, 2 half-yearly, 1 yearly. */
export type PerYear = 1 | 2 | 4 | 12;

/**
 * Fixed deposit maturity, compound interest at `annualRate` percent added
 * `perYear` times a year (Indian banks add it quarterly): A = P × (1 + r ÷ n)^(n × t).
 */
export function fd(principal: number, annualRate: number, months: number, perYear: PerYear = 4): Growth {
  const r = annualRate / 100;
  const at = (m: number) => principal * (1 + r / perYear) ** ((perYear * m) / 12);
  const rows: GrowthRow[] = [];
  for (let y = 1; y <= Math.ceil(months / 12); y++) rows.push({ year: y, invested: principal, value: at(Math.min(y * 12, months)) });
  return done(principal, at(months), rows);
}

/**
 * Recurring deposit maturity. One instalment is paid at the start of every month
 * and each earns interest compounded quarterly until the deposit matures, as
 * banks and the post office work it out: the k-th instalment from the end grows
 * for k months, so maturity = Σ R × (1 + r ÷ 4)^(k ÷ 3) for k = 1 … n.
 */
export function rd(monthly: number, annualRate: number, months: number): Growth {
  const q = (1 + annualRate / 100 / 4) ** (1 / 3);
  const rows: GrowthRow[] = [];
  let value = 0;
  for (let m = 1; m <= months; m++) {
    // Value after m months of a deposit that has had m instalments so far.
    value = (value + monthly) * q;
    if (m % 12 === 0 || m === months) rows.push({ year: Math.ceil(m / 12), invested: monthly * m, value });
  }
  return done(monthly * months, value, rows);
}

/** PPF limits per financial year. */
export const PPF_MIN = 500;
export const PPF_MAX = 150000;

/**
 * Public Provident Fund. The yearly deposit goes in at the start of each
 * financial year (by 5 April, so it earns interest for the whole year) and
 * interest is added once a year at `annualRate` percent.
 */
export function ppf(yearly: number, annualRate: number, years = 15): Growth {
  const i = annualRate / 100;
  const rows: GrowthRow[] = [];
  let value = 0;
  for (let y = 1; y <= years; y++) {
    value = (value + yearly) * (1 + i);
    rows.push({ year: y, invested: yearly * y, value });
  }
  return done(yearly * years, value, rows);
}

/**
 * Compound interest on `principal` at `annualRate` percent, added `perYear` times
 * a year, with an optional amount added at the end of every month.
 */
export function compound(principal: number, annualRate: number, years: number, perYear: PerYear = 1, monthlyAdd = 0): Growth {
  const months = Math.round(years * 12);
  // The monthly growth that matches `perYear` compounding exactly at each compounding date.
  const g = (1 + annualRate / 100 / perYear) ** (perYear / 12);
  const rows: GrowthRow[] = [];
  let value = principal;
  let invested = principal;
  for (let m = 1; m <= months; m++) {
    value = value * g + monthlyAdd;
    invested += monthlyAdd;
    if (m % 12 === 0 || m === months) rows.push({ year: Math.ceil(m / 12), invested, value });
  }
  return done(invested, value, rows);
}

/** Simple interest on the same amount, for comparison: P × r × t. */
export const simpleInterest = (principal: number, annualRate: number, years: number) => (principal * annualRate * years) / 100;
