// Text to binary, hex, octal or decimal bytes, and back. Text is turned into UTF-8
// bytes first, so emoji and every language work: "é" is two bytes, "😀" is four.

export type ByteFormat = 'binary' | 'hex' | 'octal' | 'decimal';

const RADIX: Record<ByteFormat, number> = { binary: 2, hex: 16, octal: 8, decimal: 10 };
const WIDTH: Record<ByteFormat, number> = { binary: 8, hex: 2, octal: 3, decimal: 3 };
const NAME: Record<ByteFormat, string> = { binary: 'binary', hex: 'hex', octal: 'octal', decimal: 'decimal' };

/** The UTF-8 bytes of the text, each written in the format and padded to a fixed width (decimal is not padded). */
export function textToCodes(text: string, format: ByteFormat, opts: { spaced?: boolean; upper?: boolean } = {}): string {
  const bytes = new TextEncoder().encode(text);
  const codes = [...bytes].map((b) => {
    const s = b.toString(RADIX[format]);
    const padded = format === 'decimal' ? s : s.padStart(WIDTH[format], '0');
    return opts.upper ? padded.toUpperCase() : padded;
  });
  return codes.join(opts.spaced === false ? '' : ' ');
}

export type DecodeResult = { ok: true; text: string; bytes: number } | { ok: false; error: string };

/**
 * Reads bytes written in the format and decodes them as UTF-8. Bytes can be split
 * by spaces, commas or new lines. Binary and hex can also be one unbroken run
 * (8 or 2 digits a byte); hex may use 0x in front of each byte.
 */
export function codesToText(input: string, format: ByteFormat): DecodeResult {
  let s = input.trim();
  if (!s) return { ok: true, text: '', bytes: 0 };
  if (format === 'hex') s = s.replace(/0x/gi, ' ').replace(/\\x/gi, ' ');
  if (format === 'binary') s = s.replace(/0b/gi, ' ');
  let tokens = s.split(/[\s,;]+/).filter(Boolean);
  const width = WIDTH[format];
  if ((format === 'binary' || format === 'hex') && tokens.length === 1 && tokens[0].length > width) {
    const run = tokens[0];
    if (run.length % width !== 0) {
      return { ok: false, error: `${format === 'binary' ? 'Binary' : 'Hex'} without spaces needs ${width} digits for each byte, but there are ${run.length} digits.` };
    }
    tokens = run.match(new RegExp(`.{${width}}`, 'g'))!;
  }
  const valid = format === 'binary' ? /^[01]+$/ : format === 'hex' ? /^[0-9a-f]+$/i : format === 'octal' ? /^[0-7]+$/ : /^\d+$/;
  const bytes = new Uint8Array(tokens.length);
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (!valid.test(t)) return { ok: false, error: `“${t}” (byte ${i + 1}) is not a ${NAME[format]} number.` };
    const n = parseInt(t, RADIX[format]);
    if (n > 255) return { ok: false, error: `“${t}” (byte ${i + 1}) is more than 255, so it does not fit in one byte.` };
    bytes[i] = n;
  }
  try {
    return { ok: true, text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), bytes: bytes.length };
  } catch {
    return { ok: false, error: 'These bytes are not valid UTF-8 text. A byte may be missing or in the wrong order.' };
  }
}
