// Builds the <head> tags a page needs for search results and link previews
// (title, description, canonical, Open Graph, X cards), and reads them back
// out of existing HTML.

export interface MetaInput {
  title: string;
  description: string;
  /** The page's own address, used for canonical and og:url. */
  url: string;
  /** Picture shown in link previews, as a full https address. */
  image: string;
  imageAlt: string;
  siteName: string;
  type: 'website' | 'article' | 'product' | 'profile';
  /** X card style. */
  card: 'summary_large_image' | 'summary';
  /** The site's X account, with or without @. */
  xHandle: string;
  /** e.g. en_US, used for og:locale. */
  locale: string;
  themeColor: string;
  index: boolean;
  follow: boolean;
  /** Also write the charset and viewport tags. */
  basics: boolean;
}

export const EMPTY_META: MetaInput = {
  title: '',
  description: '',
  url: '',
  image: '',
  imageAlt: '',
  siteName: '',
  type: 'website',
  card: 'summary_large_image',
  xHandle: '',
  locale: '',
  themeColor: '',
  index: true,
  follow: true,
  basics: false,
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const one = (s: string) => s.replace(/\s+/g, ' ').trim();

export const handle = (h: string) => {
  const t = h.trim().replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');
  return t ? `@${t}` : '';
};

/** The HTML to paste into <head>, one tag per line. Empty fields are left out. */
export function buildMetaTags(m: MetaInput): string {
  const title = one(m.title);
  const desc = one(m.description);
  const url = m.url.trim();
  const image = m.image.trim();
  const lines: string[] = [];
  const meta = (attr: 'name' | 'property', key: string, value: string) => {
    if (value) lines.push(`<meta ${attr}="${key}" content="${esc(value)}">`);
  };
  if (m.basics) {
    lines.push('<meta charset="utf-8">');
    lines.push('<meta name="viewport" content="width=device-width, initial-scale=1">');
  }
  if (title) lines.push(`<title>${esc(title)}</title>`);
  meta('name', 'description', desc);
  if (!m.index || !m.follow) meta('name', 'robots', `${m.index ? 'index' : 'noindex'}, ${m.follow ? 'follow' : 'nofollow'}`);
  if (url) lines.push(`<link rel="canonical" href="${esc(url)}">`);
  meta('name', 'theme-color', m.themeColor.trim());
  const og: string[] = [];
  const before = lines.length;
  meta('property', 'og:type', title || desc || url || image ? m.type : '');
  meta('property', 'og:title', title);
  meta('property', 'og:description', desc);
  meta('property', 'og:url', url);
  meta('property', 'og:site_name', one(m.siteName));
  meta('property', 'og:locale', m.locale.trim());
  meta('property', 'og:image', image);
  if (image) meta('property', 'og:image:alt', one(m.imageAlt));
  og.push(...lines.splice(before));
  const x: string[] = [];
  const beforeX = lines.length;
  if (title || desc || image) meta('name', 'twitter:card', image ? m.card : 'summary');
  meta('name', 'twitter:site', handle(m.xHandle));
  // X reads og:title, og:description and og:image when its own tags are missing,
  // so they are only repeated for the alt text, which it doesn't take from og.
  if (image) meta('name', 'twitter:image:alt', one(m.imageAlt));
  x.push(...lines.splice(beforeX));
  const groups = [lines, og.length ? ['', '<!-- Open Graph: Facebook, LinkedIn, WhatsApp, Slack … -->', ...og] : [], x.length ? ['', '<!-- X (Twitter) -->', ...x] : []];
  return groups.flat().join('\n').trim();
}

export type Level = 'ok' | 'short' | 'long' | 'empty';

/** Search engines show about 50–60 characters of a title and 120–160 of a description. */
export function titleLevel(t: string): Level {
  const n = one(t).length;
  return n === 0 ? 'empty' : n < 30 ? 'short' : n > 60 ? 'long' : 'ok';
}

export function descriptionLevel(d: string): Level {
  const n = one(d).length;
  return n === 0 ? 'empty' : n < 70 ? 'short' : n > 160 ? 'long' : 'ok';
}

/** Cuts text for a preview at a word break, with an ellipsis, the way result pages do. */
export function clip(text: string, max: number): string {
  const t = one(text);
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const at = cut.lastIndexOf(' ');
  return `${(at > max * 0.5 ? cut.slice(0, at) : cut).replace(/[\s,;:.–-]+$/, '')}…`;
}

/** example.com › blog › post, as search results show an address. */
export function breadcrumbUrl(u: string): string {
  try {
    const url = new URL(u);
    const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    return [url.host.replace(/^www\./, ''), ...parts].join(' › ');
  } catch {
    return u.trim();
  }
}

export const hostOf = (u: string) => {
  try {
    return new URL(u).host.replace(/^www\./, '');
  } catch {
    return '';
  }
};

/** Only full http(s) addresses are used for previews and og:image. */
export function isFullUrl(u: string): boolean {
  try {
    return /^https?:$/.test(new URL(u.trim()).protocol);
  } catch {
    return false;
  }
}

/** Reads the fields back out of a page's HTML (its <head> or the whole page). */
export function parseMetaTags(html: string): Partial<MetaInput> {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const get = (sel: string) => doc.querySelector(sel)?.getAttribute('content')?.trim() ?? '';
  const prop = (p: string) => get(`meta[property="${p}"]`) || get(`meta[name="${p}"]`);
  const out: Partial<MetaInput> = {};
  const set = <K extends keyof MetaInput>(k: K, v: MetaInput[K] | '') => {
    if (v !== '') out[k] = v as MetaInput[K];
  };
  set('title', one(doc.querySelector('title')?.textContent ?? '') || prop('og:title') || prop('twitter:title'));
  set('description', get('meta[name="description"]') || prop('og:description') || prop('twitter:description'));
  set('url', doc.querySelector('link[rel="canonical"]')?.getAttribute('href')?.trim() || prop('og:url'));
  set('image', prop('og:image') || prop('og:image:url') || prop('twitter:image'));
  set('imageAlt', prop('og:image:alt') || prop('twitter:image:alt'));
  set('siteName', prop('og:site_name'));
  set('locale', prop('og:locale'));
  set('themeColor', get('meta[name="theme-color"]'));
  set('xHandle', prop('twitter:site'));
  const type = prop('og:type');
  if (['website', 'article', 'product', 'profile'].includes(type)) out.type = type as MetaInput['type'];
  const card = prop('twitter:card');
  if (card === 'summary' || card === 'summary_large_image') out.card = card;
  const robots = get('meta[name="robots"]').toLowerCase();
  if (robots) {
    out.index = !/noindex|none/.test(robots);
    out.follow = !/nofollow|none/.test(robots);
  }
  if (doc.querySelector('meta[charset]') || doc.querySelector('meta[name="viewport"]')) out.basics = true;
  return out;
}
