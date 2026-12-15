// The invoice maker's data, sums and money formatting. The invoice lives in this
// browser only (localStorage); nothing here talks to a server.

export interface LineItem {
  id: string;
  description: string;
  qty: number;
  rate: number;
  /** Tax rate in percent for this line. */
  tax: number;
}

export interface Invoice {
  title: string;
  number: string;
  issued: string;
  due: string;
  currency: string;
  /** Name of the tax on this invoice: Tax, GST, VAT, Sales tax … */
  taxLabel: string;
  from: string;
  to: string;
  /** Shipping address or other details under "Ship to"; empty to leave out. */
  shipTo: string;
  items: LineItem[];
  discountType: 'percent' | 'amount';
  discount: number;
  shipping: number;
  paid: number;
  notes: string;
  terms: string;
  /** A small PNG data URL, or empty. */
  logo: string;
  accent: string;
  paper: Paper;
}

export type Paper = 'a4' | 'letter';

export const CURRENCIES: { code: string; label: string; locale: string }[] = [
  { code: 'INR', label: 'Indian rupee (₹)', locale: 'en-IN' },
  { code: 'USD', label: 'US dollar ($)', locale: 'en-US' },
  { code: 'EUR', label: 'Euro (€)', locale: 'en-IE' },
  { code: 'GBP', label: 'British pound (£)', locale: 'en-GB' },
  { code: 'AED', label: 'UAE dirham (AED)', locale: 'en-AE' },
  { code: 'SAR', label: 'Saudi riyal (SAR)', locale: 'en-SA' },
  { code: 'QAR', label: 'Qatari riyal (QAR)', locale: 'en-QA' },
  { code: 'KWD', label: 'Kuwaiti dinar (KWD)', locale: 'en-KW' },
  { code: 'OMR', label: 'Omani rial (OMR)', locale: 'en-OM' },
  { code: 'BHD', label: 'Bahraini dinar (BHD)', locale: 'en-BH' },
  { code: 'CAD', label: 'Canadian dollar (CA$)', locale: 'en-CA' },
  { code: 'AUD', label: 'Australian dollar (A$)', locale: 'en-AU' },
  { code: 'NZD', label: 'New Zealand dollar (NZ$)', locale: 'en-NZ' },
  { code: 'SGD', label: 'Singapore dollar (S$)', locale: 'en-SG' },
  { code: 'MYR', label: 'Malaysian ringgit (RM)', locale: 'en-MY' },
  { code: 'JPY', label: 'Japanese yen (¥)', locale: 'en-JP' },
  { code: 'CHF', label: 'Swiss franc (CHF)', locale: 'en-CH' },
  { code: 'ZAR', label: 'South African rand (R)', locale: 'en-ZA' },
  { code: 'NGN', label: 'Nigerian naira (₦)', locale: 'en-NG' },
  { code: 'PKR', label: 'Pakistani rupee (Rs)', locale: 'en-PK' },
  { code: 'LKR', label: 'Sri Lankan rupee (Rs)', locale: 'en-LK' },
  { code: 'PHP', label: 'Philippine peso (₱)', locale: 'en-PH' },
  { code: 'BRL', label: 'Brazilian real (R$)', locale: 'pt-BR' },
  { code: 'MXN', label: 'Mexican peso (MX$)', locale: 'es-MX' },
];

let seq = 0;
export const newId = () => `i${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return iso(new Date(y, m - 1, d + days));
}

/** A guess at the visitor's currency from their browser language. */
export function defaultCurrency(lang = typeof navigator !== 'undefined' ? navigator.language : 'en-US'): string {
  const region = (lang.split('-')[1] ?? '').toUpperCase();
  const byRegion: Record<string, string> = {
    IN: 'INR', US: 'USD', GB: 'GBP', AE: 'AED', SA: 'SAR', QA: 'QAR', KW: 'KWD', OM: 'OMR', BH: 'BHD', CA: 'CAD', AU: 'AUD', NZ: 'NZD',
    SG: 'SGD', MY: 'MYR', JP: 'JPY', CH: 'CHF', ZA: 'ZAR', NG: 'NGN', PK: 'PKR', LK: 'LKR', PH: 'PHP', BR: 'BRL', MX: 'MXN',
    DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', IE: 'EUR', PT: 'EUR', BE: 'EUR', AT: 'EUR', FI: 'EUR', GR: 'EUR',
  }; // prettier-ignore
  return byRegion[region] ?? 'USD';
}

export function blankInvoice(today = new Date(), currency = defaultCurrency()): Invoice {
  const issued = iso(today);
  return {
    title: 'Invoice',
    number: 'INV-0001',
    issued,
    due: addDays(issued, 14),
    currency,
    taxLabel: currency === 'INR' ? 'GST' : currency === 'GBP' || currency === 'EUR' || currency === 'AED' ? 'VAT' : 'Tax',
    from: '',
    to: '',
    shipTo: '',
    items: [{ id: newId(), description: '', qty: 1, rate: 0, tax: 0 }],
    discountType: 'percent',
    discount: 0,
    shipping: 0,
    paid: 0,
    notes: '',
    terms: '',
    logo: '',
    accent: '#2383e2',
    paper: currency === 'USD' || currency === 'CAD' || currency === 'MXN' ? 'letter' : 'a4',
  };
}

/** The next number in a series: INV-0009 → INV-0010, 2024/7 → 2024/8, A → A-2. */
export function nextNumber(n: string): string {
  const m = /^(.*?)(\d+)(\D*)$/.exec(n);
  if (!m) return n ? `${n}-2` : 'INV-0001';
  const next = String(Number(m[2]) + 1).padStart(m[2].length, '0');
  return m[1] + next + m[3];
}

/** Rounds to the currency's minor unit (2 places for most, 0 for yen, 3 for the Gulf dinars). */
export function decimals(currency: string): number {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

export function round(n: number, places = 2): number {
  const f = 10 ** places;
  return Math.round((n + Number.EPSILON * Math.sign(n)) * f) / f;
}

export interface Totals {
  lines: number[];
  subtotal: number;
  discount: number;
  /** Tax per rate, after the discount is spread over the lines. */
  taxes: { rate: number; amount: number }[];
  tax: number;
  shipping: number;
  total: number;
  paid: number;
  balance: number;
}

const num = (n: number) => (Number.isFinite(n) ? n : 0);

export function totals(inv: Invoice): Totals {
  const dp = decimals(inv.currency);
  const lines = inv.items.map((i) => round(num(i.qty) * num(i.rate), dp));
  const subtotal = round(lines.reduce((a, b) => a + b, 0), dp);
  const rawDiscount = inv.discountType === 'percent' ? (subtotal * Math.min(100, Math.max(0, num(inv.discount)))) / 100 : Math.max(0, num(inv.discount));
  const discount = round(Math.min(subtotal > 0 ? subtotal : 0, rawDiscount), dp);
  // The discount lowers each line's taxable amount in proportion to its size.
  const share = subtotal > 0 ? 1 - discount / subtotal : 1;
  const byRate = new Map<number, number>();
  inv.items.forEach((item, k) => {
    const rate = num(item.tax);
    if (!rate) return;
    byRate.set(rate, (byRate.get(rate) ?? 0) + (lines[k] * share * rate) / 100);
  });
  const taxes = [...byRate.entries()].sort((a, b) => a[0] - b[0]).map(([rate, amount]) => ({ rate, amount: round(amount, dp) }));
  const tax = round(taxes.reduce((a, t) => a + t.amount, 0), dp);
  const shipping = round(Math.max(0, num(inv.shipping)), dp);
  const total = round(subtotal - discount + tax + shipping, dp);
  const paid = round(Math.max(0, num(inv.paid)), dp);
  return { lines, subtotal, discount, taxes, tax, shipping, total, paid, balance: round(total - paid, dp) };
}

export function money(n: number, currency: string): string {
  const c = CURRENCIES.find((x) => x.code === currency);
  try {
    return new Intl.NumberFormat(c?.locale ?? 'en-US', { style: 'currency', currency }).format(n);
  } catch {
    return `${currency} ${n.toFixed(2)}`;
  }
}

/** A plain quantity or rate: no trailing zeros, grouping as the currency's country writes it. */
export function plain(n: number, currency: string): string {
  const c = CURRENCIES.find((x) => x.code === currency);
  return new Intl.NumberFormat(c?.locale ?? 'en-US', { maximumFractionDigits: 4 }).format(num(n));
}

/** "2024-03-01" → "1 Mar 2024" (or "Mar 1, 2024" for US letter-paper habits). */
export function longDate(isoDate: string, currency: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return isoDate;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  const locale = currency === 'USD' ? 'en-US' : 'en-GB';
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d);
}

/** Fill in anything missing from a saved invoice (older drafts, hand-edited JSON). */
export function normalizeInvoice(v: unknown): Invoice {
  const base = blankInvoice();
  if (!v || typeof v !== 'object') return base;
  const o = v as Partial<Invoice>;
  const str = (x: unknown, d: string) => (typeof x === 'string' ? x : d);
  const n = (x: unknown, d = 0) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
  return {
    title: str(o.title, base.title),
    number: str(o.number, base.number),
    issued: str(o.issued, base.issued),
    due: str(o.due, base.due),
    currency: CURRENCIES.some((c) => c.code === o.currency) ? o.currency! : base.currency,
    taxLabel: str(o.taxLabel, base.taxLabel),
    from: str(o.from, ''),
    to: str(o.to, ''),
    shipTo: str(o.shipTo, ''),
    items: Array.isArray(o.items)
      ? o.items.slice(0, 200).map((i) => ({ id: newId(), description: str(i?.description, ''), qty: n(i?.qty, 1), rate: n(i?.rate), tax: n(i?.tax) }))
      : base.items,
    discountType: o.discountType === 'amount' ? 'amount' : 'percent',
    discount: n(o.discount),
    shipping: n(o.shipping),
    paid: n(o.paid),
    notes: str(o.notes, ''),
    terms: str(o.terms, ''),
    logo: typeof o.logo === 'string' && o.logo.startsWith('data:image/') ? o.logo : '',
    accent: typeof o.accent === 'string' && /^#[0-9a-f]{6}$/i.test(o.accent) ? o.accent : base.accent,
    paper: o.paper === 'letter' ? 'letter' : 'a4',
  };
}
