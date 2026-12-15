// Reading and showing numbers for the calculators. Everything here is plain
// arithmetic on JavaScript numbers, rounded only when shown.

/** A typed number: accepts "1,20,000", " 12.5 ", "₹500" and "-3". Null when it isn't one. */
export function parseNum(text: string): number | null {
  const t = text.replace(/[,\s₹$€£%]/g, '');
  if (!t || !/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Rounds to `digits` decimals, half away from zero, without 1.005 → 1.00 surprises. */
export function round(n: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.sign(n) * Math.round(Math.abs(n) * f * (1 + Number.EPSILON)) / f;
}

/** "1,23,456.5" style for rupee amounts (Indian grouping), up to 2 decimals. */
export function inr(n: number, digits = 2): string {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(round(n, digits));
}

/** A plain number in the reader's own grouping, up to `digits` decimals. */
export function num(n: number, digits = 2, locale?: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(round(n, digits));
}
