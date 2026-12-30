import { describe, expect, it } from 'vitest';
import { CSS_SAMPLE, CodeError, HTML_SAMPLE, JS_SAMPLE, UGLY_JS_SAMPLE, beautify, byteSize, detectLang, minifyCss, minifyJs, saving } from './code';

describe('language detection', () => {
  it('tells HTML, CSS and JavaScript apart', () => {
    expect(detectLang(HTML_SAMPLE)).toBe('html');
    expect(detectLang('<div class="a">x</div>')).toBe('html');
    expect(detectLang('<!-- note -->\n<p>x</p>')).toBe('html');
    expect(detectLang(CSS_SAMPLE)).toBe('css');
    expect(detectLang('.a{color:red}.b{margin:0}')).toBe('css');
    expect(detectLang('@media (max-width:600px){.a{display:none}}')).toBe('css');
    expect(detectLang('body { margin: 0; }')).toBe('css');
    expect(detectLang(JS_SAMPLE)).toBe('js');
    expect(detectLang(UGLY_JS_SAMPLE)).toBe('js');
    expect(detectLang('const a = () => ({ b: 1 });')).toBe('js');
    expect(detectLang('{"a": [1, 2]}')).toBe('js');
  });
});

describe('beautifier', () => {
  it('indents HTML, keeping text and attributes', async () => {
    const out = await beautify(HTML_SAMPLE, 'html');
    expect(out).toContain('<header class="top">');
    expect(out).toMatch(/\n<head>\n {2}<meta charset="utf-8">/);
    expect(out).toMatch(/\n {6}<li>One<\/li>/);
    expect(out).toMatch(/\n {4}document\.querySelector/);
    expect(out.replace(/\s+/g, '')).toBe(HTML_SAMPLE.replace(/\s+/g, ''));
  });

  it('formats CSS one declaration per line', async () => {
    const out = await beautify('.a{color:red;margin:0}.b{padding:1px}', 'css');
    expect(out).toBe('.a {\n  color: red;\n  margin: 0\n}\n\n.b {\n  padding: 1px\n}');
  });

  it('formats JavaScript with the chosen indent and brace style', async () => {
    const two = await beautify(UGLY_JS_SAMPLE, 'js');
    expect(two).toMatch(/^function greet\(n\) \{\n {4}if \(!n\) \{|^function greet\(n\) \{\n {2}if \(!n\) \{/);
    expect(two.split('\n')[1]).toBe('  if (!n) {');
    const tabs = await beautify(UGLY_JS_SAMPLE, 'js', { indent: 'tab', blankLines: 1, wrap: 0, braceOnNewLine: true });
    expect(tabs.split('\n').slice(0, 3)).toEqual(['function greet(n)', '{', '\tif (!n)']);
  });

  it('keeps at most the chosen number of blank lines', async () => {
    const src = 'const a = 1;\n\n\n\nconst b = 2;';
    expect(await beautify(src, 'js', { indent: 2, blankLines: 1, wrap: 0, braceOnNewLine: false })).toBe('const a = 1;\n\nconst b = 2;');
    expect(await beautify(src, 'js', { indent: 2, blankLines: 0, wrap: 0, braceOnNewLine: false })).toBe('const a = 1;\nconst b = 2;');
  });
});

describe('CSS minifier', () => {
  it('shrinks CSS and keeps the licence comment when asked', async () => {
    const out = await minifyCss(CSS_SAMPLE, { restructure: true, keepLicense: true });
    expect(out.startsWith('/*! theme v1.2 | MIT */')).toBe(true);
    expect(out).not.toContain('buttons');
    expect(out).toContain('color:red');
    expect(out).toContain('padding:16px');
    expect(out).toContain('margin:0;');
    expect(out.split('\n')).toHaveLength(2);
    expect(saving(CSS_SAMPLE, out).percent).toBeGreaterThan(25);
    const bare = await minifyCss(CSS_SAMPLE, { restructure: true, keepLicense: false });
    expect(bare).not.toContain('MIT');
  });

  it('only merges rules when restructuring is on', async () => {
    const src = '.a{color:red}.b{color:red}';
    expect(await minifyCss(src, { restructure: true, keepLicense: false })).toBe('.a,.b{color:red}');
    expect(await minifyCss(src, { restructure: false, keepLicense: false })).toBe('.a{color:red}.b{color:red}');
  });
});

describe('JavaScript minifier', () => {
  it('mangles names, drops dead code and keeps the licence', async () => {
    const out = await minifyJs(JS_SAMPLE, { mangle: true, compress: true, keepLicense: true, module: false });
    expect(out.startsWith('/*! counter.js v1.0 | MIT */')).toBe(true);
    expect(out).toContain('function createCounter(');
    expect(out).not.toContain('totalClicks');
    expect(out).not.toContain('console.log');
    expect(out).not.toContain('Counts clicks');
    expect(byteSize(out)).toBeLessThan(byteSize(JS_SAMPLE) / 2);
    // The result still works.
    const el = { textContent: '', handler: null as null | (() => void), addEventListener(_: string, f: () => void) { this.handler = f; } };
    const out2 = { textContent: '' };
    const create = new Function(`${out}; return createCounter;`)() as (b: typeof el, o: typeof out2) => { reset: () => void };
    create(el, out2);
    el.handler!();
    el.handler!();
    expect(out2.textContent).toBe('Clicked 2 times');
  });

  it('can leave names and code as they are and only remove spaces', async () => {
    const out = await minifyJs(JS_SAMPLE, { mangle: false, compress: false, keepLicense: false, module: false });
    expect(out).toContain('totalClicks');
    expect(out).toContain('debugMode');
    expect(out).not.toContain('MIT');
  });

  it('shortens top-level names only in module mode', async () => {
    const src = 'import { value } from "./a.js";\nconst longName = value * 2;\nexport { longName };';
    const plain = await minifyJs(src, { mangle: true, compress: false, keepLicense: false, module: false });
    expect(plain).toContain('longName=value');
    const mod = await minifyJs(src, { mangle: true, compress: false, keepLicense: false, module: true });
    expect(mod).not.toContain('longName=');
    expect(mod).toContain('as longName');
  });

  it('says where a syntax error is, counting columns from 1', async () => {
    const err = await minifyJs('const a = 1;\nconst b = ;', { mangle: true, compress: true, keepLicense: false, module: false }).catch((e) => e);
    expect(err).toBeInstanceOf(CodeError);
    expect(err.line).toBe(2);
    expect(err.col).toBe(11);
  });
});

describe('sizes', () => {
  it('counts UTF-8 bytes and the saving', () => {
    expect(byteSize('é')).toBe(2);
    expect(saving('aaaa', 'aa')).toEqual({ before: 4, after: 2, percent: 50 });
    expect(saving('aa', 'aaa').percent).toBe(0);
    expect(saving('', '').percent).toBe(0);
  });
});

describe('CSS minifier errors', () => {
  it('reports CSS it cannot read instead of dropping it', async () => {
    const opts = { restructure: true, keepLicense: false };
    const err = await minifyCss('.a { color: red }\n.b { color blue }', opts).catch((e) => e);
    expect(err).toBeInstanceOf(CodeError);
    expect(err.message).toBe('This CSS has an error: a colon (:) is missing');
    expect([err.line, err.col]).toEqual([2, 12]);
    // Sass and CSS nesting are not plain CSS that csso reads.
    for (const src of ['$x: 1px; .a { margin: $x }', '.a { .b { color: red } }', '.a{color:red}}']) await expect(minifyCss(src, opts), src).rejects.toBeInstanceOf(CodeError);
    // Modern plain CSS is fine.
    expect(await minifyCss(':root { --gap: 8px } .a { width: calc(100% - var(--gap)) }', opts)).toBe(':root{--gap:8px}.a{width:calc(100% - var(--gap))}');
  });
});
