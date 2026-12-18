import { describe, expect, it } from 'vitest';
import { CONTENT_PASS_DONE, contentGaps } from './content';
import type { PageContent } from './content';
import { PDF_HOME, pageList, toolPages } from './pages';
import { head, headExtraHtml, pdfHomeHead } from './render';
import { routes } from './ssr';
import { TOOLS } from '../platform/tools';

const exists = (slug: string) => !!toolPages[slug] || slug === PDF_HOME.slug;

/** Every page of a tool group: the tools listed under its category, plus pages filed in its group. */
function groupPages(group: string): [string, PageContent][] {
  const slugs = new Set<string>([
    ...TOOLS.filter((t) => t.category === group && t.href).map((t) => t.href!.slice(1)),
    ...pageList.filter((p) => (p.group ?? 'pdf') === group).map((p) => p.slug),
  ]);
  return [...slugs].map((s) => [s, s === PDF_HOME.slug ? PDF_HOME : toolPages[s]]);
}

describe('content pass', () => {
  it('checks content against the rules', () => {
    const ok: PageContent = {
      h1: 'Do a thing',
      intro: 'Intro.',
      steps: ['One.', 'Two.', 'Three.'],
      benefits: [],
      faq: Array.from({ length: 5 }, (_, i) => ({ q: `Question ${i}?`, a: 'A proper answer.' })),
      related: ['merge-pdf', 'split-pdf', 'compress-pdf'],
    };
    expect(contentGaps(ok, exists)).toEqual([]);
    expect(contentGaps({ ...ok, steps: ['One.'] }, exists)).toContain('1 steps, want 3 to 5');
    expect(contentGaps({ ...ok, faq: [...ok.faq, ok.faq[0]] }, exists)).toContain('repeated FAQ question');
    expect(contentGaps({ ...ok, related: [...ok.related, 'no-such-page'] }, exists)).toContain('related page missing: no-such-page');
  });

  for (const group of CONTENT_PASS_DONE) {
    it(`is complete on every ${group} page`, () => {
      const pages = groupPages(group);
      expect(pages.length).toBeGreaterThan(5);
      for (const [slug, c] of pages) {
        expect(c, slug).toBeTruthy();
        expect(contentGaps(c, exists), slug).toEqual([]);
      }
    });
  }
});

describe('PDF pages', () => {
  const pages = groupPages('pdf');

  it('include the PDF editor, every PDF tool and image to PDF', () => {
    const slugs = pages.map(([s]) => s);
    for (const s of ['pdf', 'edit-pdf', 'sign-pdf', 'merge-pdf', 'compress-pdf', 'split-pdf', 'watermark-pdf', 'image-to-pdf']) expect(slugs).toContain(s);
  });

  it('answer the questions people ask before using a PDF tool', () => {
    const asks = (c: PageContent, re: RegExp) => c.faq.some((f) => re.test(f.q));
    for (const [slug, c] of pages) {
      expect(asks(c, /upload/i), `${slug}: uploads`).toBe(true);
      expect(asks(c, /free|watermark/i), `${slug}: free`).toBe(true);
      expect(asks(c, /phone|mobile|tablet/i), `${slug}: phone`).toBe(true);
      // Image to PDF starts from pictures, so a locked PDF never comes up there.
      if (slug !== 'image-to-pdf') expect(asks(c, /password/i), `${slug}: password`).toBe(true);
    }
  });

  it('tell the truth about what is not kept or not supported', () => {
    expect(toolPages['merge-pdf'].faq.find((f) => /bookmark/i.test(f.q))?.a).toMatch(/not copied/);
    expect(toolPages['compress-pdf'].faq.find((f) => /quality/i.test(f.q))?.a).toMatch(/150 or 96 dpi/);
    expect(toolPages['compress-pdf'].faq.find((f) => /size limit/i.test(f.q))?.a).toMatch(/30 MB and 100 pages/);
  });

  it('carry FAQ and how-to structured data, the editor home included', () => {
    for (const h of [pdfHomeHead(), head(toolPages['merge-pdf'])]) {
      const tags = headExtraHtml(h);
      for (const type of ['FAQPage', 'HowTo', 'BreadcrumbList']) expect(tags).toContain(`"@type":"${type}"`);
    }
    const home = routes().find((r) => r.slug === PDF_HOME.slug)!;
    expect(home.body).toContain('Frequently asked questions');
    expect(home.body).toContain('How to edit a PDF');
    expect(home.body.match(/<h1[ >]/g)?.length).toBe(1);
  });
});

describe('image pages', () => {
  const pages = groupPages('image');

  it('include every image tool and the converter pages', () => {
    const slugs = pages.map(([s]) => s);
    expect(pages.length).toBeGreaterThanOrEqual(22);
    for (const s of ['resize-image', 'compress-image', 'remove-background', 'remove-exif', 'heic-to-jpg', 'svg-to-png', 'image-to-pdf', 'split-image']) expect(slugs).toContain(s);
  });

  it('answer the questions people ask before using an image tool', () => {
    const asks = (c: PageContent, re: RegExp) => c.faq.some((f) => re.test(f.q));
    for (const [slug, c] of pages) {
      expect(asks(c, /upload/i), `${slug}: uploads`).toBe(true);
      expect(asks(c, /free|watermark/i), `${slug}: free`).toBe(true);
      expect(asks(c, /phone|mobile|tablet/i), `${slug}: phone`).toBe(true);
    }
  });

  it('tell the truth about quality, metadata and limits', () => {
    const answer = (slug: string, re: RegExp) => toolPages[slug].faq.find((f) => re.test(f.q))?.a ?? '';
    // Compress keeps a file as it was when the new copy would be bigger, metadata and all.
    expect(answer('compress-image', /location/i)).toMatch(/kept exactly as it was/);
    expect(answer('compress-image', /quality/i)).toMatch(/lossy/);
    expect(answer('resize-image', /quality/i)).toMatch(/PNG stays lossless/);
    expect(answer('convert-image', /convert from/i)).toMatch(/first frame/);
    expect(answer('image-to-pdf', /quality/i)).toMatch(/exactly as they are/);
    expect(answer('remove-exif', /lower the quality/i)).toMatch(/only the hidden data is cut out/);
  });
});
