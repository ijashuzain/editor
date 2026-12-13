import { describe, expect, it } from 'vitest';
import { AMBIGUOUS, SETS, charsFor, entropyBits, generatePassword, generateSayable, randomBelow, strength } from './password';
import { CATEGORIES, categoryById, convert, formatNumber, parseNumber, unitById } from './units';
import { DEFAULTS, advance, clock, initial, pause, remaining, start } from './pomodoro';
import { EMPTY_FIELDS, makeMatrix, normalizeUrl, payload, qrSvg } from './qr';

describe('password', () => {
  it('stays in range and has no modulo bias', () => {
    const counts = [0, 0, 0];
    for (let i = 0; i < 3000; i++) counts[randomBelow(3)]++;
    for (const c of counts) expect(c).toBeGreaterThan(850);
    // A source that returns values above the limit first is asked again.
    let calls = 0;
    const fake = (out: Uint32Array) => {
      out[0] = calls++ === 0 ? 2 ** 32 - 1 : 7;
      return out;
    };
    expect(randomBelow(10, fake)).toBe(7);
    expect(calls).toBe(2);
  });

  it('uses every chosen set and the asked length', () => {
    for (let i = 0; i < 50; i++) {
      const p = generatePassword({ length: 8, sets: ['lower', 'upper', 'digits', 'symbols'], noAmbiguous: false });
      expect(p).toHaveLength(8);
      expect([...p].some((c) => SETS.lower.includes(c))).toBe(true);
      expect([...p].some((c) => SETS.upper.includes(c))).toBe(true);
      expect([...p].some((c) => SETS.digits.includes(c))).toBe(true);
      expect([...p].some((c) => SETS.symbols.includes(c))).toBe(true);
    }
    expect(generatePassword({ length: 5000, sets: ['lower'], noAmbiguous: false })).toHaveLength(256);
    expect(generatePassword({ length: 10, sets: [], noAmbiguous: false })).toBe('');
  });

  it('leaves out look-alike characters when asked', () => {
    const p = generatePassword({ length: 256, sets: ['lower', 'upper', 'digits'], noAmbiguous: true });
    for (const c of AMBIGUOUS) expect(p.includes(c)).toBe(false);
    expect(charsFor(['digits'], true)[0]).toBe('23456789');
  });

  it('makes sayable passwords in groups', () => {
    const p = generateSayable({ words: 3, separator: '-', capital: true, digit: true });
    expect(p.split('-')).toHaveLength(3);
    expect(/[A-Z]/.test(p)).toBe(true);
    expect(/\d/.test(p)).toBe(true);
  });

  it('rates strength from entropy', () => {
    const bits = entropyBits({ length: 20, sets: ['lower', 'upper', 'digits', 'symbols'], noAmbiguous: false });
    expect(bits).toBeGreaterThan(120);
    expect(strength(bits).level).toBe(4);
    expect(strength(20).level).toBe(0);
  });
});

describe('units', () => {
  const conv = (cat: string, v: number, from: string, to: string) => {
    const c = categoryById(cat);
    return convert(v, unitById(c, from), unitById(c, to));
  };
  it('converts known values', () => {
    expect(conv('length', 1, 'in', 'cm')).toBeCloseTo(2.54, 10);
    expect(conv('length', 1, 'mi', 'km')).toBeCloseTo(1.609344, 10);
    expect(conv('mass', 1, 'kg', 'lb')).toBeCloseTo(2.20462262, 6);
    expect(conv('area', 100, 'cent', 'acre')).toBeCloseTo(1, 10);
    expect(conv('temperature', 100, 'c', 'f')).toBeCloseTo(212, 10);
    expect(conv('temperature', -40, 'f', 'c')).toBeCloseTo(-40, 10);
    expect(conv('temperature', 0, 'k', 'c')).toBeCloseTo(-273.15, 10);
    expect(conv('fuel', 5, 'l100', 'mpg')).toBeCloseTo(47.04, 1);
  });
  it('round-trips every unit', () => {
    for (const c of CATEGORIES)
      for (const u of c.units) expect(convert(convert(3.5, u, c.units[0]), c.units[0], u)).toBeCloseTo(3.5, 8);
  });
  it('formats and reads numbers', () => {
    expect(formatNumber(0.1 + 0.2)).toBe('0.3');
    expect(formatNumber(1234567.5)).toBe('1,234,567.5');
    expect(formatNumber(1e20)).toBe('1e20');
    expect(parseNumber('1,200.5')).toBe(1200.5);
    expect(parseNumber('abc')).toBeNull();
    expect(parseNumber('-3e2')).toBe(-300);
  });
});

describe('pomodoro', () => {
  it('counts down, pauses and resumes', () => {
    let t = start(initial(DEFAULTS), 0);
    expect(remaining(t, 60_000)).toBe(24 * 60_000);
    t = pause(t, 60_000);
    expect(remaining(t, 999_999)).toBe(24 * 60_000);
  });
  it('gives a long break after four focus sessions', () => {
    let t = initial(DEFAULTS);
    const phases: string[] = [];
    for (let i = 0; i < 8; i++) {
      t = advance(t, DEFAULTS, 0);
      phases.push(t.phase);
    }
    expect(phases).toEqual(['short', 'focus', 'short', 'focus', 'short', 'focus', 'long', 'focus']);
    expect(t.endsAt).toBeNull();
    expect(advance(t, { ...DEFAULTS, autoStart: true }, 1000).endsAt).toBe(1000 + 5 * 60_000);
  });
  it('shows the clock', () => {
    expect(clock(25 * 60_000)).toBe('25:00');
    expect(clock(61_001)).toBe('01:02');
    expect(clock(3_600_000 + 5000)).toBe('1:00:05');
  });
});

describe('qr', () => {
  it('builds payloads', () => {
    expect(normalizeUrl('example.com')).toBe('https://example.com');
    expect(payload('wifi', { ...EMPTY_FIELDS, ssid: 'Home;Net', password: 'a:b', security: 'WPA' })).toBe('WIFI:T:WPA;S:Home\\;Net;P:a\\:b;;');
    expect(payload('phone', { ...EMPTY_FIELDS, phone: '+91 98765 43210' })).toMatch(/^tel:\+91/);
    const v = payload('contact', { ...EMPTY_FIELDS, firstName: 'Asha', lastName: 'Rao', org: 'A, B' });
    expect(v).toContain('BEGIN:VCARD\r\nVERSION:3.0');
    expect(v).toContain('ORG:A\\, B');
  });
  it('makes a matrix, and refuses text that is too long', () => {
    const m = makeMatrix('https://editor.is-live.dev', 'M')!;
    expect(m.size).toBeGreaterThanOrEqual(21);
    expect((m.size - 17) % 4).toBe(0);
    expect(makeMatrix('x'.repeat(5000), 'H')).toBeNull();
    expect(makeMatrix('नमस्ते', 'M')).not.toBeNull();
    const svg = qrSvg(m, { fg: '#000000', bg: '#ffffff', margin: 4, rounded: true, logoSize: 20 });
    expect(svg.startsWith('<svg')).toBe(true);
  });
});
