import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HOME, pageList, toolPages } from './pages';
import { NO_HEIC_DECODER } from './imagePages';
import { contentHtml, head, headExtraHtml } from './render';
import { renderBody, routes } from './ssr';

describe('landing pages', () => {
  it('keep titles and descriptions within search result limits', () => {
    for (const p of [...pageList, { slug: 'home', ...HOME }]) {
      expect(p.title.length, p.slug).toBeLessThanOrEqual(65);
      expect(p.description.length, p.slug).toBeLessThanOrEqual(160);
    }
  });

  it('link only to pages that exist, and every page is reachable', () => {
    const linked = new Set<string>();
    for (const p of pageList) {
      expect(p.slug).toMatch(/^[a-z0-9-]+$/);
      for (const r of p.related) {
        expect(toolPages[r], `${p.slug} -> ${r}`).toBeTruthy();
        linked.add(r);
      }
    }
    for (const p of pageList) expect(linked.has(p.slug), p.slug).toBe(true);
  });

  it('render escaped HTML with structured data', () => {
    const page = toolPages['sign-pdf'];
    const tags = headExtraHtml(head(page));
    expect(tags).toContain('<link rel="canonical" href="https://editor.is-live.dev/sign-pdf">');
    for (const type of ['WebApplication', 'FAQPage', 'HowTo', 'BreadcrumbList']) expect(tags).toContain(`"@type":"${type}"`);
    expect(tags).toContain('<meta property="og:image" content="https://editor.is-live.dev/og/');
    expect(tags).toContain('<meta name="twitter:card" content="summary_large_image">');
    expect(contentHtml(page)).toContain('<details><summary>');
    expect(renderBody(page.slug)).toContain(`<h1>${page.h1}</h1>`);
    expect(contentHtml({ ...page, steps: ['<script>x</script>'] })).not.toContain('<script>x');
  });
});

describe('every page', () => {
  const all = routes();

  it('has a unique title, description and address', () => {
    for (const key of ['title', 'description', 'canonical'] as const) {
      const indexed = all.filter((r) => r.indexed).map((r) => r.head[key]);
      expect(new Set(indexed).size, key).toBe(indexed.length);
    }
  });

  it('is prerendered with one h1, its content and the site header', () => {
    for (const r of all) {
      expect(r.body.match(/<h1[ >]/g)?.length, r.slug).toBe(1);
      expect(r.body, r.slug).toContain('class="home-top"');
      expect(r.body, r.slug).toContain('seo-footer');
    }
    // Tool pages carry their how-to and FAQ in the HTML.
    for (const p of pageList) expect(all.find((r) => r.slug === p.slug)!.body, p.slug).toContain('Frequently asked questions');
  });

  it('keeps the not-found page out of search', () => {
    const nf = all.find((r) => r.slug === '404')!;
    expect(nf.indexed).toBe(false);
    expect(headExtraHtml(nf.head)).toContain('<meta name="robots" content="noindex">');
    expect(headExtraHtml(nf.head)).not.toContain('rel="canonical"');
    expect(nf.body).toContain('Page not found');
  });

  it('has valid structured data', () => {
    for (const r of all) for (const j of r.head.jsonLd) expect(JSON.parse(JSON.stringify(j))['@context'], r.slug).toBe('https://schema.org');
    const home = all.find((r) => r.slug === '')!;
    expect(home.head.jsonLd.map((j) => (j as { '@type': string })['@type'])).toEqual(['WebSite', 'Organization']);
  });
});

describe('image pages', () => {
  it('each open an image tool', () => {
    const image = pageList.filter((p) => p.kind === 'image');
    expect(image.length).toBeGreaterThan(15);
    for (const p of image) {
      expect(p.image, p.slug).toBeTruthy();
      expect(p.group).toBe('image');
    }
  });

  it('are the pages nginx allows the HEIC decoder on', () => {
    const conf = readFileSync(join(__dirname, '../../../deploy/nginx/editor-csp-map.conf'), 'utf8');
    const listed = conf.match(/\$editor_script_eval[\s\S]*?\^\/\(([^)]+)\)/)![1].split('|').sort();
    const image = pageList.filter((p) => p.kind === 'image' && !NO_HEIC_DECODER.includes(p.slug)).map((p) => p.slug).sort();
    expect(listed).toEqual(image);
    // The pages left out really are image pages, and only these two.
    expect(NO_HEIC_DECODER.map((s) => pageList.find((p) => p.slug === s)?.kind)).toEqual(['image', 'image']);
  });
});

describe('video and audio pages', () => {
  it('each open a media tool', () => {
    const media = pageList.filter((p) => p.kind === 'media');
    expect(media.map((p) => p.slug).sort()).toEqual(['compress-video', 'cut-audio', 'trim-video', 'video-to-gif']);
    for (const p of media) {
      expect(p.media, p.slug).toBeTruthy();
      expect(p.group).toBe('media');
    }
  });

  it('are the pages nginx lets play blob: media on', () => {
    const conf = readFileSync(join(__dirname, '../../../deploy/nginx/editor-csp-map.conf'), 'utf8');
    const listed = conf.match(/\$editor_media_src[\s\S]*?\^\/\(([^)]+)\)/)![1].split('|').sort();
    const media = [...pageList.filter((p) => p.kind === 'media').map((p) => p.slug), 'screen-recorder'].sort();
    expect(listed).toEqual(media);
  });
});

describe('screen recorder page', () => {
  it('is the only page nginx lets use the microphone', () => {
    const conf = readFileSync(join(__dirname, '../../../deploy/nginx/editor-csp-map.conf'), 'utf8');
    const listed = conf.match(/\$editor_microphone[\s\S]*?\^\/\(([^)]+)\)/)![1].split('|');
    expect(listed).toEqual(['screen-recorder']);
    expect(toolPages['screen-recorder']?.everyday).toBe('recorder');
    const app = readFileSync(join(__dirname, '../../../deploy/nginx/editor-app.conf'), 'utf8');
    expect(app).toContain('microphone=$editor_microphone');
  });
});
