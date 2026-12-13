import { describe, expect, it } from 'vitest';
import { countText, formatDuration, keywords, wordsOf } from './count';
import { CASES, codeWords, convertCase } from './case';
import { LOREM_MAX, lorem } from './lorem';
import { buildPattern, findMatches, replaceAll } from './replace';
import { compareText } from './compare';

describe('word counter', () => {
  it('counts words, characters, sentences, paragraphs and lines', () => {
    const s = countText("Hello world. Don't stop!\n\nE-mail me at a.b@c.com? Yes.\n");
    expect(s.words).toBe(9);
    expect(s.sentences).toBe(4);
    expect(s.paragraphs).toBe(2);
    expect(s.lines).toBe(3);
    expect(s.characters).toBe(55);
    expect(s.charactersNoSpaces).toBe(45);
  });

  it('handles empty text, emoji, accents, Malayalam and Chinese', () => {
    expect(countText('')).toMatchObject({ words: 0, characters: 0, sentences: 0, paragraphs: 0, lines: 0 });
    expect(countText('👍🏽 café').characters).toBe(6);
    expect(wordsOf('ഇത് ഒരു പരീക്ഷണം ആണ്')).toHaveLength(4);
    expect(wordsOf('我爱你 hello')).toHaveLength(4);
  });

  it('estimates reading time and formats it', () => {
    expect(countText('word '.repeat(476)).readingSeconds).toBe(120);
    expect(formatDuration(45)).toBe('45 sec');
    expect(formatDuration(80)).toBe('1 min 20 sec');
    expect(formatDuration(3900)).toBe('1 hr 5 min');
  });

  it('lists the most used words, with or without common words', () => {
    const k = keywords('The cat and the hat. The cat sat.');
    expect(k[0]).toMatchObject({ word: 'cat', count: 2 });
    expect(k.map((x) => x.word)).not.toContain('the');
    expect(keywords('The cat and the hat. The cat sat.', { skipCommon: false })[0]).toMatchObject({ word: 'the', count: 3 });
  });
});

describe('case converter', () => {
  const c = (t: string, id: Parameters<typeof convertCase>[1]) => convertCase(t, id);
  it('converts between the everyday cases', () => {
    expect(c('hello WORLD. i think so!\nnew line', 'sentence')).toBe('Hello world. I think so!\nNew line');
    expect(c("i'm here", 'sentence')).toBe("I'm here");
    expect(c('the lord of the rings: the return of the king', 'title')).toBe('The Lord of the Rings: The Return of the King');
    expect(c('a guide to NASA and well-known pdf tools', 'title')).toBe('A Guide to NASA and Well-Known Pdf Tools');
    expect(c("don't stop me now", 'capitalized')).toBe("Don't Stop Me Now");
    expect(c('hello', 'alternating')).toBe('hElLo');
    expect(c('Hello', 'inverse')).toBe('hELLO');
  });

  it('converts to code-style cases per line', () => {
    expect(codeWords('XMLHttpRequest v2Api')).toEqual(['XML', 'Http', 'Request', 'v2', 'Api']);
    expect(c('Hello there world\nsecond-line', 'camel')).toBe('helloThereWorld\nsecondLine');
    expect(c('hello there', 'pascal')).toBe('HelloThere');
    expect(c('helloThere world', 'snake')).toBe('hello_there_world');
    expect(c('Hello There', 'kebab')).toBe('hello-there');
    expect(c('max retry count', 'constant')).toBe('MAX_RETRY_COUNT');
  });

  it('has a label for every case', () => {
    for (const k of CASES) expect(typeof convertCase('ab cd', k.id)).toBe('string');
  });
});

describe('placeholder text', () => {
  it('makes the amount asked for, starting with Lorem ipsum when asked', () => {
    const p = lorem({ unit: 'paragraphs', count: 3, classicStart: true, html: false, seed: 1 });
    expect(p.split('\n\n')).toHaveLength(3);
    expect(p.startsWith('Lorem ipsum dolor sit amet, consectetur adipiscing elit')).toBe(true);
    expect(lorem({ unit: 'words', count: 50, classicStart: false, html: false, seed: 2 }).split(' ')).toHaveLength(50);
    expect(lorem({ unit: 'words', count: 3, classicStart: true, html: false, seed: 2 })).toBe('Lorem ipsum dolor.');
    expect(lorem({ unit: 'list', count: 4, classicStart: false, html: true, seed: 3 }).match(/<li>/g)).toHaveLength(4);
    expect(lorem({ unit: 'paragraphs', count: 2, classicStart: false, html: true, seed: 3 }).match(/<p>/g)).toHaveLength(2);
  });

  it('is repeatable with a seed and capped', () => {
    const o = { unit: 'sentences' as const, count: 5, classicStart: false, html: false, seed: 9 };
    expect(lorem(o)).toBe(lorem(o));
    expect(lorem({ ...o, unit: 'paragraphs', count: 1e6 }).split('\n\n')).toHaveLength(LOREM_MAX.paragraphs);
  });
});

describe('find and replace', () => {
  const plain = { matchCase: false, wholeWord: false, regex: false };
  it('finds plain text, ignoring case unless asked', () => {
    const re = buildPattern('cat', plain) as RegExp;
    expect(findMatches('Cat cat concatenate', re).total).toBe(3);
    const whole = buildPattern('cat', { ...plain, wholeWord: true }) as RegExp;
    expect(findMatches('Cat cat concatenate', whole).total).toBe(2);
    const exact = buildPattern('cat', { ...plain, matchCase: true }) as RegExp;
    expect(findMatches('Cat cat', exact).total).toBe(1);
    expect(buildPattern('', plain)).toBeNull();
  });

  it('treats special characters literally in plain mode', () => {
    const re = buildPattern('$5.00 (each)', plain) as RegExp;
    expect(replaceAll('Costs $5.00 (each).', re, '$$1 & $&', plain).text).toBe('Costs $$1 & $&.');
  });

  it('supports regular expressions with groups and new lines', () => {
    const o = { ...plain, regex: true };
    const re = buildPattern('(\\w+)@(\\w+)\\.com', o) as RegExp;
    expect(replaceAll('mail ann@site.com now', re, '$2: $1\\n', o)).toEqual({ text: 'mail site: ann\n now', count: 1 });
    const named = buildPattern('(?<y>\\d{4})-(?<m>\\d\\d)', o) as RegExp;
    expect(replaceAll('2026-12', named, '$<m>/$<y>', o).text).toBe('12/2026');
    expect(typeof buildPattern('(', o)).toBe('string');
    expect(buildPattern('a\\-b', o)).toBeInstanceOf(RegExp);
  });

  it('skips empty matches', () => {
    const o = { ...plain, regex: true };
    const re = buildPattern('x*', o) as RegExp;
    expect(findMatches('axxb', re).total).toBe(1);
    expect(replaceAll('axxb', re, '-', o)).toEqual({ text: 'a-b', count: 1 });
  });
});

describe('text compare', () => {
  const o = { ignoreCase: false, ignoreWhitespace: false };
  it('marks added, removed and edited lines with their changed words', () => {
    const r = compareText('one\ntwo\nthree\n', 'one\ntwo 2\nthree\nfour\n', o)!;
    expect(r).toMatchObject({ added: 2, removed: 1, identical: false });
    const del = r.rows.find((x) => x.type === 'del')!;
    const add = r.rows.find((x) => x.type === 'add')!;
    expect(del).toMatchObject({ oldNo: 2, text: 'two' });
    expect(add.type === 'add' && add.parts?.some((p) => p.changed && p.text.includes('2'))).toBe(true);
  });

  it('can ignore case and spacing', () => {
    expect(compareText('Hello  World', 'hello world', o)!.identical).toBe(false);
    expect(compareText('Hello  World', 'hello world', { ignoreCase: true, ignoreWhitespace: true })!.identical).toBe(true);
  });

  it('folds long unchanged runs', () => {
    const a = Array.from({ length: 40 }, (_, i) => `line ${i}`).join('\n');
    const b = a.replace('line 20', 'line twenty');
    const r = compareText(a, b, o)!;
    expect(r.rows.filter((x) => x.type === 'skip')).toHaveLength(2);
    expect(r.rows.filter((x) => x.type === 'same')).toHaveLength(6);
  });
});
