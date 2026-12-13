// Find and replace. Plain text by default; with "Regular expression" on, the find
// box is a JavaScript pattern and the replacement can use $1, $& and \n.

export interface FindOptions {
  matchCase: boolean;
  wholeWord: boolean;
  regex: boolean;
}

/** Most matches shown highlighted; counting and replacing have no limit. */
export const HIGHLIGHT_LIMIT = 2000;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The pattern for the find box, or an error message for a pattern that doesn't parse. */
export function buildPattern(find: string, o: FindOptions): RegExp | string | null {
  if (!find) return null;
  const flags = 'g' + (o.matchCase ? '' : 'i') + (o.regex ? 'm' : '') + 'u';
  let source = o.regex ? find : escapeRe(find);
  if (o.wholeWord) source = `(?<![\\p{L}\\p{M}\\p{N}_])(?:${source})(?![\\p{L}\\p{M}\\p{N}_])`;
  try {
    return new RegExp(source, flags);
  } catch (e) {
    // Patterns written without the u flag in mind (like \- outside a set) still work without it.
    if (!o.wholeWord) {
      try {
        return new RegExp(source, flags.replace('u', ''));
      } catch {
        /* report the first error */
      }
    }
    return (e as Error).message.replace(/^Invalid regular expression: /, '');
  }
}

export interface Match {
  start: number;
  end: number;
}

/** Non-empty matches, in order. */
export function findMatches(text: string, re: RegExp, limit = Infinity): { matches: Match[]; total: number } {
  const matches: Match[] = [];
  let total = 0;
  for (const m of text.matchAll(re)) {
    if (!m[0].length) continue;
    total++;
    if (matches.length < limit) matches.push({ start: m.index!, end: m.index! + m[0].length });
  }
  return { matches, total };
}

/** Turn \n and \t typed in the replace box into a new line and a tab (regular expression mode). */
const unescape = (s: string) => s.replace(/\\(\\|n|t)/g, (_, c: string) => (c === 'n' ? '\n' : c === 't' ? '\t' : '\\'));

export function replaceAll(text: string, re: RegExp, replacement: string, o: FindOptions): { text: string; count: number } {
  let count = 0;
  const out = text.replace(re, (...args) => {
    const whole = args[0] as string;
    if (!whole.length) return whole;
    count++;
    if (!o.regex) return replacement;
    // Expand $1, $&, $<name> the way String.replace would.
    const groups = typeof args[args.length - 1] === 'object' ? (args[args.length - 1] as Record<string, string> | undefined) : undefined;
    const subs = args.slice(1, groups ? -3 : -2) as (string | undefined)[];
    return unescape(replacement).replace(/\$(\$|&|\d{1,2}|<([^>]+)>)/g, (tok, k: string, name?: string) => {
      if (k === '$') return '$';
      if (k === '&') return whole;
      if (name !== undefined) return groups?.[name] ?? '';
      const i = Number(k);
      return i >= 1 && i <= subs.length ? (subs[i - 1] ?? '') : tok;
    });
  });
  return { text: out, count };
}
