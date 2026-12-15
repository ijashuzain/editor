import { describe, expect, it } from 'vitest';
import { JwtError, cleanToken, decodeJwt, relative } from './jwt';
import { crc32, digest, hmac, md5, sameHash, toBase64, toHex } from './hash';
import { calendarInfo, guessUnit, isoInZone, parseTime, zoneOffset } from './timestamp';
import { CronError, describe as describeCron, nextRuns, parseCron } from './cron';
import { csvToJson, guessDelimiter, inferValue, jsonToCsv, parseCsv, uniqueHeaders } from './csv';
import { formatSql, minifySql } from './sql';

const enc = (s: string) => new TextEncoder().encode(s);
const b64url = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

describe('jwt', () => {
  const token = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ sub: '42', name: 'Asha', iat: 1765000000, exp: 1765003600 })}.c2lnbmF0dXJl`;

  it('decodes header, payload and times', () => {
    const d = decodeJwt(`Bearer ${token}`, 1765001000 * 1000);
    expect(d.header).toEqual({ alg: 'HS256', typ: 'JWT' });
    expect(d.payload).toMatchObject({ sub: '42', name: 'Asha' });
    expect(d.times.map((t) => t.claim)).toEqual(['iat', 'exp']);
    expect(d.status).toBe('valid');
    expect(decodeJwt(token, 1765003600 * 1000).status).toBe('expired');
  });

  it('reads UTF-8 claims and JWE headers', () => {
    const t = `${b64url({ alg: 'none' })}.${btoa(String.fromCharCode(...enc(JSON.stringify({ name: 'José 😀' })))).replace(/=+$/, '')}.`;
    expect((decodeJwt(t).payload as { name: string }).name).toBe('José 😀');
    const jwe = decodeJwt(`${b64url({ alg: 'RSA-OAEP', enc: 'A256GCM' })}.a.b.c.d`);
    expect(jwe.encrypted).toBe(true);
  });

  it('explains broken tokens', () => {
    expect(() => decodeJwt('abc')).toThrow(/three parts/);
    expect(() => decodeJwt('YWJj.YWJj.x')).toThrow(JwtError);
    expect(cleanToken('Authorization: Bearer  a.b.c ')).toBe('a.b.c');
  });

  it('says how long ago', () => {
    expect(relative(10_000 + 3 * 3600000, 10_000)).toBe('in 3 hours');
    expect(relative(0, 90_000)).toBe('2 minutes ago');
  });
});

describe('hash', () => {
  it('matches known MD5, SHA and CRC-32 values', async () => {
    expect(toHex(md5(enc('')))).toBe('d41d8cd98f00b204e9800998ecf8427e');
    expect(toHex(md5(enc('The quick brown fox jumps over the lazy dog')))).toBe('9e107d9d372bb6826bd81d3542a419d6');
    expect(toHex(md5(enc('a'.repeat(1000))))).toBe('cabe45dcc9ae5b66ba86600cca6b8ba8');
    expect(toHex(await digest('sha256', enc('abc')))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(toHex(await digest('sha1', enc('abc')))).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
    expect(toHex(crc32(enc('123456789')))).toBe('cbf43926');
  });

  it('makes HMACs and compares pasted hashes', async () => {
    const h = await hmac('sha256', enc('key'), enc('The quick brown fox jumps over the lazy dog'));
    expect(toHex(h)).toBe('f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8');
    expect(sameHash(' 0xF7BC83F430538424B13298E6AA6FB143EF4D59A14946175997479DBC2D1A3CD8', toHex(h), toBase64(h))).toBe(true);
    expect(sameHash('nope', toHex(h), toBase64(h))).toBe(false);
  });
});

describe('timestamp', () => {
  it('guesses units from digits', () => {
    expect(guessUnit('1734259200')).toBe('s');
    expect(guessUnit('1734259200123')).toBe('ms');
    expect(guessUnit('1734259200123456')).toBe('us');
    expect(guessUnit('1734259200123456789')).toBe('ns');
  });

  it('reads numbers and dates in a zone', () => {
    expect(parseTime('1734259200', 'UTC').ms).toBe(1734259200000);
    const ns = parseTime('1734259200123456789', 'UTC');
    expect(ns.ms).toBe(1734259200123);
    expect(ns.subMs).toBe('456789');
    expect(parseTime('2024-12-15 16:00', 'Asia/Kolkata').ms).toBe(Date.UTC(2024, 11, 15, 10, 30));
    expect(parseTime('2024-12-15T10:30:00Z', 'Asia/Kolkata').ms).toBe(Date.UTC(2024, 11, 15, 10, 30));
    expect(() => parseTime('2024-02-30', 'UTC')).toThrow(/does not exist/);
    expect(() => parseTime('soon', 'UTC')).toThrow();
  });

  it('formats with offsets and handles summer time', () => {
    expect(zoneOffset(Date.UTC(2024, 6, 1), 'Europe/London')).toBe(60);
    expect(isoInZone(Date.UTC(2024, 11, 15, 10, 30), 'Asia/Kolkata')).toBe('2024-12-15T16:00:00+05:30');
    expect(isoInZone(Date.UTC(2024, 11, 15, 10, 30), 'UTC')).toBe('2024-12-15T10:30:00Z');
    expect(parseTime('2024-07-01 12:00', 'America/New_York').ms).toBe(Date.UTC(2024, 6, 1, 16));
    expect(calendarInfo(Date.UTC(2024, 11, 30), 'UTC')).toEqual({ week: 1, weekYear: 2025, dayOfYear: 365 });
  });
});

describe('cron', () => {
  const say = (e: string) => describeCron(parseCron(e));

  it('explains common schedules', () => {
    expect(say('* * * * *')).toBe('Every minute.');
    expect(say('*/15 * * * *')).toBe('Every 15 minutes.');
    expect(say('0 9 * * 1-5')).toBe('At 09:00, on weekdays.');
    expect(say('30 8,17 * * *')).toBe('At 08:30 and 17:30.');
    expect(say('0 0 1 * *')).toBe('At 00:00, on day 1 of the month.');
    expect(say('0 0 1,15 * *')).toBe('At 00:00, on days 1 and 15 of the month.');
    expect(say('*/10 9-17 * * MON-FRI')).toBe('Every 10 minutes, from 09:00 to 17:59, on weekdays.');
    expect(say('0 */2 * * *')).toBe('At minute 0 past every 2nd hour.');
    expect(say('0 0 * JAN,JUL SUN')).toBe('At 00:00, on Sunday, in January and July.');
    expect(say('5 4 13 * 5')).toBe('At 04:05, on day 13 of the month or on Friday.');
    expect(say('@daily')).toBe('At 00:00.');
  });

  it('reports mistakes', () => {
    expect(() => parseCron('60 * * * *')).toThrow(/Minute must be from 0 to 59/);
    expect(() => parseCron('0 0 * *')).toThrow(/5 fields/);
    expect(() => parseCron('0 0 12 * * ?')).toThrow(/Quartz/);
    expect(() => parseCron('0 0 L * *')).toThrow(/Quartz/);
    expect(() => parseCron('0 5-1 * * *')).toThrow(/backwards/);
    expect(() => parseCron('@reboot')).toThrow(CronError);
  });

  it('lists the next runs', () => {
    const from = Date.UTC(2026, 11, 15, 8, 30); // Tuesday
    expect(nextRuns(parseCron('0 9 * * 1-5'), 3, from).map((t) => new Date(t).toISOString())).toEqual([
      '2026-12-15T09:00:00.000Z',
      '2026-12-16T09:00:00.000Z',
      '2026-12-17T09:00:00.000Z',
    ]);
    expect(nextRuns(parseCron('0 9 * * *'), 1, from, 'Asia/Kolkata')[0]).toBe(Date.UTC(2026, 11, 16, 3, 30));
    expect(nextRuns(parseCron('0 0 29 2 *'), 1, from).map((t) => new Date(t).toISOString())).toEqual(['2028-02-29T00:00:00.000Z']);
    expect(nextRuns(parseCron('0 0 13 * 5'), 2, from).map((t) => new Date(t).toISOString().slice(0, 10))).toEqual(['2026-12-18', '2026-12-25']);
    expect(nextRuns(parseCron('0 0 * * 7'), 1, from).map((t) => new Date(t).getUTCDay())).toEqual([0]);
  });
});

describe('csv', () => {
  it('reads quoted fields and guesses delimiters', () => {
    const text = '﻿name;note;age\r\n"Doe; Jane";"said ""hi""\nthen left";031\r\n\r\nAsha;;31\n';
    expect(guessDelimiter(text)).toBe(';');
    const rows = parseCsv(text, ';');
    expect(rows).toEqual([['name', 'note', 'age'], ['Doe; Jane', 'said "hi"\nthen left', '031'], ['Asha', '', '31']]);
    expect(csvToJson(rows, { header: true, types: true, trim: true, shape: 'objects' })).toEqual([
      { name: 'Doe; Jane', note: 'said "hi"\nthen left', age: '031' },
      { name: 'Asha', note: null, age: 31 },
    ]);
    expect(guessDelimiter('a\tb\tc\n1\t2\t3')).toBe('\t');
    expect(() => parseCsv('"open', ',')).toThrow(/never closed/);
  });

  it('infers types carefully and names columns', () => {
    expect([inferValue('42'), inferValue('-3.5'), inferValue('007'), inferValue('TRUE'), inferValue('12345678901234567890')]).toEqual([42, -3.5, '007', true, '12345678901234567890']);
    expect(uniqueHeaders(['', 'name', 'name'])).toEqual(['column_1', 'name', 'name_2']);
  });

  it('writes JSON back to CSV', () => {
    expect(jsonToCsv([{ a: 1, b: 'x,y' }, { b: 'say "hi"', c: { d: 1 } }])).toBe('a,b,c\r\n1,"x,y",\r\n,"say ""hi""","{""d"":1}"');
    expect(jsonToCsv([[1, 2], [3, null]], ';')).toBe('1;2\r\n3;');
    expect(() => jsonToCsv(5)).toThrow();
  });
});

describe('sql', () => {
  it('formats with the chosen dialect and case', async () => {
    const out = await formatSql('select a, b from t where x = 1', { dialect: 'postgresql', indent: 2, keywordCase: 'upper' });
    expect(out).toBe('SELECT\n  a,\n  b\nFROM\n  t\nWHERE\n  x = 1');
  });

  it('minifies without touching strings', () => {
    const sql = "SELECT a,\n  b -- the b column\nFROM t\nWHERE s = 'two  spaces -- not a comment' /* note */\n  AND [my col] = 1 ;";
    expect(minifySql(sql)).toBe("SELECT a,b FROM t WHERE s = 'two  spaces -- not a comment' AND [my col] = 1;");
    expect(minifySql(sql, true)).toBe("SELECT a,b /* the b column */ FROM t WHERE s = 'two  spaces -- not a comment' /* note */ AND [my col] = 1;");
    expect(minifySql('select 1 # note\n, 2', false, true)).toBe('select 1,2');
    expect(minifySql('select $$ a  b $$, $1')).toBe('select $$ a  b $$,$1');
  });
});
