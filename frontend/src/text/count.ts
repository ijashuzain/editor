// Word counter: counts for any language. Words are runs of letters, marks and digits
// (so "don't", "e-mail" and Malayalam words with their vowel signs count as one);
// Chinese and Japanese characters count one word each, as word processors do.

export interface TextStats {
  words: number;
  /** Characters as people see them (an emoji or an accented letter is one). */
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  /** At READ_WPM words a minute. */
  readingSeconds: number;
  /** At SPEAK_WPM words a minute. */
  speakingSeconds: number;
}

export const READ_WPM = 238;
export const SPEAK_WPM = 150;

const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu;
const WORD = /[\p{L}\p{M}\p{N}]+(?:['’\-_.@][\p{L}\p{M}\p{N}]+)*/gu;

/** The words in the text, in order, as written. */
export function wordsOf(text: string): string[] {
  const out: string[] = [];
  for (const m of text.replace(CJK, (c) => ` ${c} `).matchAll(WORD)) out.push(m[0]);
  return out;
}

let graphemes: Intl.Segmenter | null | undefined;
function characterCount(text: string): number {
  if (graphemes === undefined) graphemes = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
  if (!graphemes) return Array.from(text).length;
  let n = 0;
  for (const _ of graphemes.segment(text)) n++;
  return n;
}

export function countText(text: string): TextStats {
  const words = wordsOf(text).length;
  const characters = characterCount(text);
  const charactersNoSpaces = characterCount(text.replace(/\s+/gu, ''));
  // A sentence is a stretch with at least one word, ending at . ! ? (or their CJK forms), a line break pair, or the end.
  const sentences = text
    .split(/(?<=[.!?。！？…]+["'”’)\]]*)\s+|\n\s*\n/u)
    .filter((s) => /[\p{L}\p{N}]/u.test(s)).length;
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim()).length;
  const lines = text.trim() ? text.replace(/\n+$/, '').split('\n').length : 0;
  return {
    words,
    characters,
    charactersNoSpaces,
    sentences,
    paragraphs,
    lines,
    readingSeconds: Math.round((words / READ_WPM) * 60),
    speakingSeconds: Math.round((words / SPEAK_WPM) * 60),
  };
}

/** "45 sec", "3 min", "1 min 20 sec", "1 hr 5 min". */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} sec`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h) return m ? `${h} hr ${m} min` : `${h} hr`;
  return s ? `${m} min ${s} sec` : `${m} min`;
}

/** Common English words left out of the keyword list when asked. */
export const STOP_WORDS = new Set(
  (
    'a about above after again against all am an and any are as at be because been before being below between both but by can could did do does doing ' +
    'down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most ' +
    'my myself no nor not now of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them ' +
    'themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with would ' +
    'you your yours yourself yourselves also may might must shall us'
  ).split(' '),
);

export interface Keyword {
  word: string;
  count: number;
  /** Share of all words, 0 to 100. */
  percent: number;
}

/** The most used words, most frequent first (ties alphabetically). */
export function keywords(text: string, { skipCommon = true, limit = 10 } = {}): Keyword[] {
  const words = wordsOf(text);
  const counts = new Map<string, number>();
  for (const w of words) {
    const k = w.toLocaleLowerCase().replace(/’/g, "'");
    if (/^\p{N}+$/u.test(k)) continue;
    if (skipCommon && STOP_WORDS.has(k)) continue;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word, count]) => ({ word, count, percent: words.length ? (count / words.length) * 100 : 0 }));
}
