// Roman numerals from 1 to 3,999 in the standard form (IV, not IIII), and back,
// with plain explanations when a numeral is not written the standard way.

export const ROMAN_MIN = 1;
export const ROMAN_MAX = 3999;

const PAIRS: [number, string][] = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

export const SYMBOLS: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };

/** The standard Roman numeral for a whole number from 1 to 3,999, with its parts. */
export function toRoman(n: number): { ok: true; roman: string; parts: [string, number][] } | { ok: false; error: string } {
  if (!Number.isInteger(n)) return { ok: false, error: 'Roman numerals are for whole numbers only.' };
  if (n < ROMAN_MIN) return { ok: false, error: 'Roman numerals start at 1. There is no numeral for zero or negative numbers.' };
  if (n > ROMAN_MAX) return { ok: false, error: `The standard numerals go up to ${ROMAN_MAX.toLocaleString('en-US')} (MMMCMXCIX).` };
  const parts: [string, number][] = [];
  let left = n;
  for (const [v, s] of PAIRS) {
    while (left >= v) {
      parts.push([s, v]);
      left -= v;
    }
  }
  return { ok: true, roman: parts.map((p) => p[0]).join(''), parts };
}

const STANDARD = /^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;

/** Reads a Roman numeral. Lower case is fine. Only the standard form is accepted, with a reason when it is not. */
export function fromRoman(input: string): { ok: true; value: number; parts: [string, number][] } | { ok: false; error: string } {
  const s = input.trim().toUpperCase().replace(/\s+/g, '');
  if (!s) return { ok: false, error: 'Type a Roman numeral.' };
  const bad = [...s].find((c) => !(c in SYMBOLS));
  if (bad) return { ok: false, error: `“${bad}” is not a Roman numeral. Use only I, V, X, L, C, D and M.` };
  if (STANDARD.test(s)) {
    const parts: [string, number][] = [];
    for (let i = 0; i < s.length; ) {
      const two = s.slice(i, i + 2);
      const pair = PAIRS.find(([, sym]) => sym.length === 2 && sym === two);
      if (pair) {
        parts.push([pair[1], pair[0]]);
        i += 2;
      } else {
        parts.push([s[i], SYMBOLS[s[i]]]);
        i++;
      }
    }
    return { ok: true, value: parts.reduce((t, [, v]) => t + v, 0), parts };
  }
  return { ok: false, error: explain(s) };
}

/** Why a numeral is not standard, and its standard form where the meaning is clear. */
function explain(s: string): string {
  const fourInRow = /(I{4}|X{4}|C{4}|M{4})/.exec(s);
  const repeatedFive = /(V.*V|L.*L|D.*D)/.exec(s);
  // Read it the loose way (a smaller symbol before a bigger one subtracts) to suggest the standard form.
  let loose = 0;
  for (let i = 0; i < s.length; i++) {
    const v = SYMBOLS[s[i]];
    const next = SYMBOLS[s[i + 1]] ?? 0;
    loose += v < next ? -v : v;
  }
  const suggestion = loose >= ROMAN_MIN && loose <= ROMAN_MAX ? toRoman(loose) : null;
  const hint = suggestion?.ok && suggestion.roman !== s ? ` If you meant ${loose.toLocaleString('en-US')}, the standard form is ${suggestion.roman}.` : '';
  if (/^M{4,}/.test(s)) return `Standard Roman numerals stop at ${ROMAN_MAX.toLocaleString('en-US')} (MMMCMXCIX), so M can appear at most three times.`;
  if (fourInRow) return `${fourInRow[1][0]} is repeated four times in a row. The standard form uses at most three, then subtracts, as in IV for 4.${hint}`;
  if (repeatedFive) return `${repeatedFive[1][0]} can appear only once, because two of them make the next symbol.${hint}`;
  const sub = /(I[LCDM]|X[DM]|V[XLCDM]|L[CDM]|D[M])/.exec(s);
  if (sub) return `“${sub[1]}” is not an allowed subtraction. Only IV, IX, XL, XC, CD and CM are used.${hint}`;
  return `This is not written the standard way.${hint}`;
}
