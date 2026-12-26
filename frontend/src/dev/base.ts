// Number base conversion for whole numbers of any size, in bases 2 to 36. Uses
// BigInt, so long binary or hex values never lose digits the way Number would.

export const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';

export const PREFIX: Record<number, string> = { 2: '0b', 8: '0o', 16: '0x' };

export type BaseResult = { ok: true; value: bigint } | { ok: false; error: string };

/**
 * Reads a whole number written in `base`. Spaces, underscores and commas between
 * digits are ignored, a leading minus sign is kept, and 0b, 0o or 0x is accepted
 * when it matches the base.
 */
export function parseBase(input: string, base: number): BaseResult {
  if (!Number.isInteger(base) || base < 2 || base > 36) return { ok: false, error: 'The base must be a whole number from 2 to 36.' };
  let s = input.trim().toLowerCase().replace(/[\s_,]/g, '');
  if (!s) return { ok: false, error: 'Type a number.' };
  let negative = false;
  if (s[0] === '-' || s[0] === '+') {
    negative = s[0] === '-';
    s = s.slice(1);
  }
  const prefix = PREFIX[base];
  if (prefix && s.startsWith(prefix)) s = s.slice(2);
  if (!s) return { ok: false, error: 'Type some digits after the sign or prefix.' };
  if (s.includes('.')) return { ok: false, error: 'Only whole numbers can be converted, without a decimal point.' };
  const b = BigInt(base);
  let value = 0n;
  for (const ch of s) {
    const d = DIGITS.indexOf(ch);
    if (d < 0 || d >= base) {
      const allowed = base <= 10 ? `0 to ${base - 1}` : `0 to 9 and a to ${DIGITS[base - 1]}`;
      return { ok: false, error: `“${ch}” is not a digit in base ${base}. Use ${allowed}.` };
    }
    value = value * b + BigInt(d);
  }
  return { ok: true, value: negative ? -value : value };
}

/** Writes a number in `base`, optionally in capitals and with digits grouped from the right. */
export function toBase(value: bigint, base: number, opts: { upper?: boolean; group?: number } = {}): string {
  const negative = value < 0n;
  let s = (negative ? -value : value).toString(base);
  if (opts.upper) s = s.toUpperCase();
  if (opts.group && opts.group > 0) s = groupDigits(s, opts.group);
  return (negative ? '-' : '') + s;
}

/** "11111111" with size 4 gives "1111 1111". Pads nothing; only splits from the right. */
export function groupDigits(s: string, size: number): string {
  const parts: string[] = [];
  for (let end = s.length; end > 0; end -= size) parts.unshift(s.slice(Math.max(0, end - size), end));
  return parts.join(' ');
}

/** How many bits the number needs (without a sign bit). 0 needs 1. */
export function bitLength(value: bigint): number {
  const v = value < 0n ? -value : value;
  return v === 0n ? 1 : v.toString(2).length;
}

/** Digit group size that reads best in a base: 4 for binary, 3 for decimal, 2 for hex, otherwise 4. */
export const groupSize = (base: number) => (base === 2 ? 4 : base === 10 ? 3 : base === 16 ? 2 : base === 8 ? 3 : 4);
