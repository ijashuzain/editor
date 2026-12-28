// Text to speech: reads text aloud with the browser's own voices (Web Speech API).
// Long text is read in short pieces, because some browsers stop a single long
// utterance after about 15 seconds.

export const MAX_CHARS = 20_000;
export const PIECE = 220;

/** Split text into pieces of at most `max` characters, at sentence ends where
 *  possible, then at commas, then at spaces. Keeps each piece's start offset so
 *  the page can show what is being read. */
export function splitText(text: string, max = PIECE): { text: string; start: number }[] {
  const out: { text: string; start: number }[] = [];
  const re = /[^.!?。！？\n]+(?:[.!?。！？]+["'”’)\]]*|\n+|$)/g;
  let m: RegExpExecArray | null;
  const push = (s: string, start: number) => {
    const lead = s.length - s.trimStart().length;
    const t = s.trim();
    if (t) out.push({ text: t, start: start + lead });
  };
  while ((m = re.exec(text))) {
    if (m[0] === '') {
      re.lastIndex++;
      continue;
    }
    let s = m[0];
    let at = m.index;
    while (s.trim().length > max) {
      const window = s.slice(0, max + 1);
      let cut = Math.max(window.lastIndexOf(', '), window.lastIndexOf('; '), window.lastIndexOf(': '));
      if (cut < max / 3) cut = window.lastIndexOf(' ');
      if (cut <= 0) cut = max;
      else cut += 1;
      push(s.slice(0, cut), at);
      at += cut;
      s = s.slice(cut);
    }
    push(s, at);
  }
  return out;
}

export interface VoiceLike {
  name: string;
  lang: string;
  default?: boolean;
  localService?: boolean;
  voiceURI?: string;
}

/** Language name for a BCP 47 tag, e.g. en-GB → English (United Kingdom). */
export function languageName(tag: string, locale = 'en'): string {
  try {
    const dn = new Intl.DisplayNames([locale], { type: 'language' });
    return dn.of(tag.replace('_', '-')) ?? tag;
  } catch {
    return tag;
  }
}

/** Voices grouped by language, the visitor's own language first, then A to Z. */
export function groupVoices<V extends VoiceLike>(voices: V[], preferred = 'en'): { lang: string; name: string; voices: V[] }[] {
  const groups = new Map<string, V[]>();
  for (const v of voices) {
    const lang = v.lang.replace('_', '-') || 'und';
    if (!groups.has(lang)) groups.set(lang, []);
    groups.get(lang)!.push(v);
  }
  const base = preferred.split('-')[0].toLowerCase();
  return [...groups.entries()]
    .map(([lang, list]) => ({ lang, name: languageName(lang), voices: list.sort((a, b) => a.name.localeCompare(b.name)) }))
    .sort((a, b) => {
      const pa = a.lang.toLowerCase() === preferred.toLowerCase() ? 0 : a.lang.toLowerCase().startsWith(base) ? 1 : 2;
      const pb = b.lang.toLowerCase() === preferred.toLowerCase() ? 0 : b.lang.toLowerCase().startsWith(base) ? 1 : 2;
      return pa - pb || a.name.localeCompare(b.name);
    });
}

/** The voice to start with, in the visitor's language (exact, then the same base
 *  language), then any. Voices on the device come before online ones, so text is
 *  not sent anywhere unless the visitor picks an online voice; the browser's
 *  default comes first among equals. */
export function pickVoice<V extends VoiceLike>(voices: V[], preferred = 'en'): V | undefined {
  const base = preferred.split('-')[0].toLowerCase();
  const tag = (v: V) => v.lang.toLowerCase().replace('_', '-');
  const rank = (v: V) => (tag(v) === preferred.toLowerCase() ? 0 : tag(v).startsWith(base) ? 2 : 4) + (v.localService === false ? 1 : 0);
  return [...voices].sort((a, b) => rank(a) - rank(b) || Number(!!b.default) - Number(!!a.default))[0];
}

/** Rough reading time: about 150 words a minute at normal speed. */
export function readingSeconds(text: string, rate = 1): number {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return Math.round((words / 150) * 60 / rate);
}
