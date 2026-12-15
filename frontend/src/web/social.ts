// Post length for each social network, counted the way that network counts it.
// Limits checked against the networks' own help and developer pages in December 2026:
//   X: docs.x.com "Counting characters" (280 weighted; links 23; emoji 2; NFC first)
//   Threads: Meta's Threads API docs (500 characters; emoji count as their UTF-8 bytes)
//   Bluesky: the app.bsky.feed.post lexicon (300 graphemes)
//   Mastodon: docs.joinmastodon.org "Posting" (500 by default; links count as 23)
//   YouTube: YouTube Help "Edit video settings" (title 100, description 5,000)
//   Pinterest: Pinterest Help "Review Pin specs" (title 100, description 800)
//   LinkedIn, Instagram, Facebook and TikTok: their help pages couldn't be read from
//   here; the figures are the ones in common use (3,000, 2,200, 63,206 and 4,000).

export type NetworkId =
  | 'x'
  | 'threads'
  | 'bluesky'
  | 'mastodon'
  | 'linkedin'
  | 'instagram'
  | 'facebook'
  | 'tiktok'
  | 'youtube-title'
  | 'youtube-description'
  | 'pinterest-title'
  | 'pinterest-description';

type Counting = 'x' | 'threads' | 'bluesky' | 'mastodon' | 'utf16';

export interface Network {
  id: NetworkId;
  name: string;
  limit: number;
  counting: Counting;
  /** A short line on how it counts, shown under its name. */
  note?: string;
  /** Characters the network refuses. */
  forbidden?: RegExp;
}

export const NETWORKS: Network[] = [
  { id: 'x', name: 'X (Twitter)', limit: 280, counting: 'x', note: 'Links count as 23, emoji and CJK as 2. Premium allows 25,000.' },
  { id: 'threads', name: 'Threads', limit: 500, counting: 'threads', note: 'Emoji count as their size in bytes, often 4.' },
  { id: 'bluesky', name: 'Bluesky', limit: 300, counting: 'bluesky', note: 'Each emoji counts as 1. Links are shortened.' },
  { id: 'mastodon', name: 'Mastodon', limit: 500, counting: 'mastodon', note: 'The default; some servers allow more. Links count as 23.' },
  { id: 'linkedin', name: 'LinkedIn post', limit: 3000, counting: 'utf16' },
  { id: 'instagram', name: 'Instagram caption', limit: 2200, counting: 'utf16' },
  { id: 'facebook', name: 'Facebook post', limit: 63206, counting: 'utf16' },
  { id: 'tiktok', name: 'TikTok caption', limit: 4000, counting: 'utf16' },
  { id: 'youtube-title', name: 'YouTube title', limit: 100, counting: 'utf16', forbidden: /[<>]/ },
  { id: 'youtube-description', name: 'YouTube description', limit: 5000, counting: 'utf16', forbidden: /[<>]/ },
  { id: 'pinterest-title', name: 'Pinterest title', limit: 100, counting: 'utf16' },
  { id: 'pinterest-description', name: 'Pinterest description', limit: 800, counting: 'utf16' },
];

export interface Token {
  text: string;
  /** Position in the normalized (NFC) text. */
  start: number;
  kind: 'url' | 'mention' | 'char';
}

// Links: with a scheme, starting www., or a bare domain with a common ending.
const URL_RE =
  /(?:https?:\/\/|www\.)[^\s<>"]+|\b[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.(?:com|org|net|io|dev|co|in|app|ai|me|ly|gg|xyz|info|edu|gov|uk|us|tv|so|to|page|site|link)\b(?:\/[^\s<>"]*)?/gi;
// A remote Mastodon mention, @user@server.example.
const MENTION_RE = /@[A-Za-z0-9_]+@[A-Za-z0-9.-]+[A-Za-z0-9]/g;

const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

/** The user-visible characters of a piece of text (an emoji with skin tone is one). */
export function graphemes(text: string): string[] {
  if (segmenter) return Array.from(segmenter.segment(text), (s) => s.segment);
  return Array.from(text);
}

export const isEmoji = (g: string) => /\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u.test(g);

/** Trailing punctuation belongs to the sentence, not the link. */
function trimUrl(u: string): string {
  let out = u.replace(/[.,!?;:'"’”]+$/, '');
  // A closing bracket is part of the link only when the link opened one.
  while (out.endsWith(')') && (out.match(/\(/g)?.length ?? 0) < (out.match(/\)/g)?.length ?? 0)) out = out.slice(0, -1).replace(/[.,!?;:'"’”]+$/, '');
  return out;
}

export function findLinks(text: string): { start: number; text: string }[] {
  const out: { start: number; text: string }[] = [];
  for (const m of text.matchAll(URL_RE)) {
    const before = text[m.index! - 1];
    // Not the domain part of an email address or of a remote mention.
    if (before === '@' || before === '.' || (before && /[\w-]/.test(before))) continue;
    const t = trimUrl(m[0]);
    if (t.length > 4) out.push({ start: m.index!, text: t });
  }
  return out;
}

/** Splits text into links, remote mentions and single characters. */
export function tokenize(raw: string, withMentions = false): Token[] {
  const text = raw.normalize('NFC');
  const spans: { start: number; text: string; kind: 'url' | 'mention' }[] = findLinks(text).map((l) => ({ ...l, kind: 'url' }));
  if (withMentions) {
    for (const m of text.matchAll(MENTION_RE)) {
      if (!spans.some((s) => m.index! >= s.start && m.index! < s.start + s.text.length)) spans.push({ start: m.index!, text: m[0], kind: 'mention' });
    }
  }
  spans.sort((a, b) => a.start - b.start);
  const tokens: Token[] = [];
  let at = 0;
  const plain = (end: number) => {
    for (const g of graphemes(text.slice(at, end))) {
      tokens.push({ text: g, start: at, kind: 'char' });
      at += g.length;
    }
  };
  for (const s of spans) {
    if (s.start < at) continue;
    plain(s.start);
    tokens.push({ text: s.text, start: s.start, kind: s.kind });
    at = s.start + s.text.length;
  }
  plain(text.length);
  return tokens;
}

/** X's weights (twitter-text v3): most Latin, Cyrillic, Greek and Indic text and some punctuation count 1, the rest 2. */
function xWeight(ch: string): number {
  let n = 0;
  for (const c of ch) {
    const cp = c.codePointAt(0)!;
    const light = cp <= 4351 || (cp >= 8192 && cp <= 8205) || (cp >= 8208 && cp <= 8223) || (cp >= 8242 && cp <= 8247);
    n += light ? 1 : 2;
  }
  return n;
}

/** How Bluesky shows a link in a post: the host and at most 16 characters of the rest. */
export function blueskyShortLink(u: string): string {
  let rest = u.replace(/^https?:\/\//i, '').replace(/^www\./i, '');
  const slash = rest.search(/[/?#]/);
  const host = slash < 0 ? rest : rest.slice(0, slash);
  rest = slash < 0 ? '' : rest.slice(slash);
  if (rest === '/') rest = '';
  return host + (rest.length > 15 ? `${rest.slice(0, 13)}...` : rest);
}

const utf8Length = (s: string) => new TextEncoder().encode(s).length;

export function tokenWeight(t: Token, counting: Counting): number {
  switch (counting) {
    case 'x':
      if (t.kind === 'url') return 23;
      return isEmoji(t.text) ? 2 : xWeight(t.text);
    case 'threads':
      if (t.kind === 'char' && isEmoji(t.text)) return utf8Length(t.text);
      return Array.from(t.text).length;
    case 'bluesky':
      return t.kind === 'url' ? graphemes(blueskyShortLink(t.text)).length : t.kind === 'char' ? 1 : graphemes(t.text).length;
    case 'mastodon':
      if (t.kind === 'url') return 23;
      // Only the @user part of @user@server counts.
      if (t.kind === 'mention') return t.text.indexOf('@', 1);
      return 1;
    default:
      return t.text.length;
  }
}

export interface NetworkCount {
  network: Network;
  count: number;
  remaining: number;
  over: boolean;
  /** Where the text first goes past the limit, in the NFC text; -1 when it fits. */
  cutAt: number;
  /** Characters the network refuses, if any were found. */
  forbidden: string[];
}

export function countFor(network: Network, tokens: Token[], text: string): NetworkCount {
  let count = 0;
  let cutAt = -1;
  for (const t of tokens) {
    count += tokenWeight(t, network.counting);
    if (cutAt < 0 && count > network.limit) cutAt = t.start;
  }
  const forbidden = network.forbidden ? [...new Set(text.match(new RegExp(network.forbidden.source, 'g')) ?? [])] : [];
  return { network, count, remaining: network.limit - count, over: count > network.limit, cutAt, forbidden };
}

export function countAll(text: string, networks = NETWORKS): NetworkCount[] {
  const nfc = text.normalize('NFC');
  const plain = tokenize(nfc);
  const withMentions = tokenize(nfc, true);
  return networks.map((n) => countFor(n, n.counting === 'mastodon' ? withMentions : plain, nfc));
}

export interface TextStats {
  characters: number;
  words: number;
  lines: number;
  hashtags: number;
  mentions: number;
  links: number;
  emoji: number;
}

export function textStats(text: string): TextStats {
  const nfc = text.normalize('NFC');
  const g = graphemes(nfc);
  return {
    characters: g.length,
    words: (nfc.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’_-]*/gu) ?? []).length,
    lines: nfc ? nfc.split(/\r?\n/).length : 0,
    hashtags: (nfc.match(/(^|[^\p{L}\p{N}_&])#[\p{L}\p{N}_]*\p{L}[\p{L}\p{N}_]*/gu) ?? []).length,
    mentions: (nfc.match(/(^|[^\w@.])@[A-Za-z0-9_]{1,30}/g) ?? []).length,
    links: findLinks(nfc).length,
    emoji: g.filter(isEmoji).length,
  };
}
