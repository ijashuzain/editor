// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { DEFAULT_SLUG_OPTIONS, slugify, slugifyLines, transliterate } from './slug';
import { NETWORKS, blueskyShortLink, countAll, findLinks, textStats, tokenize } from './social';
import { EMPTY_META, breadcrumbUrl, buildMetaTags, clip, descriptionLevel, handle, parseMetaTags, titleLevel } from './meta';
import { FAVICON_HEAD, ICON_PNGS, iconText, webManifest } from './favicon';

const o = (x: Partial<typeof DEFAULT_SLUG_OPTIONS> = {}) => ({ ...DEFAULT_SLUG_OPTIONS, ...x });
const count = (text: string, id: string) => countAll(text).find((c) => c.network.id === id)!;

describe('slugs', () => {
  it('makes clean ASCII slugs', () => {
    expect(slugify('10 Tips for Café Owners & Bakers!')).toBe('10-tips-for-cafe-owners-and-bakers');
    expect(slugify("  Don't   Stop — Believin’ ")).toBe('dont-stop-believin');
    expect(slugify('Straße, Œuvre, Łódź, Ærø')).toBe('strasse-oeuvre-lodz-aero');
    expect(transliterate('crème brûlée')).toBe('creme brulee');
  });

  it('honours the options', () => {
    expect(slugify('Hello World', o({ separator: '_' }))).toBe('hello_world');
    expect(slugify('Hello World', o({ lowercase: false }))).toBe('Hello-World');
    expect(slugify('A & B', o({ ampersand: false }))).toBe('a-b');
    expect(slugify('The Art of the Deal', o({ removeStopWords: true }))).toBe('art-deal');
    expect(slugify('The Who', o({ removeStopWords: true }))).toBe('who');
    expect(slugify('the of', o({ removeStopWords: true }))).toBe('the-of');
  });

  it('cuts at a whole word', () => {
    expect(slugify('one two three four', o({ maxLength: 10 }))).toBe('one-two');
    expect(slugify('one two three', o({ maxLength: 7 }))).toBe('one-two');
    expect(slugify('supercalifragilistic', o({ maxLength: 5 }))).toBe('super');
  });

  it('keeps other scripts only when asked', () => {
    expect(slugify('കൊച്ചി Kochi')).toBe('kochi');
    expect(slugify('കൊച്ചി Kochi', o({ keepUnicode: true }))).toBe('കൊച്ചി-kochi');
    expect(slugify('नमस्ते दुनिया', o({ keepUnicode: true }))).toBe('नमस्ते-दुनिया');
  });

  it('does one per line', () => {
    expect(slugifyLines('First Post\n\n  Second  Post \n')).toEqual([
      { line: 'First Post', slug: 'first-post' },
      { line: 'Second  Post', slug: 'second-post' },
    ]);
  });
});

describe('social post length', () => {
  it('finds links but not email addresses', () => {
    expect(findLinks('see https://example.com/a?b=1. and www.test.org, or editor.is-live.dev!').map((l) => l.text)).toEqual([
      'https://example.com/a?b=1',
      'www.test.org',
      'editor.is-live.dev',
    ]);
    expect(findLinks('mail me@site.com')).toEqual([]);
    expect(findLinks('(see https://en.wikipedia.org/wiki/Kochi_(city))').map((l) => l.text)).toEqual(['https://en.wikipedia.org/wiki/Kochi_(city)']);
  });

  it('counts X the way X does', () => {
    expect(count('hello', 'x').count).toBe(5);
    expect(count('hi https://example.com/a/very/long/path/that/goes/on', 'x').count).toBe(3 + 23);
    expect(count('👍🏽', 'x').count).toBe(2);
    expect(count('👨‍👩‍👧', 'x').count).toBe(2);
    expect(count('日本', 'x').count).toBe(4);
    expect(count('café'.normalize('NFD'), 'x').count).toBe(4);
    expect(count('a'.repeat(281), 'x')).toMatchObject({ over: true, remaining: -1, cutAt: 280 });
    expect(count('a'.repeat(280), 'x')).toMatchObject({ over: false, cutAt: -1 });
  });

  it('counts Threads emoji as bytes, Bluesky by grapheme, Mastodon links as 23', () => {
    expect(count('hi 👍', 'threads').count).toBe(3 + 4);
    expect(count('hi 👍', 'bluesky').count).toBe(4);
    expect(count('hi 👍', 'instagram').count).toBe(5);
    expect(count('https://example.com/some/really/long/path', 'mastodon').count).toBe(23);
    expect(count('hey @alice@mastodon.social', 'mastodon').count).toBe(4 + 6);
    expect(blueskyShortLink('https://www.example.com/some/really/long/path')).toBe('example.com/some/really/...');
    expect(blueskyShortLink('https://example.com/')).toBe('example.com');
  });

  it('flags characters YouTube refuses', () => {
    expect(count('a <b>', 'youtube-title').forbidden).toEqual(['<', '>']);
    expect(count('a b', 'youtube-title').forbidden).toEqual([]);
  });

  it('covers every network with a positive limit', () => {
    expect(new Set(NETWORKS.map((n) => n.id)).size).toBe(NETWORKS.length);
    for (const n of NETWORKS) expect(n.limit).toBeGreaterThan(0);
    expect(countAll('')).toHaveLength(NETWORKS.length);
  });

  it('tokens cover the whole text in order', () => {
    const text = 'Go to https://a.com now 👋🏽 ok';
    expect(tokenize(text).map((t) => t.text).join('')).toBe(text);
  });

  it('counts the extras', () => {
    expect(textStats('Hi @bob! #launch #2026day see example.com 🚀\nbye')).toEqual({
      characters: 47,
      words: 8,
      lines: 2,
      hashtags: 2,
      mentions: 1,
      links: 1,
      emoji: 1,
    });
    expect(textStats('').lines).toBe(0);
  });
});

describe('meta tags', () => {
  const full = {
    ...EMPTY_META,
    title: 'Leather Wallets | Kochi Co.',
    description: 'Hand-stitched "full grain" wallets & belts.',
    url: 'https://example.com/wallets',
    image: 'https://example.com/share.jpg',
    imageAlt: 'A wallet',
    siteName: 'Kochi Co.',
    xHandle: 'https://x.com/kochico',
  };

  it('writes escaped tags and leaves empty ones out', () => {
    const html = buildMetaTags(full);
    expect(html).toContain('<title>Leather Wallets | Kochi Co.</title>');
    expect(html).toContain('<meta name="description" content="Hand-stitched &quot;full grain&quot; wallets &amp; belts.">');
    expect(html).toContain('<link rel="canonical" href="https://example.com/wallets">');
    expect(html).toContain('<meta property="og:image" content="https://example.com/share.jpg">');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
    expect(html).toContain('<meta name="twitter:site" content="@kochico">');
    expect(html).not.toContain('robots');
    expect(html).not.toContain('og:locale');
    expect(buildMetaTags(EMPTY_META)).toBe('');
  });

  it('adds robots only when a page should stay out of search', () => {
    expect(buildMetaTags({ ...full, index: false })).toContain('<meta name="robots" content="noindex, follow">');
    expect(buildMetaTags({ ...full, image: '' })).toContain('<meta name="twitter:card" content="summary">');
  });

  it('reads tags back from HTML', () => {
    const back = parseMetaTags(`<html><head>${buildMetaTags({ ...full, follow: false, basics: true })}</head><body></body></html>`);
    const { locale: _l, themeColor: _t, ...rest } = full;
    void _l;
    void _t;
    expect(back).toMatchObject({ ...rest, xHandle: '@kochico', follow: false, index: true, basics: true });
    expect(parseMetaTags('<p>nothing</p>')).toEqual({});
  });

  it('judges lengths and clips previews', () => {
    expect(titleLevel('')).toBe('empty');
    expect(titleLevel('Short')).toBe('short');
    expect(titleLevel('x'.repeat(55))).toBe('ok');
    expect(titleLevel('x'.repeat(70))).toBe('long');
    expect(descriptionLevel('y'.repeat(150))).toBe('ok');
    expect(clip('one two three four', 12)).toBe('one two…');
    expect(clip('short', 12)).toBe('short');
    expect(breadcrumbUrl('https://www.example.com/blog/my-post')).toBe('example.com › blog › my-post');
    expect(handle(' @me ')).toBe('@me');
    expect(handle('')).toBe('');
  });
});

describe('text favicon', () => {
  it('keeps at most three characters, emoji as one', () => {
    expect(iconText('  Abcd ')).toBe('Abc');
    expect(iconText('👍🏽👍🏽👍🏽👍🏽')).toBe('👍🏽👍🏽👍🏽');
  });

  it('lists every icon the HTML points to', () => {
    const files = new Set(['favicon.ico', 'site.webmanifest', ...ICON_PNGS.map(([n]) => n)]);
    for (const href of FAVICON_HEAD.match(/href="\/([^"]+)"/g)!.map((m) => m.slice(7, -1))) expect(files.has(href), href).toBe(true);
    const manifest = JSON.parse(webManifest('A very long site name', '#123456'));
    for (const i of manifest.icons) expect(files.has(i.src.slice(1))).toBe(true);
    expect(manifest.short_name.length).toBeLessThanOrEqual(12);
    expect(JSON.parse(webManifest('', '#fff')).name).toBe('My site');
  });
});
