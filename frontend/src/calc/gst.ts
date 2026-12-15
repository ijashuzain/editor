// GST (India). Add GST to a price before tax, or take it out of a price that
// already includes it. Within one state the tax is split equally into CGST and
// SGST; between states it is charged as IGST.

/**
 * The main rates since 22 September 2025 (56th GST Council meeting): 5% for most
 * everyday goods and services, 18% the standard rate, and 40% for luxury and sin
 * goods. Some items have other rates (and older invoices used 12% and 28%), so the
 * page also takes any rate typed in.
 */
export const GST_RATES = [5, 18, 40] as const;

export type GstMode = 'add' | 'remove';

export interface GstResult {
  /** Price before tax. */
  base: number;
  /** The GST amount. */
  gst: number;
  /** Price including tax. */
  total: number;
  /** Half of the tax each, for a sale within one state. */
  cgst: number;
  sgst: number;
}

export function gst(amount: number, rate: number, mode: GstMode): GstResult {
  const base = mode === 'add' ? amount : (amount * 100) / (100 + rate);
  const tax = mode === 'add' ? (amount * rate) / 100 : amount - base;
  return { base, gst: tax, total: base + tax, cgst: tax / 2, sgst: tax / 2 };
}
