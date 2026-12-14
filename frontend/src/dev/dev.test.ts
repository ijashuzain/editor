import { describe, expect, it } from 'vitest';
import { describeJson, errorOffset, formatJson, minifyJson, parseJson } from './json';
import { Base64Error, base64ToBytes, bytesToBase64, decodeText, encodeText, sniff } from './base64';
import { decodeUrl, encodeUrl, parseUrl } from './url';
import { formatUuid, inspectUuid, uuidV4, uuidV7 } from './uuid';
import { contrast, exactName, formats, grade, nearestName, parseColor, toHex } from './color';
import { compile, run, segments } from './regex';

describe('json', () => {
  it('formats, minifies and sorts', () => {
    const r = parseJson('{"b":1,"a":[1,{"d":2,"c":3}]}');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(formatJson(r.value, 2)).toBe('{\n  "b": 1,\n  "a": [\n    1,\n    {\n      "d": 2,\n      "c": 3\n    }\n  ]\n}');
    expect(minifyJson(r.value, true)).toBe('{"a":[1,{"c":3,"d":2}],"b":1}');
    expect(formatJson(r.value, 'tab').split('\n')[1]).toBe('\t"b": 1,');
    expect(describeJson(r.value)).toBe('Valid JSON · object · 4 keys · 3 levels deep');
  });

  it('points at the error', () => {
    const r = parseJson('{\n  "a": 1,\n  "b": ,\n}');
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error.line).toBe(3);
    expect(r.error.column).toBe(8);
    expect(r.error.message).toBe("Unexpected token ','");
    for (const bad of ['{"a":1,}', '[1 2]', '{a:1}', '"x', 'tru', '01', '[1]x', '{"a":"\\u12"}'])
      expect(errorOffset(bad), bad).toBeGreaterThanOrEqual(0);
    for (const good of ['{"a":[1,-2.5e3,true,false,null,"\\u00e9\\n"]}', ' 3 ', '[]', '{}'])
      expect(errorOffset(good), good).toBe(-1);
    expect(parseJson('  ').ok).toBe(false);
  });
});

describe('base64', () => {
  it('round-trips UTF-8 text, standard and URL-safe', () => {
    expect(encodeText('Hello, world')).toBe('SGVsbG8sIHdvcmxk');
    const s = 'കൊച്ചി ✓ 😀';
    expect(decodeText(encodeText(s)).text).toBe(s);
    const safe = encodeText('??>>', true);
    expect(safe).not.toMatch(/[+/=]/);
    expect(decodeText(safe).text).toBe('??>>');
  });

  it('accepts data URLs, spaces and missing padding, and rejects junk', () => {
    expect(decodeText('data:text/plain;base64,SGk=').text).toBe('Hi');
    expect(decodeText('SG\nk').text).toBe('Hi');
    expect(() => base64ToBytes('not base64!')).toThrow(Base64Error);
    expect(() => base64ToBytes('A')).toThrow(Base64Error);
  });

  it('spots binary and file types', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0xff]);
    const d = decodeText(bytesToBase64(png));
    expect(d.binary).toBe(true);
    expect(sniff(d.bytes).ext).toBe('png');
    const big = new Uint8Array(100000).map((_, i) => i % 256);
    expect(base64ToBytes(bytesToBase64(big))).toEqual(big);
  });
});

describe('url', () => {
  it('encodes and decodes in both modes', () => {
    expect(encodeUrl('a b&c=d/é', 'component')).toBe('a%20b%26c%3Dd%2F%C3%A9');
    expect(encodeUrl('https://x.dev/a b?q=1&r=é', 'uri')).toBe('https://x.dev/a%20b?q=1&r=%C3%A9');
    expect(encodeUrl('a b', 'component', true)).toBe('a+b');
    expect(decodeUrl('a+b%20c', 'component', true)).toBe('a b c');
    expect(() => decodeUrl('100%', 'component')).toThrow(/two hex digits/);
    expect(() => decodeUrl('%C3', 'component')).toThrow(/UTF-8/);
  });

  it('breaks a URL into parts', () => {
    const p = parseUrl('https://user@example.com:8080/a%20b/c?x=1&y=hello%20world#top');
    expect(p).toMatchObject({ protocol: 'https', username: 'user', host: 'example.com', port: '8080', path: '/a b/c', hash: 'top' });
    expect(p!.params).toEqual([['x', '1'], ['y', 'hello world']]);
    expect(parseUrl('just text')).toBeNull();
  });
});

describe('uuid', () => {
  it('makes valid v4 and v7', () => {
    const v4 = uuidV4();
    expect(v4).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    const t = Date.UTC(2026, 11, 13, 12, 0, 0);
    const v7 = uuidV7(t);
    expect(v7).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(inspectUuid(v7)!.time!.getTime()).toBe(t);
    const many = Array.from({ length: 50 }, () => uuidV7(t + 1));
    expect([...many].sort()).toEqual(many);
    expect(new Set(many).size).toBe(50);
  });

  it('formats and inspects', () => {
    const u = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';
    expect(formatUuid(u, { upper: true, hyphens: false, braces: true })).toBe('{6BA7B8109DAD11D180B400C04FD430C8}');
    const i = inspectUuid('{6BA7B8109DAD11D180B400C04FD430C8}')!;
    expect(i.version).toBe(1);
    expect(i.variant).toBe('RFC 9562');
    expect(i.time!.getUTCFullYear()).toBe(1998);
    expect(inspectUuid('urn:uuid:00000000-0000-0000-0000-000000000000')!.variant).toBe('Nil');
    expect(inspectUuid('not-a-uuid')).toBeNull();
  });
});

describe('color', () => {
  const val = (input: string, id: string) => formats(parseColor(input)!).find((f) => f.id === id)!.value;

  it('reads every format to the same color', () => {
    const want = { r: 35, g: 131, b: 226, a: 1 };
    for (const s of ['#2383e2', '2383E2', 'rgb(35, 131, 226)', 'rgb(35 131 226)', '35, 131, 226', 'hsl(210 76% 51.2%)', 'hsv(210 84.5% 88.6%)', 'cmyk(84.5% 42% 0% 11.4%)'])
    {
      const c = parseColor(s)!;
      expect(c, s).not.toBeNull();
      for (const k of ['r', 'g', 'b'] as const) expect(Math.abs(c[k] - want[k]), `${s} ${k}`).toBeLessThanOrEqual(1);
    }
    expect(parseColor('rebeccapurple')).toEqual({ r: 102, g: 51, b: 153, a: 1 });
    expect(parseColor('#f008')).toEqual({ r: 255, g: 0, b: 0, a: 0.533 });
    expect(parseColor('rgb(255 0 0 / 50%)')!.a).toBe(0.5);
    expect(parseColor('hwb(0 0% 0%)')).toEqual({ r: 255, g: 0, b: 0, a: 1 });
    expect(parseColor('oklch(62.8% 0.258 29.2)')).toMatchObject({ r: 255, g: 0, b: 0 });
    expect(parseColor('nope')).toBeNull();
    expect(parseColor('rgb(1,2)')).toBeNull();
  });

  it('writes every format', () => {
    expect(val('red', 'hex')).toBe('#ff0000');
    expect(val('red', 'hsl')).toBe('hsl(0 100% 50%)');
    expect(val('red', 'cmyk')).toBe('cmyk(0% 100% 100% 0%)');
    expect(val('red', 'oklch')).toBe('oklch(62.8% 0.258 29.2)');
    expect(val('rgb(0 0 255 / 0.5)', 'rgb-legacy')).toBe('rgba(0, 0, 255, 0.5)');
    expect(toHex(parseColor('#ff000080')!)).toBe('#ff000080');
    expect(exactName(parseColor('#ff0000')!)).toBe('red');
    expect(nearestName(parseColor('#fe0101')!)).toBe('red');
  });

  it('measures contrast like WCAG', () => {
    expect(contrast(parseColor('#000')!, parseColor('#fff')!)).toBeCloseTo(21, 1);
    expect(contrast(parseColor('#777')!, parseColor('#fff')!)).toBeCloseTo(4.48, 1);
    expect(grade(4.6)).toBe('AA');
    expect(grade(2)).toBe('Fail');
  });
});

describe('regex', () => {
  it('compiles patterns and /literals/, and explains errors', () => {
    const c = compile('/a(b)/i', 'g');
    expect('re' in c && c.re.flags).toBe('gi');
    expect('error' in compile('a(', '')).toBe(true);
  });

  it('finds matches with groups and replaces', () => {
    const c = compile('(?<y>\\d{4})-(\\d\\d)', 'g');
    if (!('re' in c)) throw new Error('bad');
    const r = run(c.re, 'from 2025-01 to 2026-12', '$2/$<y>');
    expect(r.matches.map((m) => m.text)).toEqual(['2025-01', '2026-12']);
    expect(r.matches[1].named.y).toBe('2026');
    expect(r.matches[0].groups).toEqual(['2025', '01']);
    expect(r.replaced).toBe('from 01/2025 to 12/2026');
    expect(segments('from 2025-01 to', r.matches.slice(0, 1))).toEqual([{ text: 'from ' }, { text: '2025-01', match: 0 }, { text: ' to' }]);
  });

  it('does not loop on empty matches and finds only the first without g', () => {
    const c = compile('x*', 'g');
    if (!('re' in c)) throw new Error('bad');
    expect(run(c.re, 'abc').matches.length).toBe(4);
    const one = compile('\\d', '');
    if (!('re' in one)) throw new Error('bad');
    expect(run(one.re, '1 2 3').matches.length).toBe(1);
  });
});
