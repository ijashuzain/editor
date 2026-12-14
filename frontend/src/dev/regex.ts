// Regex tester logic. Matching runs in a Web Worker (regex.worker.ts) so a pattern
// that backtracks forever can be stopped instead of freezing the page; this file
// holds the parts that need no worker and are easy to test.

export interface RegexMatch {
  index: number;
  text: string;
  /** Numbered groups ($1, $2…); undefined when a group did not take part. */
  groups: (string | undefined)[];
  named: Record<string, string | undefined>;
}

export interface RegexRun {
  matches: RegexMatch[];
  /** Set when the replace box is used. */
  replaced?: string;
  /** True when the list was cut at MAX_MATCHES. */
  capped: boolean;
}

export const MAX_MATCHES = 5000;
export const FLAGS = ['g', 'i', 'm', 's', 'u', 'y'] as const;

/** Builds the RegExp or says what is wrong with it. Accepts /pattern/flags too. */
export function compile(pattern: string, flags: string): { re: RegExp } | { error: string } {
  let p = pattern;
  let f = flags;
  const lit = /^\/([\s\S]+)\/([a-z]*)$/.exec(pattern);
  if (lit) {
    p = lit[1];
    f = [...new Set(lit[2] + flags)].join('');
  }
  try {
    return { re: new RegExp(p, f) };
  } catch (e) {
    return { error: (e as Error).message.replace(/^Invalid regular expression: /, '').replace(/^\/.*\/[a-z]*: /, '') };
  }
}

export function run(re: RegExp, text: string, replacement?: string): RegexRun {
  const matches: RegexMatch[] = [];
  let capped = false;
  const add = (m: RegExpExecArray) =>
    matches.push({ index: m.index, text: m[0], groups: m.slice(1), named: m.groups ? { ...m.groups } : {} });
  if (re.global || re.sticky) {
    const r = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    r.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = r.exec(text))) {
      if (matches.length >= MAX_MATCHES) {
        capped = true;
        break;
      }
      add(m);
      if (m[0] === '') r.lastIndex += re.unicode && text.codePointAt(r.lastIndex)! > 0xffff ? 2 : 1;
      if (re.sticky && !re.global) break;
    }
  } else {
    const m = re.exec(text);
    if (m) add(m);
  }
  return { matches, capped, replaced: replacement === undefined ? undefined : text.replace(re, replacement) };
}

/** Splits the text into plain and matched pieces, for highlighting. */
export function segments(text: string, matches: RegexMatch[]): { text: string; match?: number }[] {
  const out: { text: string; match?: number }[] = [];
  let at = 0;
  matches.forEach((m, i) => {
    if (m.index < at) return;
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    if (m.text) out.push({ text: m.text, match: i });
    at = m.index + m.text.length;
  });
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

/** A starter cheat sheet. */
export const CHEATS: { token: string; meaning: string }[] = [
  { token: '.', meaning: 'Any character except a line break' },
  { token: '\\d \\w \\s', meaning: 'Digit, word character, whitespace' },
  { token: '\\D \\W \\S', meaning: 'Not a digit, word character, whitespace' },
  { token: '[abc] [^abc]', meaning: 'One of, or none of, these characters' },
  { token: '^ $', meaning: 'Start and end of the text (or line, with m)' },
  { token: '\\b', meaning: 'Word boundary' },
  { token: '* + ?', meaning: '0 or more, 1 or more, 0 or 1' },
  { token: '{2,5}', meaning: 'Between 2 and 5 times' },
  { token: '*? +?', meaning: 'As few as possible (lazy)' },
  { token: '(…) (?<name>…)', meaning: 'Capture group, named group' },
  { token: '(?:…)', meaning: 'Group without capturing' },
  { token: 'a|b', meaning: 'a or b' },
  { token: '(?=…) (?!…)', meaning: 'Followed by, not followed by' },
  { token: '(?<=…) (?<!…)', meaning: 'Preceded by, not preceded by' },
  { token: '$1 $<name>', meaning: 'In Replace: insert a group' },
];

export const SAMPLES: { name: string; pattern: string; flags: string }[] = [
  { name: 'Email', pattern: '[\\w.+-]+@[\\w-]+\\.[\\w.-]+', flags: 'gi' },
  { name: 'URL', pattern: 'https?:\\/\\/[^\\s/$.?#].[^\\s]*', flags: 'gi' },
  { name: 'Phone', pattern: '\\+?\\d[\\d\\s().-]{7,}\\d', flags: 'g' },
  { name: 'Date (YYYY-MM-DD)', pattern: '(?<year>\\d{4})-(?<month>0[1-9]|1[0-2])-(?<day>0[1-9]|[12]\\d|3[01])', flags: 'g' },
  { name: 'Hex color', pattern: '#(?:[0-9a-f]{3}){1,2}\\b', flags: 'gi' },
  { name: 'IPv4', pattern: '\\b(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\b', flags: 'g' },
];
