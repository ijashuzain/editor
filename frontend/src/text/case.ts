// Case converter. Every conversion keeps line breaks; the code-style cases
// (camelCase, snake_case …) convert each line on its own.

export type CaseId =
  | 'sentence'
  | 'lower'
  | 'upper'
  | 'title'
  | 'capitalized'
  | 'alternating'
  | 'inverse'
  | 'camel'
  | 'pascal'
  | 'snake'
  | 'kebab'
  | 'constant';

export const CASES: { id: CaseId; label: string; example: string }[] = [
  { id: 'sentence', label: 'Sentence case', example: 'The quick brown fox.' },
  { id: 'lower', label: 'lower case', example: 'the quick brown fox' },
  { id: 'upper', label: 'UPPER CASE', example: 'THE QUICK BROWN FOX' },
  { id: 'title', label: 'Title Case', example: 'The Quick Brown Fox' },
  { id: 'capitalized', label: 'Capitalize Each Word', example: 'The Quick Brown Fox' },
  { id: 'alternating', label: 'aLtErNaTiNg', example: 'tHe QuIcK bRoWn' },
  { id: 'inverse', label: 'InVeRsE', example: 'tHE qUICK bROWN' },
  { id: 'camel', label: 'camelCase', example: 'theQuickBrownFox' },
  { id: 'pascal', label: 'PascalCase', example: 'TheQuickBrownFox' },
  { id: 'snake', label: 'snake_case', example: 'the_quick_brown_fox' },
  { id: 'kebab', label: 'kebab-case', example: 'the-quick-brown-fox' },
  { id: 'constant', label: 'CONSTANT_CASE', example: 'THE_QUICK_BROWN_FOX' },
];

/** Short words that stay lower case inside a title (AP / Chicago style). */
const SMALL = new Set(
  'a an and as at but by en for if in nor of off on or per so the to up via vs v yet from into onto with over'.split(' '),
);

const LETTER = /\p{L}/u;
const upFirst = (w: string) => {
  const chars = Array.from(w);
  const i = chars.findIndex((c) => LETTER.test(c));
  if (i < 0) return w;
  chars[i] = chars[i].toUpperCase();
  return chars.join('');
};

/** Sentence case: lower case, then a capital at the start of each sentence and for "I". */
function sentenceCase(text: string): string {
  return text
    .toLowerCase()
    .replace(/(^|[.!?…]["'”’)\]]*\s+|\n\s*)(\P{L}*)(\p{L})/gu, (_, a: string, b: string, c: string) => a + b + c.toUpperCase())
    .replace(/(?<![\p{L}\p{N}_])i(?=$|[^\p{L}\p{N}_])/gu, 'I')
    .replace(/(?<![\p{L}\p{N}_])i(?=['’](?:m|ve|ll|d)\b)/gu, 'I');
}

/**
 * Title case: capital first letters, small words lower case except first and last.
 * Words written in capitals (NASA, PDF) stay that way unless the whole text is capitals.
 */
function titleCase(text: string, small = true): string {
  const keepCaps = text !== text.toUpperCase();
  return text
    .split('\n')
    .map((line) => {
      const parts = line.split(/(\s+)/);
      const wordIdx = parts.map((p, i) => (/\S/.test(p) ? i : -1)).filter((i) => i >= 0);
      const first = wordIdx[0];
      const last = wordIdx[wordIdx.length - 1];
      return parts
        .map((p, i) => {
          if (!/\S/.test(p)) return p;
          if (keepCaps && p.length > 1 && /\p{Lu}/u.test(p) && p === p.toUpperCase()) return p;
          // Hyphenated words get a capital on each part (Well-Known).
          const lower = p.toLowerCase();
          const bare = lower.replace(/^\P{L}+|\P{L}+$/gu, '');
          const afterColon = i > 0 && /[:—–]\s*$/.test(parts.slice(0, i).join(''));
          if (small && i !== first && i !== last && !afterColon && SMALL.has(bare)) return lower;
          return lower.split('-').map(upFirst).join('-');
        })
        .join('');
    })
    .join('\n');
}

/** Split a line into words for the code-style cases, including camelCase and number boundaries. */
export function codeWords(line: string): string[] {
  return line
    .replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2')
    .replace(/['’]/g, '')
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean);
}

const perLine = (text: string, f: (words: string[]) => string) =>
  text
    .split('\n')
    .map((l) => f(codeWords(l)))
    .join('\n');

export function convertCase(text: string, id: CaseId): string {
  switch (id) {
    case 'lower':
      return text.toLowerCase();
    case 'upper':
      return text.toUpperCase();
    case 'sentence':
      return sentenceCase(text);
    case 'title':
      return titleCase(text);
    case 'capitalized':
      return text.toLowerCase().replace(/(^|[^\p{L}\p{M}\p{N}'’])(\p{L})/gu, (_, a: string, c: string) => a + c.toUpperCase());
    case 'alternating': {
      let n = 0;
      return Array.from(text)
        .map((c) => (LETTER.test(c) ? (n++ % 2 ? c.toUpperCase() : c.toLowerCase()) : c))
        .join('');
    }
    case 'inverse':
      return Array.from(text)
        .map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()))
        .join('');
    case 'camel':
      return perLine(text, (w) => w.map((x, i) => (i ? upFirst(x.toLowerCase()) : x.toLowerCase())).join(''));
    case 'pascal':
      return perLine(text, (w) => w.map((x) => upFirst(x.toLowerCase())).join(''));
    case 'snake':
      return perLine(text, (w) => w.map((x) => x.toLowerCase()).join('_'));
    case 'kebab':
      return perLine(text, (w) => w.map((x) => x.toLowerCase()).join('-'));
    case 'constant':
      return perLine(text, (w) => w.map((x) => x.toUpperCase()).join('_'));
  }
}
