// Turns titles into URL slugs ("Café & Crème: 10 Tips!" -> "cafe-and-creme-10-tips").
// Runs in the browser; no data leaves the page.

export interface SlugOptions {
  /** Joins the words. */
  separator: '-' | '_' | '.';
  lowercase: boolean;
  /** Longest slug, cut at a word break. 0 means no limit. */
  maxLength: number;
  /** Leave out short English words like "a", "the" and "of". */
  removeStopWords: boolean;
  /** Keep letters from other scripts (Malayalam, Hindi, Arabic …) instead of dropping them. */
  keepUnicode: boolean;
  /** Write & as "and". */
  ampersand: boolean;
}

export const DEFAULT_SLUG_OPTIONS: SlugOptions = {
  separator: '-',
  lowercase: true,
  maxLength: 0,
  removeStopWords: false,
  keepUnicode: false,
  ampersand: true,
};

/** Letters that Unicode normalization doesn't split into a plain letter and an accent. */
const SPECIAL: Record<string, string> = {
  ß: 'ss', ẞ: 'SS', æ: 'ae', Æ: 'AE', œ: 'oe', Œ: 'OE', ø: 'o', Ø: 'O', đ: 'd', Đ: 'D', ð: 'd', Ð: 'D',
  ł: 'l', Ł: 'L', þ: 'th', Þ: 'TH', ı: 'i', ħ: 'h', Ħ: 'H', ŋ: 'ng', Ŋ: 'NG', ĸ: 'k', ſ: 's',
};

export const STOP_WORDS = new Set(
  'a an the and or but nor of to in on at by for from with as is are was were be been it its this that these those into onto over under than then so if'.split(' '),
);

/** "Crème brûlée" -> "Creme brulee". Other scripts are left as they are. */
export function transliterate(text: string): string {
  return text
    .replace(/[ßẞæÆœŒøØđĐðÐłŁþÞıħĦŋŊĸſ]/g, (c) => SPECIAL[c] ?? c)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '');
}

export function slugify(text: string, o: SlugOptions = DEFAULT_SLUG_OPTIONS): string {
  let s = text.trim();
  if (o.ampersand) s = s.replace(/&/g, ' and ');
  // Apostrophes join words ("don't" -> "dont") rather than splitting them.
  s = s.replace(/['’‘`]/g, '');
  s = o.keepUnicode ? s.normalize('NFC') : transliterate(s);
  if (o.lowercase) s = s.toLowerCase();
  const word = o.keepUnicode ? /[\p{L}\p{M}\p{N}]+/gu : /[A-Za-z0-9]+/g;
  let words: string[] = s.match(word) ?? [];
  if (o.removeStopWords) {
    const kept = words.filter((w) => !STOP_WORDS.has(w.toLowerCase()));
    // Never remove every word: "The Who" stays "the-who".
    if (kept.length) words = kept;
  }
  let out = words.join(o.separator);
  if (o.maxLength > 0 && out.length > o.maxLength) {
    const cut = out.slice(0, o.maxLength + 1);
    const at = cut.lastIndexOf(o.separator);
    // Cut at the last whole word; a single long word is cut where it has to be.
    out = at > 0 ? cut.slice(0, at) : out.slice(0, o.maxLength);
  }
  return out;
}

/** One slug for each non-empty line. */
export function slugifyLines(text: string, o: SlugOptions = DEFAULT_SLUG_OPTIONS): { line: string; slug: string }[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({ line, slug: slugify(line, o) }));
}
