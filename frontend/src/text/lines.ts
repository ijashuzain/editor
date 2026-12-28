// Line tools: remove duplicate lines, sort lines, and remove line breaks and
// extra spaces. Plain functions on a string, so the pages and the tests share them.
// Windows (\r\n) and old Mac (\r) line endings are read as ordinary line breaks.

export const splitLines = (text: string): string[] => text.replace(/\r\n?/g, '\n').split('\n');

/** Spaces, tabs and other blank characters, but not line breaks. */
const BLANKS = /[^\S\n]+/g;

/* ---------- remove duplicate lines ---------- */

export interface DedupeOptions {
  /** Treat Apple and apple as the same line. */
  ignoreCase: boolean;
  /** Ignore spaces at the start and end of a line when comparing (and drop them from the result). */
  trim: boolean;
  /** Leave empty lines out of the result. */
  removeEmpty: boolean;
}

export interface DedupeResult {
  text: string;
  /** Lines in the result. */
  kept: number;
  /** Repeated lines taken out (empty lines dropped by removeEmpty are not counted). */
  removed: number;
}

/** Keeps the first time each line appears, in the original order. */
export function removeDuplicateLines(text: string, o: DedupeOptions): DedupeResult {
  if (!text) return { text: '', kept: 0, removed: 0 };
  const seen = new Set<string>();
  const out: string[] = [];
  let removed = 0;
  for (const raw of splitLines(text)) {
    const line = o.trim ? raw.trim() : raw;
    if (!line.trim()) {
      // Blank lines keep the text's paragraphs unless asked to go; they are never "duplicates".
      if (!o.removeEmpty) out.push(line);
      continue;
    }
    const key = o.ignoreCase ? line.toLocaleLowerCase() : line;
    if (seen.has(key)) {
      removed++;
      continue;
    }
    seen.add(key);
    out.push(line);
  }
  return { text: out.join('\n'), kept: out.length, removed };
}

/* ---------- sort lines ---------- */

export type SortOrder = 'az' | 'za' | 'short' | 'long' | 'number' | 'shuffle' | 'reverse';

export const SORT_ORDERS: { id: SortOrder; label: string }[] = [
  { id: 'az', label: 'A to Z' },
  { id: 'za', label: 'Z to A' },
  { id: 'number', label: 'By number' },
  { id: 'short', label: 'Shortest first' },
  { id: 'long', label: 'Longest first' },
  { id: 'reverse', label: 'Reverse order' },
  { id: 'shuffle', label: 'Shuffle' },
];

export interface SortOptions {
  order: SortOrder;
  /** When false, capitals sort before small letters (B before a). */
  ignoreCase: boolean;
  removeEmpty: boolean;
  /** Also take out repeated lines (exact match after trimming). */
  unique: boolean;
}

/** The first number in a line, such as 12 in "Item 12" or -3.5 in "x = -3.5"; commas between digits are read as thousands. */
export function firstNumber(line: string): number | null {
  const m = /-?\d[\d,]*(?:\.\d+)?|-?\.\d+/.exec(line);
  if (!m) return null;
  const n = Number(m[0].replace(/,(?=\d{3}(\D|$))/g, ''));
  return Number.isFinite(n) ? n : null;
}

/**
 * Sorts lines. A to Z is "natural": numbers inside lines are compared as numbers,
 * so "Item 2" comes before "Item 10". Lines with no number go after the others in
 * By number. Ties keep their original order. Shuffle uses `random`, which tests can fix.
 */
export function sortLines(text: string, o: SortOptions, random: () => number = Math.random): string {
  if (!text) return '';
  let lines = splitLines(text);
  if (o.removeEmpty) lines = lines.filter((l) => l.trim());
  if (o.unique) {
    const seen = new Set<string>();
    lines = lines.filter((l) => {
      const key = o.ignoreCase ? l.trim().toLocaleLowerCase() : l.trim();
      if (!key) return true;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: o.ignoreCase ? 'base' : 'variant', caseFirst: 'upper' });
  const alpha = (a: string, b: string) => {
    const c = collator.compare(a.trim(), b.trim());
    // Collator puts capitals first only among otherwise equal words; without ignoreCase all capitals go first, as a plain sort would.
    if (!o.ignoreCase && c !== 0) {
      const ua = /^\p{Lu}/u.test(a.trim());
      const ub = /^\p{Lu}/u.test(b.trim());
      if (ua !== ub) return ua ? -1 : 1;
    }
    return c;
  };
  const len = (s: string) => [...s].length;
  switch (o.order) {
    case 'az':
      return [...lines].sort(alpha).join('\n');
    case 'za':
      return [...lines].sort((a, b) => alpha(b, a)).join('\n');
    case 'short':
      return [...lines].sort((a, b) => len(a) - len(b) || alpha(a, b)).join('\n');
    case 'long':
      return [...lines].sort((a, b) => len(b) - len(a) || alpha(a, b)).join('\n');
    case 'number':
      return [...lines]
        .sort((a, b) => {
          const na = firstNumber(a);
          const nb = firstNumber(b);
          if (na === null && nb === null) return alpha(a, b);
          if (na === null) return 1;
          if (nb === null) return -1;
          return na - nb || alpha(a, b);
        })
        .join('\n');
    case 'reverse':
      return [...lines].reverse().join('\n');
    case 'shuffle': {
      const out = [...lines];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out.join('\n');
    }
  }
}

/** A shuffle that uses the browser's strong random numbers, so every order is equally likely. */
export function cryptoRandom(): number {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] / 2 ** 32;
}

/* ---------- remove line breaks and extra spaces ---------- */

export type BreakMode = 'all' | 'paragraphs' | 'empty' | 'keep';

export const BREAK_MODES: { id: BreakMode; label: string }[] = [
  { id: 'all', label: 'Remove all line breaks' },
  { id: 'paragraphs', label: 'Keep paragraphs' },
  { id: 'empty', label: 'Remove empty lines only' },
  { id: 'keep', label: 'Keep line breaks' },
];

export interface CleanOptions {
  mode: BreakMode;
  /** Turn runs of spaces and tabs into one space and trim each line. */
  extraSpaces: boolean;
  /** What goes between joined lines. */
  joiner: string;
}

/**
 * Removes line breaks the way the mode says. "Keep paragraphs" joins the lines of
 * each paragraph but keeps one empty line between paragraphs, which fixes text
 * copied out of a PDF or an email. Empty lines are dropped whenever lines are joined.
 */
export function removeLineBreaks(text: string, o: CleanOptions): string {
  if (!text) return '';
  const tidy = (s: string) => (o.extraSpaces ? s.replace(BLANKS, ' ').trim() : s);
  const join = (lines: string[]) => {
    let out = '';
    for (const raw of lines) {
      const line = o.extraSpaces ? tidy(raw) : raw;
      if (!line.trim()) continue;
      out = out ? out + o.joiner + line : line;
    }
    return out;
  };
  const lines = splitLines(text);
  switch (o.mode) {
    case 'all':
      return join(lines);
    case 'paragraphs': {
      const paras: string[][] = [[]];
      for (const l of lines) {
        if (l.trim()) paras[paras.length - 1].push(l);
        else if (paras[paras.length - 1].length) paras.push([]);
      }
      return paras.filter((p) => p.length).map(join).join('\n\n');
    }
    case 'empty':
      return lines.filter((l) => l.trim()).map(tidy).join('\n');
    case 'keep':
      return lines.map(tidy).join('\n');
  }
}

/** Line count of a text the way the pages show it: an empty text has none. */
export const lineCount = (text: string) => (text ? splitLines(text).length : 0);
