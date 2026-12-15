// Calendar arithmetic for the age and date difference calculators. Dates are
// plain year-month-day values (what <input type="date"> gives), counted in UTC so
// daylight saving and time zones never shift a day.

export interface Ymd {
  y: number;
  m: number; // 1-12
  d: number;
}

const DAY = 86_400_000;

export function parseDate(s: string): Ymd | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const v = { y: +m[1], m: +m[2], d: +m[3] };
  if (v.m < 1 || v.m > 12 || v.d < 1 || v.d > daysInMonth(v.y, v.m)) return null;
  return v;
}

export const toIso = (v: Ymd) => `${String(v.y).padStart(4, '0')}-${String(v.m).padStart(2, '0')}-${String(v.d).padStart(2, '0')}`;

export const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

export const daysInMonth = (y: number, m: number) => [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];

const stamp = (v: Ymd) => Date.UTC(v.y, v.m - 1, v.d);

export function fromStamp(t: number): Ymd {
  const d = new Date(t);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}

/** Today in this browser's own time zone. */
export function today(now = new Date()): Ymd {
  return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
}

export const compare = (a: Ymd, b: Ymd) => stamp(a) - stamp(b);

/** Whole days from a to b (negative when b is earlier). */
export const daysBetween = (a: Ymd, b: Ymd) => Math.round((stamp(b) - stamp(a)) / DAY);

export const addDays = (v: Ymd, n: number) => fromStamp(stamp(v) + n * DAY);

/** Adds months, keeping the day but moving 31 Jan + 1 month to the last day of February. */
export function addMonths(v: Ymd, n: number): Ymd {
  const total = v.y * 12 + (v.m - 1) + n;
  const y = Math.floor(total / 12);
  const m = total - y * 12 + 1;
  return { y, m, d: Math.min(v.d, daysInMonth(y, m)) };
}

/** 0 is Sunday. */
export const weekday = (v: Ymd) => new Date(stamp(v)).getUTCDay();

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "Tuesday, 15 December 2026". */
export const longDate = (v: Ymd) => `${WEEKDAYS[weekday(v)]}, ${v.d} ${MONTHS[v.m - 1]} ${v.y}`;

export interface Span {
  years: number;
  months: number;
  days: number;
}

/**
 * Years, months and days from a to b (a not after b), counted the way people count
 * ages: whole months first, then the days left. 31 Jan to 1 Mar is 1 month 1 day.
 */
export function span(a: Ymd, b: Ymd): Span {
  let months = (b.y - a.y) * 12 + (b.m - a.m);
  while (months > 0 && compare(addMonths(a, months), b) > 0) months--;
  const days = daysBetween(addMonths(a, months), b);
  return { years: Math.floor(months / 12), months: months % 12, days };
}

/** Whole months from a to b (a not after b). */
export const totalMonths = (a: Ymd, b: Ymd) => {
  const s = span(a, b);
  return s.years * 12 + s.months;
};

/** Monday to Friday days from a up to b, both included. */
export function weekdaysBetween(a: Ymd, b: Ymd): number {
  const n = daysBetween(a, b) + 1;
  if (n <= 0) return 0;
  const full = Math.floor(n / 7);
  let count = full * 5;
  const start = weekday(a);
  for (let i = 0; i < n % 7; i++) {
    const wd = (start + i) % 7;
    if (wd !== 0 && wd !== 6) count++;
  }
  return count;
}

/** The next birthday on or after `from`. Someone born on 29 February has it on 28 February in other years. */
export function nextBirthday(born: Ymd, from: Ymd): Ymd {
  for (const y of [from.y, from.y + 1]) {
    const d = born.m === 2 && born.d === 29 && !isLeap(y) ? 28 : born.d;
    const v = { y, m: born.m, d };
    if (compare(v, from) >= 0) return v;
  }
  return born; // not reached
}

export interface Age {
  span: Span;
  totalMonths: number;
  totalWeeks: number;
  totalDays: number;
  next: Ymd;
  daysToNext: number;
  bornOn: string;
}

/** Age on `on`. Null when `born` is after `on`. */
export function age(born: Ymd, on: Ymd): Age | null {
  if (compare(born, on) > 0) return null;
  const s = span(born, on);
  const days = daysBetween(born, on);
  const next = nextBirthday(born, on);
  return {
    span: s,
    totalMonths: s.years * 12 + s.months,
    totalWeeks: Math.floor(days / 7),
    totalDays: days,
    next,
    daysToNext: daysBetween(on, next),
    bornOn: WEEKDAYS[weekday(born)],
  };
}

/** Shifts a date by a number of days, weeks, months or years. */
export function shift(v: Ymd, n: number, unit: 'days' | 'weeks' | 'months' | 'years'): Ymd {
  if (unit === 'days') return addDays(v, n);
  if (unit === 'weeks') return addDays(v, n * 7);
  return addMonths(v, unit === 'months' ? n : n * 12);
}
