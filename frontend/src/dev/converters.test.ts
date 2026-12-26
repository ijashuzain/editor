import { describe, expect, it } from 'vitest';
import { jsonToYaml, yamlToJson } from './yaml';
import { bitLength, groupDigits, parseBase, toBase } from './base';
import { codesToText, textToCodes } from './bytes';
import { fromRoman, toRoman } from '../everyday/roman';
import { toolPages } from '../seo/pages';

const answer = (slug: string, q: RegExp) => toolPages[slug].faq.find((f) => q.test(f.q))?.a ?? '';

describe('YAML to JSON', () => {
  it('converts YAML, keeps dates and yes as text, and fills in merge keys', () => {
    const r = yamlToJson('base: &b {theme: light}\nowner:\n  <<: *b\n  city: Kochi\nday: 2024-01-01\nok: yes\non: true\nn: 0x1f\n');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(JSON.parse(r.text)).toEqual({ base: { theme: 'light' }, owner: { theme: 'light', city: 'Kochi' }, day: '2024-01-01', ok: 'yes', on: true, n: 31 });
    expect(r.text).toContain('\n  "base"');
  });

  it('turns several documents into one array', () => {
    const r = yamlToJson('a: 1\n---\na: 2\n');
    expect(r.ok && JSON.parse(r.text)).toEqual([{ a: 1 }, { a: 2 }]);
    expect(r.ok && r.docs).toBe(2);
  });

  it('reports the line and column of an error', () => {
    const r = yamlToJson('name: editor\n  tools: 2\n');
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.line).toBe(2);
      expect(r.error.message).toMatch(/^[A-Z].*\.$/);
    }
    const dup = yamlToJson('a: 1\na: 2\n');
    expect(!dup.ok && dup.error.message).toMatch(/duplicated mapping key/i);
  });

  it('writes YAML from JSON and quotes text that looks like something else', () => {
    const r = jsonToYaml('{"name":"editor","day":"2024-01-01","ok":"yes","count":"12","list":[1,{"a":"x: y"}]}');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.text).toContain("day: '2024-01-01'");
    expect(r.text).toContain("ok: 'yes'");
    expect(r.text).toContain("count: '12'");
    expect(r.text).toContain("  - a: 'x: y'");
    // And it reads back to the same value.
    const back = yamlToJson(r.text);
    expect(back.ok && JSON.parse(back.text)).toEqual({ name: 'editor', day: '2024-01-01', ok: 'yes', count: '12', list: [1, { a: 'x: y' }] });
    expect(jsonToYaml('{"a":1,}').ok).toBe(false);
    expect(jsonToYaml('{"a":1}', 4).ok).toBe(true);
  });

  it('tells the truth about big numbers on its page', () => {
    const r = yamlToJson('id: 12345678901234567890\n');
    expect(r.ok && r.text).not.toContain('12345678901234567890');
    expect(answer('yaml-to-json', /large numbers/i)).toContain(Number.MAX_SAFE_INTEGER.toLocaleString('en-US'));
  });
});

describe('number base converter', () => {
  it('reads and writes every base', () => {
    expect(parseBase('255', 10)).toEqual({ ok: true, value: 255n });
    expect(parseBase('0xFF', 16)).toEqual({ ok: true, value: 255n });
    expect(parseBase('1111 1111', 2)).toEqual({ ok: true, value: 255n });
    expect(parseBase('0o377', 8)).toEqual({ ok: true, value: 255n });
    expect(parseBase('z', 36)).toEqual({ ok: true, value: 35n });
    expect(parseBase('-1_000', 10)).toEqual({ ok: true, value: -1000n });
    expect(toBase(255n, 2)).toBe('11111111');
    expect(toBase(255n, 16, { upper: true })).toBe('FF');
    expect(toBase(-10n, 2)).toBe('-1010');
    expect(toBase(1234567n, 10, { group: 3 })).toBe('1 234 567');
    expect(groupDigits('101', 4)).toBe('101');
  });

  it('keeps every digit of very large numbers', () => {
    const big = '340282366920938463463374607431768211455';
    const r = parseBase(big, 10);
    expect(r.ok && toBase(r.value, 16)).toBe('f'.repeat(32));
    expect(r.ok && bitLength(r.value)).toBe(128);
    expect(bitLength(0n)).toBe(1);
  });

  it('explains bad input', () => {
    const r = parseBase('102', 2);
    expect(!r.ok && r.error).toContain('“2” is not a digit in base 2');
    expect(!parseBase('1.5', 10).ok && (parseBase('1.5', 10) as { error: string }).error).toMatch(/whole numbers/);
    expect(parseBase('g', 16).ok).toBe(false);
    expect(parseBase('1', 37).ok).toBe(false);
    expect(parseBase('0x', 16).ok).toBe(false);
  });

  it('matches its page', () => {
    expect(answer('number-base-converter', /decimal to binary/i)).toContain(toBase(10n, 2));
    expect(answer('number-base-converter', /hex to decimal/i)).toContain(String((parseBase('ff', 16) as { value: bigint }).value));
  });
});

describe('text to binary', () => {
  it('turns text into UTF-8 bytes in each format', () => {
    expect(textToCodes('Hi', 'binary')).toBe('01001000 01101001');
    expect(textToCodes('Hi', 'binary', { spaced: false })).toBe('0100100001101001');
    expect(textToCodes('Hi', 'hex', { upper: true })).toBe('48 69');
    expect(textToCodes('Hi', 'octal')).toBe('110 151');
    expect(textToCodes('Hi', 'decimal')).toBe('72 105');
    expect(textToCodes('é', 'hex')).toBe('c3 a9');
    expect(textToCodes('😀', 'hex')).toBe('f0 9f 98 80');
  });

  it('reads bytes back in any spacing', () => {
    expect(codesToText('01001000 01101001', 'binary')).toEqual({ ok: true, text: 'Hi', bytes: 2 });
    expect(codesToText('0100100001101001', 'binary')).toEqual({ ok: true, text: 'Hi', bytes: 2 });
    expect(codesToText('0x48, 0x69', 'hex')).toEqual({ ok: true, text: 'Hi', bytes: 2 });
    expect(codesToText('F09F9880', 'hex')).toEqual({ ok: true, text: '😀', bytes: 4 });
    expect(codesToText('72\n105', 'decimal')).toEqual({ ok: true, text: 'Hi', bytes: 2 });
    expect(codesToText('', 'binary')).toEqual({ ok: true, text: '', bytes: 0 });
  });

  it('explains bad bytes', () => {
    expect(codesToText('0100100', 'binary').ok).toBe(true);
    expect((codesToText('010010000', 'binary') as { error: string }).error).toContain('8 digits for each byte');
    expect((codesToText('12 2', 'binary') as { error: string }).error).toContain('“12”');
    expect((codesToText('300', 'decimal') as { error: string }).error).toContain('more than 255');
    expect((codesToText('c3', 'hex') as { error: string }).error).toMatch(/not valid UTF-8/);
  });

  it('matches its page', () => {
    expect(answer('text-to-binary', /Hi” in binary/)).toContain(textToCodes('Hi', 'binary'));
  });
});

describe('Roman numerals', () => {
  it('converts both ways', () => {
    expect(toRoman(2026)).toMatchObject({ ok: true, roman: 'MMXXVI' });
    expect(toRoman(3999)).toMatchObject({ ok: true, roman: 'MMMCMXCIX' });
    expect(toRoman(4)).toMatchObject({ ok: true, roman: 'IV' });
    expect(fromRoman('mmxxvi')).toMatchObject({ ok: true, value: 2026 });
    expect(fromRoman('XCIX')).toMatchObject({ ok: true, value: 99 });
    for (let n = 1; n <= 3999; n++) {
      const r = toRoman(n);
      expect(r.ok && fromRoman(r.roman)).toMatchObject({ ok: true, value: n });
    }
  });

  it('shows how a numeral adds up', () => {
    const r = fromRoman('MCMXC');
    expect(r.ok && r.parts).toEqual([['M', 1000], ['CM', 900], ['XC', 90]]);
  });

  it('explains numbers and numerals it cannot take', () => {
    expect((toRoman(0) as { error: string }).error).toMatch(/zero/);
    expect((toRoman(4000) as { error: string }).error).toContain('3,999');
    expect((toRoman(1.5) as { error: string }).error).toMatch(/whole numbers/);
    expect((fromRoman('IIII') as { error: string }).error).toContain('the standard form is IV');
    expect((fromRoman('IC') as { error: string }).error).toContain('the standard form is XCIX');
    expect((fromRoman('VV') as { error: string }).error).toMatch(/only once/);
    expect((fromRoman('MMMM') as { error: string }).error).toContain('3,999');
    expect((fromRoman('ABC') as { error: string }).error).toContain('“A”');
  });

  it('matches its page', () => {
    expect(answer('roman-numeral-converter', /2026/)).toContain((toRoman(2026) as { roman: string }).roman);
    expect(answer('roman-numeral-converter', /not standard/)).toContain((toRoman(99) as { roman: string }).roman);
  });
});
