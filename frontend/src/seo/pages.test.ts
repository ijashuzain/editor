import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HOME, pageList, toolPages } from './pages';
import { contentHtml, headExtraHtml, prerenderBody } from './render';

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
    const head = headExtraHtml(page);
    expect(head).toContain('<link rel="canonical" href="https://editor.is-live.dev/sign-pdf">');
    for (const type of ['WebApplication', 'FAQPage', 'HowTo']) expect(head).toContain(`"@type":"${type}"`);
    expect(contentHtml(page)).toContain('<details><summary>');
    expect(prerenderBody(page)).toContain(`<h1>${page.h1}</h1>`);
    expect(contentHtml({ ...page, steps: ['<script>x</script>'] })).not.toContain('<script>x');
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
    const listed = conf.match(/\^\/\(([^)]+)\)/)![1].split('|').sort();
    const image = pageList.filter((p) => p.kind === 'image').map((p) => p.slug).sort();
    expect(listed).toEqual(image);
  });
});
