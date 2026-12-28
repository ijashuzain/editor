// Barcode generator: the formats offered, and checks that turn what was typed into
// a value the format can hold, with a plain reason when it can't. The bars are
// drawn by JsBarcode (MIT) in the page; this file has no DOM code so it can be
// tested on its own.

export type BarcodeFormat = 'CODE128' | 'EAN13' | 'EAN8' | 'UPC' | 'CODE39' | 'ITF14' | 'codabar';

export interface FormatInfo {
  id: BarcodeFormat;
  label: string;
  /** What it is used for, shown under the picker. */
  use: string;
  example: string;
}

export const FORMATS: FormatInfo[] = [
  { id: 'CODE128', label: 'Code 128', use: 'Any text or numbers. Shipping labels, stock and asset tags.', example: 'EDITOR-2026' },
  { id: 'EAN13', label: 'EAN-13', use: 'Retail products outside the US. 12 digits, the 13th is a check digit.', example: '590123412345' },
  { id: 'UPC', label: 'UPC-A', use: 'Retail products in the US and Canada. 11 digits, the 12th is a check digit.', example: '03600029145' },
  { id: 'EAN8', label: 'EAN-8', use: 'Small retail packs. 7 digits, the 8th is a check digit.', example: '9638507' },
  { id: 'CODE39', label: 'Code 39', use: 'Capital letters, digits and - . $ / + % and space. ID badges, older systems.', example: 'ABC-123' },
  { id: 'ITF14', label: 'ITF-14', use: 'Shipping cartons. 13 digits, the 14th is a check digit.', example: '1540014128876' },
  { id: 'codabar', label: 'Codabar', use: 'Libraries, blood banks and parcel services. Digits and - $ : / . +', example: 'A40156B' },
];

/** GS1 mod-10 check digit for EAN, UPC and ITF-14: weights 3 and 1 from the right. */
export function gs1CheckDigit(digits: string): number {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    const d = digits.charCodeAt(digits.length - 1 - i) - 48;
    sum += d * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10;
}

export type Checked = { ok: true; value: string; note?: string } | { ok: false; error: string };

const GS1_LENGTH: Partial<Record<BarcodeFormat, number>> = { EAN13: 13, UPC: 12, EAN8: 8, ITF14: 14 };

/** Check what was typed against the format, adding a missing check digit. */
export function checkValue(format: BarcodeFormat, raw: string): Checked {
  const input = raw.trim();
  if (!input) return { ok: false, error: 'Type what the barcode should hold.' };

  const full = GS1_LENGTH[format];
  if (full) {
    const v = input.replace(/[\s-]/g, '');
    const name = FORMATS.find((f) => f.id === format)!.label;
    if (!/^\d+$/.test(v)) return { ok: false, error: `${name} holds digits only.` };
    if (v.length === full - 1) {
      const c = gs1CheckDigit(v);
      return { ok: true, value: v + c, note: `Check digit ${c} added.` };
    }
    if (v.length !== full) return { ok: false, error: `${name} needs ${full - 1} digits (or ${full} with the check digit). This has ${v.length}.` };
    const want = gs1CheckDigit(v.slice(0, -1));
    if (Number(v[v.length - 1]) !== want) return { ok: false, error: `The last digit should be ${want}, the check digit for the first ${full - 1}. Check the number, or leave the last digit off.` };
    return { ok: true, value: v };
  }

  if (format === 'CODE128') {
    // Code 128 holds ASCII 0-127. Anything else (é, emoji) cannot be encoded.
    const bad = [...input].find((ch) => ch.charCodeAt(0) > 127);
    if (bad) return { ok: false, error: `Code 128 can’t hold “${bad}”. Use plain letters, digits and symbols.` };
    if (input.length > 80) return { ok: false, error: 'That is too long for one barcode. Keep it under 80 characters.' };
    return { ok: true, value: input };
  }

  if (format === 'CODE39') {
    const v = input.toUpperCase();
    const bad = [...v].find((ch) => !/[0-9A-Z\-. $/+%]/.test(ch));
    if (bad) return { ok: false, error: `Code 39 can’t hold “${bad}”. It takes capital letters, digits, space and - . $ / + %` };
    if (v.length > 43) return { ok: false, error: 'That is too long for a Code 39 barcode. Keep it under 43 characters.' };
    return { ok: true, value: v, note: v !== input ? 'Small letters turned into capitals.' : undefined };
  }

  // Codabar: digits and - $ : / . +, with optional start and stop letters A-D.
  let v = input.toUpperCase();
  const ends = /^[A-D].*[A-D]$/.test(v) && v.length > 1;
  const body = ends ? v.slice(1, -1) : v;
  const bad = [...body].find((ch) => !/[0-9\-$:/.+]/.test(ch));
  if (bad) return { ok: false, error: `Codabar can’t hold “${bad}”. It takes digits and - $ : / . +, with A, B, C or D only at the start and end.` };
  if (!body) return { ok: false, error: 'Codabar needs at least one digit between the start and stop letters.' };
  if (!ends) v = `A${v}A`;
  return { ok: true, value: v, note: ends ? undefined : 'Start and stop letters A added.' };
}

/** A file name from the value: letters, digits and dashes only. */
export function fileName(format: BarcodeFormat, value: string) {
  const safe = value.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  return `barcode-${format.toLowerCase()}${safe ? `-${safe}` : ''}`;
}
