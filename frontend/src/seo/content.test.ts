import { describe, expect, it } from 'vitest';
import { CONTENT_PASS_DONE, contentGaps } from './content';
import type { PageContent } from './content';
import { PDF_HOME, pageList, toolPages } from './pages';
import { head, headExtraHtml, pdfHomeHead } from './render';
import { routes } from './ssr';
import { TOOLS } from '../platform/tools';
import { emi } from '../calc/emi';
import { fd, lumpSum, ppf, PPF_MAX, PPF_MIN, rd, sip } from '../calc/invest';
import { inr } from '../calc/num';
import { PPF_RATE } from '../ui/calc/Ppf';
import { RD_RATE } from '../ui/calc/Rd';
import { countText, READ_WPM, SPEAK_WPM, wordsOf } from '../text/count';
import { convertCase } from '../text/case';
import { LOREM_MAX } from '../text/lorem';
import { buildPattern, findMatches, replaceAll } from '../text/replace';
import { firstNumber, removeDuplicateLines, removeLineBreaks, sortLines } from '../text/lines';
import { renderMarkdown } from '../office/markdown';
import { GIF_MAX_SECONDS, GIF_MAX_WIDTH } from '../media/gif';
import { MAX_PCM_BYTES } from '../media/audio';
import { formatJson, parseJson } from '../dev/json';
import { decodeUrl } from '../dev/url';
import { decodeJwt } from '../dev/jwt';
import { inspectUuid, uuidV4, uuidV7 } from '../dev/uuid';
import { uniqueHeaders } from '../dev/csv';
import { DIALECTS } from '../dev/sql';
import { MAX_FILE as BASE64_MAX } from '../ui/dev/Base64';
import { MAX_FILE as CSV_MAX } from '../ui/dev/Csv';
import { MAX_FILE as HASH_MAX } from '../ui/dev/Hash';
import { MAX_FILE as JSON_MAX } from '../ui/dev/Json';
import { MAX_CODE_FILE } from '../ui/dev/Code';
import { minifyCss, minifyJs } from '../dev/code';
import { PRESETS as RADIUS_PRESETS } from '../design/radius';
import { BOX } from '../ui/design/Radius';
import { TIMEOUT as REGEX_TIMEOUT } from '../ui/dev/Regex';
import { CURRENCIES } from '../office/invoice';
import { MAX_CELLS } from '../office/xlsx';
import { MAX_MS } from '../everyday/countdown';
import { DEFAULTS as POMODORO } from '../everyday/pomodoro';
import { MAX_ENTRIES } from '../everyday/wheel';
import { FORMATS as BARCODE_FORMATS, gs1CheckDigit } from '../everyday/barcode';
import { DURATIONS as TYPING_DURATIONS, score as typingScore } from '../everyday/typing';
import { MAX_CHARS as TTS_MAX } from '../everyday/speech';
import { MAX_SVG_BYTES } from '../image/svg';
import { CHARSETS, MAX_COLS, MIN_COLS } from '../image/ascii';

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
      // Video and audio has four tools, office, text and design five; each group's own test below checks its full list.
      const min: Record<string, number> = { media: 4, office: 5, text: 5, design: 5 };
      expect(pages.length).toBeGreaterThanOrEqual(min[group] ?? 6);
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

  it('match the SVG optimizer and ASCII art limits and options', () => {
    const answer = (slug: string, re: RegExp) => toolPages[slug].faq.find((f) => re.test(f.q))?.a ?? '';
    expect(answer('svg-optimizer', /size limit/i)).toContain(`${MAX_SVG_BYTES / 1024 / 1024} MB`);
    expect(answer('svg-optimizer', /uploaded/i)).toMatch(/never leave your device/);
    expect(toolPages['image-to-ascii'].benefits[0]).toBe(`From ${MIN_COLS} to ${MAX_COLS} characters wide`);
    expect(Object.keys(CHARSETS)).toHaveLength(3);
    expect(toolPages['image-to-ascii'].benefits[1]).toMatch(/simple, detailed and block/i);
  });
});

describe('calculator pages', () => {
  const pages = groupPages('calc');
  const answer = (slug: string, re: RegExp) => toolPages[slug].faq.find((f) => re.test(f.q))?.a ?? '';
  const rupees = (n: number) => `₹${inr(n, 0)}`;

  it('include all eleven calculators', () => {
    const slugs = pages.map(([s]) => s);
    expect(pages.length).toBe(11);
    for (const s of ['gst-calculator', 'emi-calculator', 'percentage-calculator', 'age-calculator', 'date-difference-calculator', 'discount-calculator', 'sip-calculator', 'fd-calculator', 'rd-calculator', 'ppf-calculator', 'compound-interest-calculator'])
      expect(slugs).toContain(s);
  });

  it('say whether what you type is kept, or that the page is free', () => {
    for (const [slug, c] of pages) expect(c.faq.some((f) => /saved|sent|free/i.test(f.q)), slug).toBe(true);
  });

  it('cover the questions people compare before choosing', () => {
    expect(answer('gst-calculator', /CGST/)).toMatch(/IGST/);
    expect(answer('gst-calculator', /remove GST/i)).toMatch(/1\.18/);
    expect(answer('emi-calculator', /rate and tenure/i)).toMatch(/total interest/);
    expect(answer('sip-calculator', /lump sum better/i)).toBeTruthy();
    expect(answer('sip-calculator', /guaranteed/i)).toMatch(/estimate/);
    expect(answer('fd-calculator', /FD or an RD/)).toBeTruthy();
    expect(answer('rd-calculator', /RD or an FD/)).toBeTruthy();
    expect(answer('ppf-calculator', /locked in/i)).toMatch(/15 full financial years/);
    expect(answer('compound-interest-calculator', /simple interest/i)).toBeTruthy();
    expect(answer('compound-interest-calculator', /exact/i)).toMatch(/estimate/);
  });

  it('quote the figures the calculators give', () => {
    expect(answer('emi-calculator', /How is EMI calculated/)).toContain(`₹${inr(emi(1e6, 10, 240))}`);
    expect(answer('emi-calculator', /rate and tenure/i)).toContain(`₹${inr(emi(1e6, 10, 120))}`);
    expect(answer('sip-calculator', /How is SIP/)).toContain(rupees(sip(10000, 12, 10).value));
    expect(answer('sip-calculator', /lump sum better/i)).toContain(rupees(lumpSum(1200000, 12, 10).value));
    expect(answer('sip-calculator', /How is lump sum/)).toContain(rupees(lumpSum(100000, 12, 10).value));
    expect(answer('fd-calculator', /How is FD/)).toContain(rupees(fd(100000, 7, 60).value));
    expect(answer('fd-calculator', /FD or an RD/)).toContain(rupees(fd(60000, 7, 12).gain));
    expect(answer('rd-calculator', /RD or an FD/)).toContain(rupees(rd(5000, 7, 12).gain));
    expect(answer('rd-calculator', /How is RD/)).toContain(rupees(rd(5000, 7, 12).value));
    expect(answer('ppf-calculator', /How is PPF/)).toContain(rupees(ppf(150000, 7.1, 15).value));
  });

  it('match the starting rates and limits on the calculators', () => {
    expect(answer('ppf-calculator', /rate now/i)).toContain(`${PPF_RATE}%`);
    expect(answer('rd-calculator', /post office RD rate/i)).toContain(`${RD_RATE}%`);
    expect(answer('ppf-calculator', /deposit in PPF/i)).toContain(rupees(PPF_MIN));
    expect(answer('ppf-calculator', /deposit in PPF/i)).toContain(rupees(PPF_MAX));
  });
});

describe('video and audio pages', () => {
  const pages = groupPages('media');
  const answer = (slug: string, re: RegExp) => toolPages[slug].faq.find((f) => re.test(f.q))?.a ?? '';

  it('include all four video and audio tools', () => {
    expect(pages.map(([s]) => s).sort()).toEqual(['compress-video', 'cut-audio', 'trim-video', 'video-to-gif']);
  });

  it('answer the questions people ask before using a video or audio tool', () => {
    const asks = (c: PageContent, re: RegExp) => c.faq.some((f) => re.test(f.q));
    for (const [slug, c] of pages) {
      expect(asks(c, /uploaded/i), `${slug}: uploads`).toBe(true);
      expect(asks(c, /free|watermark/i), `${slug}: free`).toBe(true);
      expect(asks(c, /phone/i), `${slug}: phone`).toBe(true);
      expect(asks(c, /large|long/i), `${slug}: size`).toBe(true);
      expect(asks(c, /quality|colours/i), `${slug}: quality`).toBe(true);
      expect(asks(c, /formats|files can I|videos can I/i), `${slug}: formats`).toBe(true);
    }
  });

  it('match the limits and settings in the code', () => {
    expect(answer('video-to-gif', /How long/)).toContain(`${GIF_MAX_SECONDS} seconds`);
    expect(toolPages['video-to-gif'].steps.join(' ')).toContain(`${GIF_MAX_SECONDS} seconds`);
    expect(answer('video-to-gif', /what size/)).toContain(`${GIF_MAX_WIDTH} pixels`);
    // The tool starts at 480 px and 12 fps.
    expect(answer('video-to-gif', /smaller/)).toMatch(/480 pixels at 12 frames/);
    // Decoded sound is 4 bytes a sample; at 44.1 to 48 kHz stereo the cap is just under an hour.
    for (const rate of [44100, 48000]) {
      const minutes = MAX_PCM_BYTES / (rate * 2 * 4) / 60;
      expect(minutes).toBeGreaterThan(45);
      expect(minutes).toBeLessThan(60);
    }
    expect(answer('cut-audio', /How long/)).toMatch(/under an hour/);
    expect(answer('cut-audio', /quality/)).toMatch(/192 kbps/);
  });

  it('tell the truth about quality after trimming and compressing', () => {
    expect(answer('trim-video', /quality/)).toMatch(/Fast mode.*no loss/);
    expect(answer('trim-video', /Exact and Fast/)).toMatch(/key frame/);
    expect(answer('compress-video', /quality/)).toMatch(/^Yes/);
    expect(answer('compress-video', /formats/)).toMatch(/WebM instead/);
  });
});

describe('developer pages', () => {
  const pages = groupPages('dev');
  const answer = (slug: string, re: RegExp) => toolPages[slug].faq.find((f) => re.test(f.q))?.a ?? '';
  const mb = (bytes: number) => `${bytes / 1024 / 1024} MB`;

  it('include all eighteen developer tools', () => {
    const slugs = pages.map(([s]) => s);
    expect(pages.length).toBe(18);
    for (const s of ['json-formatter', 'base64', 'url-encode', 'uuid-generator', 'regex-tester', 'color-converter', 'jwt-decoder', 'hash-generator', 'timestamp-converter', 'cron-expression-builder', 'csv-to-json', 'sql-formatter', 'yaml-to-json', 'number-base-converter', 'text-to-binary', 'code-beautifier', 'css-minifier', 'javascript-minifier'])
      expect(slugs).toContain(s);
  });

  it('say whether what you paste is sent anywhere, and that the tool is free', () => {
    for (const [slug, c] of pages) {
      expect(c.faq.some((f) => /sent|paste/i.test(f.q)), `${slug}: privacy`).toBe(true);
      expect(c.faq.some((f) => /free/i.test(f.q)), `${slug}: free`).toBe(true);
    }
  });

  it('give every page a how-to heading that reads as a sentence', () => {
    // Without one the heading is built from the h1, which gives "How to sQL formatter".
    for (const [slug, c] of pages) expect(c.howTo, slug).toMatch(/^How to [a-z]/);
  });

  it('answer the questions developers ask first', () => {
    expect(answer('base64', /encryption/i)).toMatch(/Anyone can decode it/);
    expect(answer('jwt-decoder', /signature/i)).toMatch(/^No\./);
    expect(answer('hash-generator', /Which hash/i)).toMatch(/SHA-256/);
    expect(answer('timestamp-converter', /seconds or milliseconds/i)).toMatch(/13 in milliseconds/);
    expect(answer('cron-expression-builder', /five fields/i)).toMatch(/0 is Sunday/);
  });

  it('tell the truth about the code beautifier and minifiers', async () => {
    expect(answer('code-beautifier', /large a file/)).toContain(mb(MAX_CODE_FILE));
    expect(answer('css-minifier', /error/)).toMatch(/Go to error/);
    // Sass is refused rather than silently dropped, as the page says.
    await expect(minifyCss('$x: 1px; .a { margin: $x }', { restructure: true, keepLicense: false })).rejects.toThrow(/error/);
    expect(answer('javascript-minifier', /console\.log/)).toMatch(/^No\. Calls to console are kept/);
    expect(await minifyJs('function f(a){console.log(a)}f(1);', { mangle: true, compress: true, keepLicense: false, module: false })).toContain('console.log');
  });

  it('tell the truth about what the JSON formatter changes', () => {
    // Whole numbers past Number.MAX_SAFE_INTEGER are rounded by JSON.parse, so the page must not promise otherwise.
    const big = '{"id":12345678901234567890}';
    const parsed = parseJson(big);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(formatJson(parsed.value, 2)).not.toContain('12345678901234567890');
    expect(answer('json-formatter', /change my data/i)).toContain(Number.MAX_SAFE_INTEGER.toLocaleString('en-US'));
    expect(parseJson('{"a":1,}').ok).toBe(false);
    expect(parseJson('{"a":1 // note\n}').ok).toBe(false);
    expect(answer('json-formatter', /comments/i)).toMatch(/^No\./);
  });

  it('quote the file limits the tools enforce', () => {
    expect(answer('json-formatter', /How big/i)).toContain(mb(JSON_MAX));
    expect(answer('base64', /data URL/i)).toContain(mb(BASE64_MAX));
    expect(toolPages['hash-generator'].benefits.join(' ')).toContain(mb(HASH_MAX));
    expect(CSV_MAX).toBe(JSON_MAX);
    expect(REGEX_TIMEOUT).toBe(2000);
    expect(answer('regex-tester', /too long/i)).toMatch(/two seconds/);
  });

  it('describe errors and edge cases the way the code handles them', () => {
    expect(() => decodeUrl('50% off', 'component')).toThrow(/not followed by two hex digits/);
    expect(() => decodeUrl('%E9', 'component')).toThrow(/UTF-8/);
    expect(answer('url-encode', /decoded/i)).toMatch(/two hex digits/);
    expect(() => decodeJwt('abc.def')).toThrow(/three parts/);
    expect(decodeJwt('Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.').header).toEqual({ alg: 'none' });
    expect(inspectUuid(uuidV7())?.time).toBeInstanceOf(Date);
    expect(inspectUuid(uuidV4())?.time).toBeUndefined();
    expect(answer('uuid-generator', /when a UUID was made/i)).toMatch(/1, 6 and 7/);
    expect(uniqueHeaders(['', 'name', 'name'])).toEqual(['column_1', 'name', 'name_2']);
    expect(answer('csv-to-json', /column names/i)).toMatch(/column_1.*name_2/);
    const dbs = answer('sql-formatter', /Which databases/i);
    expect(DIALECTS.length).toBe(13);
    for (const d of DIALECTS) for (const word of d.label.replace(/[()/]/g, ' ').split(/\s+/).filter(Boolean)) expect(dbs, d.label).toContain(word);
  });
});

describe('office pages', () => {
  const pages = groupPages('office');
  const answer = (slug: string, re: RegExp) => toolPages[slug].faq.find((f) => re.test(f.q))?.a ?? '';

  it('include all five office tools', () => {
    const slugs = pages.map(([s]) => s);
    expect(pages.length).toBe(5);
    for (const s of ['invoice-generator', 'resume-builder', 'csv-viewer', 'excel-to-csv', 'markdown-editor']) expect(slugs).toContain(s);
  });

  it('say whether anything is uploaded or saved, and that the tool is free', () => {
    for (const [slug, c] of pages) {
      expect(c.faq.some((f) => /upload|saved/i.test(f.q)), `${slug}: uploads`).toBe(true);
      expect(c.faq.some((f) => /free/i.test(f.q)), `${slug}: free`).toBe(true);
    }
  });

  it('cover GST, ATS, sizes and HTML the way the tools handle them', () => {
    expect(answer('invoice-generator', /GST or VAT/)).toMatch(/before tax/);
    expect(answer('invoice-generator', /CGST/)).toMatch(/^No\./);
    expect(answer('invoice-generator', /e-invoice/)).toMatch(/^No\./);
    expect(answer('invoice-generator', /logo/i)).toMatch(/GSTIN/);
    expect(answer('invoice-generator', /PDF/)).toMatch(/Save as PDF/);
    expect(answer('resume-builder', /ATS/)).toMatch(/single column/);
    expect(answer('resume-builder', /photo/i)).toMatch(/^No\./);
    expect(answer('excel-to-csv', /xls/)).toMatch(/^No\./);
    expect(answer('csv-viewer', /JSON/)).toMatch(/CSV to JSON/);
    expect(answer('markdown-editor', /HTML/)).toMatch(/Copy HTML/);
    expect(toolPages['invoice-generator'].related).toEqual(expect.arrayContaining(['gst-calculator', 'discount-calculator']));
    expect(toolPages['csv-viewer'].related).toContain('csv-to-json');
  });

  it('quote the figures in the code', () => {
    expect(toolPages['invoice-generator'].benefits.join(' ')).toContain(`${CURRENCIES.length} currencies`);
    const cells = `${MAX_CELLS / 1e6} million`;
    expect(answer('excel-to-csv', /How big/)).toContain(cells);
    expect(answer('csv-viewer', /How big/)).toContain(cells);
  });
});

describe('text pages', () => {
  const pages = groupPages('text');
  const answer = (slug: string, re: RegExp) => toolPages[slug].faq.find((f) => re.test(f.q))?.a ?? '';

  it('include all ten text tools', () => {
    expect(pages.map(([s]) => s).sort()).toEqual([
      'case-converter',
      'find-and-replace',
      'html-to-markdown',
      'lorem-ipsum-generator',
      'markdown-to-html',
      'remove-duplicate-lines',
      'remove-line-breaks',
      'sort-lines',
      'text-compare',
      'word-counter',
    ]);
  });

  it('say whether text is sent anywhere, and that the page is free', () => {
    for (const [slug, c] of pages) {
      expect(c.faq.some((f) => /sent/i.test(f.q)), `${slug}: sent`).toBe(true);
      expect(c.faq.some((f) => /free/i.test(f.q)), `${slug}: free`).toBe(true);
    }
  });

  it('describe word and character counting the way the counter does it', () => {
    expect(answer('word-counter', /reading time/i)).toContain(`${READ_WPM} words a minute`);
    expect(answer('word-counter', /reading time/i)).toContain(`${SPEAK_WPM} words a minute`);
    expect(answer('word-counter', /How are words counted/)).toMatch(/don’t, e-mail or 2\.5, count as one/);
    expect(wordsOf('don’t e-mail 2.5')).toHaveLength(3);
    expect(wordsOf('日本語')).toHaveLength(3);
    const s = countText('é 😀\tx\ny');
    expect(s.characters).toBe(7);
    expect(s.charactersNoSpaces).toBe(4);
    expect(answer('word-counter', /X \(Twitter\)/)).toMatch(/Social media character counter/);
    expect(toolPages['word-counter'].related).toContain('social-media-character-counter');
  });

  it('show the case examples the converter really gives', () => {
    const code = answer('case-converter', /camelCase/);
    for (const id of ['camel', 'snake', 'kebab'] as const) expect(code).toContain(convertCase('the quick brown fox', id));
    expect(convertCase('theQuickBrownFox', 'snake')).toBe('the_quick_brown_fox');
    expect(answer('case-converter', /acronyms/i)).toMatch(/NASA/);
    expect(convertCase('a trip to NASA', 'title')).toBe('A Trip to NASA');
    expect(convertCase('A TRIP TO NASA', 'title')).toBe('A Trip to Nasa');
    expect(convertCase('i’m here. so am i', 'sentence')).toBe('I’m here. So am I');
    expect(convertCase('title: of mice', 'title')).toBe('Title: Of Mice');
  });

  it('give the lorem ipsum limits the generator uses', () => {
    const a = answer('lorem-ipsum-generator', /How much/);
    expect(a).toContain(`${LOREM_MAX.paragraphs.toLocaleString('en-US')} paragraphs`);
    expect(a).toContain(`${LOREM_MAX.sentences.toLocaleString('en-US')} sentences`);
    expect(a).toContain(`${LOREM_MAX.words.toLocaleString('en-US')} words`);
    expect(a).toContain(`${LOREM_MAX.list.toLocaleString('en-US')} list items`);
  });

  it('describe match case and whole words the way find and replace works', () => {
    const plain = { matchCase: false, wholeWord: false, regex: false };
    const anyCase = buildPattern('apple', plain) as RegExp;
    expect(replaceAll('Apple apple APPLE', anyCase, 'pear', plain).text).toBe('pear pear pear');
    const whole = buildPattern('cat', { ...plain, wholeWord: true }) as RegExp;
    expect(findMatches('cat category scat cat_1 cat.', whole).total).toBe(2);
    expect(answer('find-and-replace', /Whole words/)).toMatch(/skips category and scat/);
    expect(answer('find-and-replace', /case sensitive/)).toMatch(/Match case/);
  });

  it('describe the line tools the way they work', () => {
    expect(answer('remove-duplicate-lines', /Which copy/)).toMatch(/The first one/);
    expect(removeDuplicateLines('Apple\napple', { ignoreCase: true, trim: true, removeEmpty: false }).text).toBe('Apple');
    expect(removeDuplicateLines('red\nred ', { ignoreCase: false, trim: true, removeEmpty: false }).removed).toBe(1);
    const sort = { order: 'az' as const, ignoreCase: true, removeEmpty: true, unique: false };
    expect(answer('sort-lines', /Item 10/)).toMatch(/Item 2 comes before Item 10/);
    expect(sortLines('Item 10\nItem 2', sort)).toBe('Item 2\nItem 10');
    expect(answer('sort-lines', /By number/)).toMatch(/1,200 comes after 950/);
    expect(sortLines('1,200\n950\nno number', { ...sort, order: 'number' })).toBe('950\n1,200\nno number');
    expect(firstNumber('x = -3.5')).toBe(-3.5);
    expect(answer('remove-line-breaks', /joined with a space/)).toMatch(/one space/);
    expect(removeLineBreaks('a\nb\n\nc', { mode: 'paragraphs', extraSpaces: true, joiner: ' ' })).toBe('a b\n\nc');
    expect(answer('markdown-to-html', /HTML tags/)).toMatch(/shown as text/);
    expect(renderMarkdown('<i>x</i>')).toContain('&lt;i&gt;');
    expect(toolPages['markdown-to-html'].related).toContain('html-to-markdown');
    expect(toolPages['html-to-markdown'].related).toContain('markdown-to-html');
  });
});

describe('everyday pages', () => {
  const pages = groupPages('everyday');
  const answer = (slug: string, q: RegExp) => toolPages[slug].faq.find((f) => q.test(f.q))?.a ?? '';

  it('include every everyday tool', () => {
    const slugs = pages.map(([s]) => s);
    for (const s of ['qr-code-generator', 'unit-converter', 'pomodoro-timer', 'password-generator', 'countdown-timer', 'stopwatch', 'wheel-spinner', 'world-clock', 'screen-recorder', 'roman-numeral-converter', 'barcode-generator', 'qr-code-scanner', 'signature-maker', 'typing-speed-test', 'text-to-speech'])
      expect(slugs).toContain(s);
  });

  it('say whether anything is sent or saved', () => {
    for (const [slug, c] of pages) expect(c.faq.some((f) => /saved|sent|stored|uploaded|anywhere|remember|free/i.test(f.q)), slug).toBe(true);
  });

  it('answer the questions people ask before using these tools', () => {
    expect(answer('qr-code-generator', /expire/i)).toMatch(/^No/);
    expect(answer('qr-code-generator', /print/i)).toMatch(/SVG/);
    expect(answer('password-generator', /sent or saved/i)).toMatch(/not sent to a server/);
    expect(answer('password-generator', /how long/i)).toMatch(/16/);
    expect(answer('screen-recorder', /sound/i)).toMatch(/Share tab audio/);
    expect(answer('screen-recorder', /uploaded/i)).toMatch(/^No/);
    expect(answer('screen-recorder', /close the tab/i)).toMatch(/lost/);
  });

  it('match the limits and defaults in the tools', () => {
    expect(toolPages['pomodoro-timer'].steps.join(' ')).toContain(`${POMODORO.focus} minutes`);
    expect(toolPages['pomodoro-timer'].steps.join(' ')).toContain(`${POMODORO.short} minute`);
    expect(toolPages['pomodoro-timer'].steps.join(' ')).toContain(`${POMODORO.long} minute`);
    expect(answer('countdown-timer', /how long can/i)).toContain(`${Math.floor(MAX_MS / 3600_000)} hours, 59 minutes and 59 seconds`);
    expect(answer('wheel-spinner', /how many entries/i)).toContain(`Up to ${MAX_ENTRIES}`);
  });

  it('match the barcode, scanner, signature, typing and speech tools', () => {
    const desc = toolPages['barcode-generator'].description;
    for (const f of BARCODE_FORMATS) expect(desc).toContain(f.label);
    expect(toolPages['barcode-generator'].benefits[0]).toMatch(/^Seven /);
    expect(BARCODE_FORMATS).toHaveLength(7);
    expect(gs1CheckDigit('590123412345')).toBe(7);
    expect(answer('qr-code-scanner', /uploaded/)).toMatch(/^No/);
    expect(answer('qr-code-scanner', /camera/)).toMatch(/^Not on this page/);
    expect(answer('signature-maker', /PNG and SVG/)).toMatch(/typed ones download as PNG/);
    const lengths = TYPING_DURATIONS.map((d) => (d < 60 ? `${d} seconds` : `${d / 60} minute`));
    for (const l of lengths) expect(toolPages['typing-speed-test'].steps[0]).toContain(l);
    expect(typingScore('x'.repeat(100), 'x'.repeat(50), 60_000, 50, 0).wpm).toBe(10);
    expect(answer('typing-speed-test', /words per minute worked out/)).toMatch(/five characters/);
    const max = TTS_MAX.toLocaleString('en-US');
    expect(toolPages['text-to-speech'].steps[0]).toContain(max);
    expect(answer('text-to-speech', /How much text/)).toContain(max);
    expect(answer('text-to-speech', /MP3/)).toMatch(/^No/);
  });
});

describe('design and color pages', () => {
  const pages = groupPages('design');
  const answer = (slug: string, re: RegExp) => toolPages[slug].faq.find((f) => re.test(f.q))?.a ?? '';

  it('include all seven design tools', () => {
    expect(pages.map(([s]) => s).sort()).toEqual(['border-radius-generator', 'box-shadow-generator', 'color-palette-generator', 'contrast-checker', 'css-gradient-generator', 'font-pairing', 'html-color-picker']);
  });

  it('say whether anything is sent, or that the page is free', () => {
    for (const [slug, c] of pages) expect(c.faq.some((f) => /sent|saved|free/i.test(f.q)), slug).toBe(true);
  });

  it('match the rules and the tools', () => {
    expect(answer('contrast-checker', /ratio do I need/)).toMatch(/4\.5:1.*3:1.*7:1/);
    expect(answer('contrast-checker', /worked out/)).toMatch(/rounded down/);
    expect(answer('font-pairing', /commercial/)).toMatch(/SIL Open Font License/);
    expect(answer('font-pairing', /come from/)).toMatch(/Google Fonts/);
    expect(toolPages['font-pairing'].benefits[0]).toMatch(/^24 /);
    expect(answer('html-color-picker', /from my screen/)).toMatch(/Chrome, Edge and Opera/);
    expect(toolPages['box-shadow-generator'].benefits[0]).toMatch(/^Up to eight layers/);
    expect(answer('box-shadow-generator', /already have/)).toMatch(/rem and em count as 16px/);
    expect(answer('border-radius-generator', /px or %/)).toContain(`${BOX.w} by ${BOX.h}`);
    expect(RADIUS_PRESETS.find((p) => p.name === 'Pill')!.radius.h.tl).toBe(9999);
  });
});
