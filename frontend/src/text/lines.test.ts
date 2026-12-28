// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { firstNumber, lineCount, removeDuplicateLines, removeLineBreaks, sortLines, splitLines } from './lines';
import type { SortOptions } from './lines';
import { htmlToMarkdown } from './htmlToMarkdown';
import { renderMarkdown, htmlDocument } from '../office/markdown';

describe('remove duplicate lines', () => {
  const o = { ignoreCase: false, trim: true, removeEmpty: false };

  it('keeps the first of each line, in order', () => {
    expect(removeDuplicateLines('b\na\nb\nc\na', o)).toEqual({ text: 'b\na\nc', kept: 3, removed: 2 });
  });

  it('counts Apple and apple as different unless asked, keeping the first spelling', () => {
    expect(removeDuplicateLines('Apple\napple', o).removed).toBe(0);
    expect(removeDuplicateLines('Apple\napple\nAPPLE', { ...o, ignoreCase: true }).text).toBe('Apple');
  });

  it('ignores spaces at the ends only when trim is on', () => {
    expect(removeDuplicateLines('red\n  red \nre d', o).text).toBe('red\nre d');
    expect(removeDuplicateLines('red\nred ', { ...o, trim: false }).removed).toBe(0);
  });

  it('never counts empty lines as duplicates, and can drop them', () => {
    expect(removeDuplicateLines('a\n\nb\n\na', o).text).toBe('a\n\nb\n');
    expect(removeDuplicateLines('a\n\nb\n\na', { ...o, removeEmpty: true })).toEqual({ text: 'a\nb', kept: 2, removed: 1 });
  });

  it('reads Windows line breaks and empty text', () => {
    expect(removeDuplicateLines('x\r\ny\r\nx', o).text).toBe('x\ny');
    expect(removeDuplicateLines('', o)).toEqual({ text: '', kept: 0, removed: 0 });
  });
});

describe('sort lines', () => {
  const o: SortOptions = { order: 'az', ignoreCase: true, removeEmpty: true, unique: false };

  it('sorts A to Z naturally, so Item 2 comes before Item 10', () => {
    expect(sortLines('Item 10\nItem 2\nItem 1', o)).toBe('Item 1\nItem 2\nItem 10');
    expect(sortLines('banana\nApple\ncherry', o)).toBe('Apple\nbanana\ncherry');
    expect(sortLines('banana\nApple\ncherry', { ...o, order: 'za' })).toBe('cherry\nbanana\nApple');
  });

  it('puts capitals first when capitals count', () => {
    expect(sortLines('apple\nBanana\ncherry', { ...o, ignoreCase: false })).toBe('Banana\napple\ncherry');
  });

  it('sorts accented letters with their plain letters', () => {
    expect(sortLines('zebra\néclair\nfig', o)).toBe('éclair\nfig\nzebra');
  });

  it('sorts by the first number, with thousands, negatives and decimals, and no-number lines last', () => {
    expect(firstNumber('Item 12')).toBe(12);
    expect(firstNumber('x = -3.5')).toBe(-3.5);
    expect(firstNumber('1,200 rupees')).toBe(1200);
    expect(firstNumber('none')).toBeNull();
    expect(sortLines('1,200\nnone\n950\nx = -3.5\nItem 12', { ...o, order: 'number' })).toBe('x = -3.5\nItem 12\n950\n1,200\nnone');
  });

  it('sorts by length, reverses and shuffles', () => {
    expect(sortLines('ccc\na\nbb', { ...o, order: 'short' })).toBe('a\nbb\nccc');
    expect(sortLines('ccc\na\nbb', { ...o, order: 'long' })).toBe('ccc\nbb\na');
    expect(sortLines('1\n2\n3', { ...o, order: 'reverse' })).toBe('3\n2\n1');
    const shuffled = sortLines('a\nb\nc\nd', { ...o, order: 'shuffle' }, () => 0);
    expect(shuffled.split('\n').sort()).toEqual(['a', 'b', 'c', 'd']);
    expect(shuffled).toBe('b\nc\nd\na');
  });

  it('removes empty and repeated lines when asked', () => {
    expect(sortLines('b\n\na\nb', { ...o, removeEmpty: false })).toBe('\na\nb\nb');
    expect(sortLines('b\nB\na\nb', { ...o, unique: true })).toBe('a\nb');
  });
});

describe('remove line breaks', () => {
  const pdf = 'The quick brown\nfox  jumps over\n\tthe lazy dog.\n\nA second\nparagraph.\n';

  it('keeps paragraphs and tidies spaces', () => {
    expect(removeLineBreaks(pdf, { mode: 'paragraphs', extraSpaces: true, joiner: ' ' })).toBe('The quick brown fox jumps over the lazy dog.\n\nA second paragraph.');
  });

  it('removes every line break', () => {
    expect(removeLineBreaks(pdf, { mode: 'all', extraSpaces: true, joiner: ' ' })).toBe('The quick brown fox jumps over the lazy dog. A second paragraph.');
  });

  it('removes only empty lines, or only spacing', () => {
    expect(removeLineBreaks('a  b\n\n\nc ', { mode: 'empty', extraSpaces: true, joiner: ' ' })).toBe('a b\nc');
    expect(removeLineBreaks('a  b\r\n\r\nc ', { mode: 'keep', extraSpaces: true, joiner: ' ' })).toBe('a b\n\nc');
    expect(removeLineBreaks('a  b\nc', { mode: 'keep', extraSpaces: false, joiner: ' ' })).toBe('a  b\nc');
  });

  it('counts lines', () => {
    expect(lineCount('')).toBe(0);
    expect(lineCount('a\r\nb')).toBe(2);
    expect(splitLines('a\rb')).toEqual(['a', 'b']);
  });
});

describe('markdown to html', () => {
  it('converts tables, strikethrough and task lists', () => {
    const html = renderMarkdown('| A | B |\n| --- | --- |\n| 1 | 2 |\n\n~~old~~\n\n- [x] done', { newTab: false });
    expect(html).toContain('<table>');
    expect(html).toContain('<s>old</s>');
    expect(html).toContain('<input type="checkbox" disabled checked>');
  });

  it('escapes raw HTML and refuses javascript: links', () => {
    const html = renderMarkdown('<script>alert(1)</script>\n\n[x](javascript:alert(1))', { newTab: false });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('href="javascript');
  });

  it('turns single line breaks into br and opens links in a new tab only when asked', () => {
    expect(renderMarkdown('a\nb', { breaks: true })).toContain('<br>');
    expect(renderMarkdown('a\nb')).not.toContain('<br>');
    expect(renderMarkdown('[x](https://a.b)', { newTab: false })).toBe('<p><a href="https://a.b">x</a></p>\n');
    expect(renderMarkdown('[x](https://a.b)')).toContain('target="_blank"');
  });

  it('makes a full page titled by the first heading', () => {
    const page = htmlDocument('# Notes\n\nHi', { newTab: false });
    expect(page).toMatch(/^<!doctype html>/);
    expect(page).toContain('<title>Notes</title>');
  });
});

describe('html to markdown', () => {
  const md = (html: string, o = {}) => {
    const r = htmlToMarkdown(html, { headings: 'atx', bullet: '-', codeBlocks: 'fenced', links: 'inline', ...o });
    if (!r.ok) throw new Error(r.error);
    return r.markdown;
  };

  it('converts headings, emphasis, links, lists and code', () => {
    expect(md('<h1>Title</h1><p><strong>Bold</strong> and <em>it</em> <a href="https://a.b">link</a></p><ul><li>one</li><li>two</li></ul><pre><code>npm i</code></pre>')).toBe(
      '# Title\n\n**Bold** and *it* [link](https://a.b)\n\n- one\n- two\n\n```\nnpm i\n```\n',
    );
  });

  it('numbers ordered lists from their start and indents nested lists', () => {
    expect(md('<ol start="3"><li>a</li><li>b</li></ol>')).toBe('3. a\n4. b\n');
    expect(md('<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul>')).toBe('- a\n  - b\n- c\n');
  });

  it('follows the style options', () => {
    expect(md('<h2>Sub</h2>', { headings: 'setext' })).toBe('Sub\n---\n');
    expect(md('<ul><li>x</li></ul>', { bullet: '*' })).toBe('* x\n');
    expect(md('<pre><code>x = 1</code></pre>', { codeBlocks: 'indented' })).toBe('    x = 1\n');
    expect(md('<a href="https://a.b">a</a>', { links: 'referenced' })).toBe('[a][1]\n\n[1]: https://a.b\n');
  });

  it('converts tables with a heading row and strikethrough', () => {
    expect(md('<table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table>')).toBe('| A | B |\n| --- | --- |\n| 1 | 2 |\n');
    expect(md('<p><del>gone</del></p>')).toBe('~gone~\n');
  });

  it('leaves out scripts, styles, forms and the head of a whole page, and javascript: links', () => {
    const out = md('<html><head><title>T</title><style>p{}</style></head><body><script>alert(1)</script><p>Hi <a href="javascript:alert(1)">there</a></p><form><button>Go</button></form></body></html>');
    expect(out).toBe('Hi there\n');
  });

  it('gives nothing for empty input', () => {
    expect(md('  ')).toBe('');
  });
});
