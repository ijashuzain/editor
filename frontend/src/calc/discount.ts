// Sale prices: a discount in percent or as an amount off, an optional extra
// discount taken off the already reduced price ("extra 10% off"), and the other
// way round, the discount from a list price and a sale price.

export interface DiscountResult {
  final: number;
  saved: number;
  /** All the discounts together, as a percent of the original price. */
  percent: number;
}

export function discount(price: number, off: number, kind: 'percent' | 'amount', extraPercent = 0): DiscountResult {
  const first = kind === 'percent' ? price * (1 - off / 100) : price - off;
  const final = Math.max(0, first * (1 - extraPercent / 100));
  const saved = price - final;
  return { final, saved, percent: price === 0 ? 0 : (saved / price) * 100 };
}

/** The discount that turns `price` into `sale`. Null for a zero price. */
export function discountFrom(price: number, sale: number): { saved: number; percent: number } | null {
  if (price === 0) return null;
  const saved = price - sale;
  return { saved, percent: (saved / price) * 100 };
}
