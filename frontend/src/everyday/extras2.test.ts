import { describe, expect, it } from 'vitest';
import * as bc from './barcode';
import * as qs from './qrscan';
import * as sg from './signature';
import * as ty from './typing';
import * as sp from './speech';
import { makeMatrix } from './qr';

describe('barcode values', () => {
  it('works out GS1 check digits', () => {
    expect(bc.gs1CheckDigit('590123412345')).toBe(7); // EAN-13 5901234123457
    expect(bc.gs1CheckDigit('03600029145')).toBe(2); // UPC-A 036000291452
    expect(bc.gs1CheckDigit('9638507')).toBe(4); // EAN-8 96385074
    expect(bc.gs1CheckDigit('1540014128876')).toBe(3); // ITF-14 15400141288763
  });

  it('adds a missing check digit and checks a typed one', () => {
    expect(bc.checkValue('EAN13', '590123412345')).toEqual({ ok: true, value: '5901234123457', note: 'Check digit 7 added.' });
    expect(bc.checkValue('EAN13', '5901234123457')).toEqual({ ok: true, value: '5901234123457' });
    expect(bc.checkValue('EAN13', '590 1234 12345 8')).toMatchObject({ ok: false, error: expect.stringMatching(/should be 7/) });
    expect(bc.checkValue('UPC', '03600029145')).toMatchObject({ ok: true, value: '036000291452' });
    expect(bc.checkValue('EAN8', '12345')).toMatchObject({ ok: false, error: expect.stringMatching(/7 digits.*This has 5/) });
    expect(bc.checkValue('ITF14', 'abc')).toMatchObject({ ok: false, error: 'ITF-14 holds digits only.' });
  });

  it('checks the characters each format can hold', () => {
    expect(bc.checkValue('CODE128', 'Hello-123 #')).toEqual({ ok: true, value: 'Hello-123 #' });
    expect(bc.checkValue('CODE128', 'café')).toMatchObject({ ok: false, error: expect.stringContaining('é') });
    expect(bc.checkValue('CODE128', '   ')).toMatchObject({ ok: false });
    expect(bc.checkValue('CODE39', 'abc-1')).toEqual({ ok: true, value: 'ABC-1', note: 'Small letters turned into capitals.' });
    expect(bc.checkValue('CODE39', 'A_B')).toMatchObject({ ok: false, error: expect.stringContaining('“_”') });
    expect(bc.checkValue('codabar', '40156')).toEqual({ ok: true, value: 'A40156A', note: 'Start and stop letters A added.' });
    expect(bc.checkValue('codabar', 'B12-34D')).toEqual({ ok: true, value: 'B12-34D', note: undefined });
    expect(bc.checkValue('codabar', 'AB')).toMatchObject({ ok: false });
  });

  it('accepts every example shown on the page', () => {
    for (const f of bc.FORMATS) expect(bc.checkValue(f.id, f.example).ok, f.id).toBe(true);
  });

  it('names files safely', () => {
    expect(bc.fileName('EAN13', '5901234123457')).toBe('barcode-ean13-5901234123457');
    expect(bc.fileName('CODE128', '../a b/<c>')).toBe('barcode-code128-a-b-c');
  });
});

describe('QR scanner', () => {
  it('reads a QR code from pixels, dark on light and light on dark', () => {
    const text = 'https://editor.is-live.dev/qr-code-scanner';
    const m = makeMatrix(text, 'M')!;
    const px = 6;
    const quiet = 4;
    const n = (m.size + quiet * 2) * px;
    for (const invert of [false, true]) {
      const data = new Uint8ClampedArray(n * n * 4);
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const r = Math.floor(y / px) - quiet;
          const c = Math.floor(x / px) - quiet;
          const dark = r >= 0 && c >= 0 && r < m.size && c < m.size && m.dark(r, c);
          const v = dark !== invert ? 0 : 255;
          const i = (y * n + x) * 4;
          data[i] = data[i + 1] = data[i + 2] = v;
          data[i + 3] = 255;
        }
      expect(qs.decodePixels(data, n, n)).toBe(text);
    }
    expect(qs.decodePixels(new Uint8ClampedArray(40 * 40 * 4).fill(255), 40, 40)).toBeNull();
  });

  it('tries smaller sizes for big photos', () => {
    expect(qs.decodeSizes(4000, 3000)).toEqual([1600, 1000, 640, 400]);
    expect(qs.decodeSizes(800, 600)).toEqual([800, 640, 400]);
    expect(qs.decodeSizes(200, 100)).toEqual([200]);
  });

  it('says what a code holds', () => {
    expect(qs.describe('https://example.com/a?b=1')).toEqual({ kind: 'url', label: 'Link', fields: [['Address', 'https://example.com/a?b=1']], href: 'https://example.com/a?b=1' });
    expect(qs.describe('www.example.com').href).toBe('https://www.example.com');
    expect(qs.describe('WIFI:T:WPA;S:Home \\;Net;P:pa\\:ss;H:true;;')).toMatchObject({
      kind: 'wifi',
      fields: [['Network', 'Home ;Net'], ['Security', 'WPA'], ['Password', 'pa:ss'], ['Hidden', 'Yes']],
    });
    expect(qs.describe('WIFI:S:Cafe;T:nopass;;').fields).toEqual([['Network', 'Cafe'], ['Security', 'None']]);
    expect(qs.describe('mailto:a@b.com?subject=Hi%20there&body=Yes')).toMatchObject({ kind: 'email', fields: [['To', 'a@b.com'], ['Subject', 'Hi there'], ['Message', 'Yes']] });
    expect(qs.describe('tel:+91 98765 43210')).toMatchObject({ kind: 'phone', href: 'tel:+919876543210' });
    expect(qs.describe('SMSTO:+15551234:See you at 6')).toMatchObject({ kind: 'sms', fields: [['Number', '+15551234'], ['Message', 'See you at 6']] });
    expect(qs.describe('geo:9.9312,76.2673')).toMatchObject({ kind: 'geo', fields: [['Latitude', '9.9312'], ['Longitude', '76.2673']] });
    expect(qs.describe('just some text')).toEqual({ kind: 'text', label: 'Text', fields: [['Text', 'just some text']], href: undefined });
  });

  it('reads contact cards', () => {
    const v = 'BEGIN:VCARD\nVERSION:3.0\nN:Rao;Asha\nFN:Asha Rao\nORG:Vexel\nTEL;TYPE=CELL:+911234\nEMAIL:asha@example.com\nADR:;;1 Main St;Kochi;;682001;India\nEND:VCARD';
    expect(qs.describe(v)).toMatchObject({
      kind: 'contact',
      fields: [['Name', 'Asha Rao'], ['Company', 'Vexel'], ['Phone', '+911234'], ['Email', 'asha@example.com'], ['Address', '1 Main St, Kochi, 682001, India']],
    });
    expect(qs.describe('MECARD:N:Rao,Asha;TEL:123;;').fields).toEqual([['Name', 'Asha Rao'], ['Phone', '123']]);
  });

  it('never offers a script link as a button', () => {
    expect(qs.describe('javascript:alert(1)').href).toBeUndefined();
    expect(qs.describe('data:text/html,<b>x</b>').href).toBeUndefined();
  });
});

describe('signature cropping', () => {
  it('finds the ink in pixels and grows the box inside the canvas', () => {
    const w = 10;
    const h = 8;
    const data = new Uint8ClampedArray(w * h * 4);
    const ink = (x: number, y: number) => (data[(y * w + x) * 4 + 3] = 255);
    ink(3, 2);
    ink(6, 5);
    expect(sg.inkBounds(data, w, h)).toEqual({ x: 3, y: 2, w: 4, h: 4 });
    expect(sg.pad({ x: 3, y: 2, w: 4, h: 4 }, 3, w, h)).toEqual({ x: 0, y: 0, w: 10, h: 8 });
    expect(sg.inkBounds(new Uint8ClampedArray(16), 2, 2)).toBeNull();
  });

  it('crops an SVG to the strokes', () => {
    const box = sg.pointBounds([{ points: [{ x: 10, y: 20 }, { x: 110, y: 60 }] }], 4)!;
    expect(box).toEqual({ x: 6, y: 16, w: 108, h: 48 });
    expect(sg.pointBounds([], 2)).toBeNull();
    const svg = sg.cropSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 240" width="600" height="240"><path d="M0 0"/></svg>', box);
    expect(svg).toBe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 16 108 48" width="108" height="48"><path d="M0 0"/></svg>');
  });
});

describe('typing test', () => {
  it('builds text from every passage before repeating one', () => {
    let seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const text = ty.buildText(rand, ty.PASSAGES, ty.PASSAGES.length);
    for (const p of ty.PASSAGES) expect(text).toContain(p);
    expect(ty.buildText(rand, ['a', 'b'], 3).split(' ')).toHaveLength(3);
  });

  it('marks each character', () => {
    expect(ty.charStates('abc', 'aX')).toEqual(['correct', 'wrong', 'pending']);
  });

  it('scores speed with five characters to a word', () => {
    // 250 correct characters in one minute is 50 WPM.
    const target = 'x'.repeat(300);
    const s = ty.score(target, 'x'.repeat(250), 60_000, 260, 10);
    expect(s.wpm).toBe(50);
    expect(s.raw).toBe(50);
    expect(s.accuracy).toBe(96.2);
    // Mistakes left in lower speed but not raw speed.
    const t = ty.score('hello world', 'hallo world', 30_000, 11, 1);
    expect(t).toEqual({ wpm: 4, raw: 4, accuracy: 90.9, correct: 10, wrong: 1 });
    expect(ty.score('abc', '', 0, 0, 0)).toEqual({ wpm: 0, raw: 0, accuracy: 100, correct: 0, wrong: 0 });
  });

  it('names speed bands', () => {
    expect(ty.band(20)).toBe('Getting started');
    expect(ty.band(40)).toBe('Average');
    expect(ty.band(120)).toBe('Expert');
  });
});

describe('text to speech', () => {
  it('splits text at sentences and keeps where each piece starts', () => {
    const text = 'Hello there. How are you?\nFine!';
    const parts = sp.splitText(text);
    expect(parts.map((p) => p.text)).toEqual(['Hello there.', 'How are you?', 'Fine!']);
    for (const p of parts) expect(text.slice(p.start, p.start + p.text.length)).toBe(p.text);
  });

  it('cuts long sentences at commas, then spaces, under the limit', () => {
    const long = `${'word '.repeat(30)}and, ${'more '.repeat(30)}end.`;
    const parts = sp.splitText(long, 100);
    expect(parts.length).toBeGreaterThan(2);
    for (const p of parts) {
      expect(p.text.length).toBeLessThanOrEqual(100);
      expect(long.slice(p.start, p.start + p.text.length)).toBe(p.text);
    }
    expect(parts.map((p) => p.text).join(' ').replace(/\s+/g, ' ')).toBe(long.trim().replace(/\s+/g, ' '));
    expect(sp.splitText('   ')).toEqual([]);
    expect(sp.splitText('x'.repeat(250), 100).map((p) => p.text.length)).toEqual([100, 100, 50]);
  });

  it('groups voices with the visitor’s language first', () => {
    const voices = [
      { name: 'Hindi', lang: 'hi-IN' },
      { name: 'Zed', lang: 'en-GB' },
      { name: 'Amy', lang: 'en-US', default: true },
      { name: 'Ann', lang: 'en-US' },
    ];
    const groups = sp.groupVoices(voices, 'en-US');
    expect(groups.map((g) => g.lang)).toEqual(['en-US', 'en-GB', 'hi-IN']);
    expect(groups[0].voices.map((v) => v.name)).toEqual(['Amy', 'Ann']);
    expect(sp.pickVoice(voices, 'en-US')?.name).toBe('Amy');
    expect(sp.pickVoice(voices, 'hi-IN')?.name).toBe('Hindi');
    expect(sp.pickVoice(voices, 'fr-FR')?.name).toBe('Amy');
    expect(sp.pickVoice([], 'en')).toBeUndefined();
    // A voice on the device comes before an online one in the same language.
    const mixed = [
      { name: 'Google US English', lang: 'en-US', localService: false },
      { name: 'Local GB', lang: 'en-GB', localService: true },
      { name: 'Local US', lang: 'en-US', localService: true },
    ];
    expect(sp.pickVoice(mixed, 'en-US')?.name).toBe('Local US');
    expect(sp.pickVoice(mixed.slice(0, 2), 'en-US')?.name).toBe('Google US English');
    expect(sp.pickVoice(mixed.slice(0, 2), 'en-IN')?.name).toBe('Local GB');
  });

  it('estimates reading time', () => {
    expect(sp.readingSeconds('word '.repeat(150))).toBe(60);
    expect(sp.readingSeconds('word '.repeat(150), 2)).toBe(30);
    expect(sp.readingSeconds('')).toBe(0);
  });
});
