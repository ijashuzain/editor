import { describe, expect, it } from 'vitest';
import * as cd from './countdown';
import * as sw from './stopwatch';
import * as wh from './wheel';
import * as wc from './worldclock';
import * as rec from './recorder';

describe('countdown', () => {
  it('builds lengths from parts and back', () => {
    expect(cd.fromParts(1, 2, 3)).toBe(3723_000);
    expect(cd.fromParts(0, 75, -4)).toBe(59 * 60_000);
    expect(cd.fromParts(NaN, 5, 0)).toBe(300_000);
    expect(cd.toParts(3723_000)).toEqual({ h: 1, m: 2, s: 3 });
  });

  it('runs from the clock, pauses and resets', () => {
    let t = cd.setLength(60_000);
    t = cd.start(t, 1000);
    expect(cd.remaining(t, 31_000)).toBe(30_000);
    t = cd.pause(t, 31_000);
    expect(cd.remaining(t, 999_999)).toBe(30_000);
    t = cd.start(t, 100_000);
    expect(cd.remaining(t, 200_000)).toBe(0);
    expect(cd.reset(t)).toEqual({ total: 60_000, endsAt: null, left: 60_000 });
  });

  it('does not start at zero, and adds time while running', () => {
    expect(cd.start(cd.setLength(0), 5).endsAt).toBeNull();
    let t = cd.start(cd.setLength(60_000), 0);
    t = cd.addTime(t, 60_000, 30_000);
    expect(cd.remaining(t, 30_000)).toBe(90_000);
    expect(t.total).toBe(90_000);
    t = cd.addTime(t, -500_000, 30_000);
    expect(cd.remaining(t, 30_000)).toBe(0);
  });

  it('counts down to a date', () => {
    const now = Date.UTC(2026, 0, 1);
    expect(cd.until(now + 90_061_000, now)).toEqual({ past: false, d: 1, h: 1, m: 1, s: 1 });
    expect(cd.until(now - 5000, now).past).toBe(true);
    const local = new Date(2026, 11, 31, 23, 59).getTime();
    expect(cd.localInputValue(local)).toBe('2026-12-31T23:59');
    expect(cd.parseLocalInput('2026-12-31T23:59')).toBe(local);
    expect(cd.parseLocalInput('nope')).toBeNaN();
  });
});

describe('stopwatch', () => {
  it('counts, stops and carries on', () => {
    let s = sw.start(sw.fresh(), 1000);
    expect(sw.elapsed(s, 3500)).toBe(2500);
    s = sw.stop(s, 3500);
    expect(sw.elapsed(s, 99_000)).toBe(2500);
    s = sw.start(s, 10_000);
    expect(sw.elapsed(s, 11_000)).toBe(3500);
  });

  it('records laps and marks the fastest and slowest', () => {
    let s = sw.start(sw.fresh(), 0);
    s = sw.lap(s, 10_000);
    s = sw.lap(s, 15_000);
    s = sw.lap(s, 27_000);
    const rows = sw.lapRows(s.laps);
    expect(rows.map((r) => r.split)).toEqual([12_000, 5000, 10_000]);
    expect(rows.find((r) => r.best)?.n).toBe(2);
    expect(rows.find((r) => r.worst)?.n).toBe(3);
    expect(sw.lap(sw.stop(s, 30_000), 40_000).laps).toHaveLength(3);
    expect(sw.lapsCsv(s.laps)).toBe('Lap,Lap time,Total time\n1,00:10.00,00:10.00\n2,00:05.00,00:15.00\n3,00:12.00,00:27.00\n');
  });

  it('formats like a stopwatch', () => {
    expect(sw.watch(0)).toBe('00:00.00');
    expect(sw.watch(61_239)).toBe('01:01.23');
    expect(sw.watch(3_723_450)).toBe('1:02:03.45');
  });
});

describe('wheel', () => {
  it('reads entries', () => {
    expect(wh.parseEntries(' Ann \n\nBo\r\nCy ')).toEqual(['Ann', 'Bo', 'Cy']);
    expect(wh.parseEntries(wh.numbers(300))).toHaveLength(wh.MAX_ENTRIES);
  });

  it('lands on the chosen entry from any start', () => {
    for (const n of [1, 2, 3, 7, 12, 50]) {
      for (const current of [0, 33, 359, 1234.5, -90]) {
        for (let i = 0; i < n; i++) {
          for (const along of [0, 0.5, 1]) {
            const r = wh.targetRotation(current, i, n, 5, along);
            expect(r - current).toBeGreaterThanOrEqual(5 * 360);
            expect(r - current).toBeLessThan(6 * 360);
            expect(wh.entryAt(r, n)).toBe(i);
          }
        }
      }
    }
  });

  it('picks without bias and rejects the top of the range', () => {
    const vals = [0xffffffff, 5];
    const rand = (b: Uint32Array) => ((b[0] = vals.shift()!), b);
    expect(wh.randomIndex(3, rand)).toBe(2);
    expect(wh.randomIndex(1)).toBe(0);
    const counts = [0, 0, 0];
    for (let i = 0; i < 3000; i++) counts[wh.randomIndex(3)]++;
    for (const c of counts) expect(c).toBeGreaterThan(850);
  });

  it('shuffles without losing entries', () => {
    const list = ['a', 'b', 'c', 'd', 'e'];
    expect(wh.shuffle(list).sort()).toEqual(list);
  });

  it('draws slices', () => {
    expect(wh.slicePath(100, 90, 0, 90)).toMatch(/^M 100 100 L 100.000 10.000 A 90 90 0 0 1 190.000 100.000 Z$/);
    expect(wh.slicePath(100, 90, 0, 360)).toContain('A 90 90 0 1 1');
  });
});

describe('world clock', () => {
  const at = Date.UTC(2026, 6, 1, 12, 0); // July: daylight saving in New York and London

  it('works out offsets with daylight saving', () => {
    expect(wc.offsetMinutes('Asia/Kolkata', at)).toBe(330);
    expect(wc.offsetMinutes('America/New_York', at)).toBe(-240);
    expect(wc.offsetMinutes('America/New_York', Date.UTC(2026, 0, 15))).toBe(-300);
    expect(wc.offsetMinutes('UTC', at)).toBe(0);
    expect(wc.offsetLabel(330)).toBe('UTC+5:30');
    expect(wc.offsetLabel(-240)).toBe('UTC−4');
    expect(wc.differenceLabel(330, -240)).toBe('+9h 30m');
    expect(wc.differenceLabel(-240, 330)).toBe('−9h 30m');
    expect(wc.differenceLabel(60, 60)).toBe('Same time');
  });

  it('knows the day and hour', () => {
    const late = Date.UTC(2026, 6, 1, 22, 0);
    expect(wc.dayShift('Asia/Tokyo', 'UTC', late)).toBe(1);
    expect(wc.dayShift('America/Los_Angeles', 'Asia/Tokyo', late)).toBe(-1);
    expect(wc.hourIn('Asia/Kolkata', at)).toBe(17.5);
    expect(wc.dayPart(10)).toBe('work');
    expect(wc.dayPart(19)).toBe('edge');
    expect(wc.dayPart(2)).toBe('night');
  });

  it('names and finds zones', () => {
    expect(wc.cityName('America/Argentina/Buenos_Aires')).toBe('Buenos Aires');
    expect(wc.canonical('Asia/Calcutta')).toBe('Asia/Kolkata');
    expect(wc.isZone('Europe/Paris')).toBe(true);
    expect(wc.isZone('Mars/Olympus')).toBe(false);
    const zones = wc.allZones();
    expect(zones).toContain('Asia/Kolkata');
    expect(wc.searchZones('mumbai', zones)[0]).toEqual({ zone: 'Asia/Kolkata', label: 'Mumbai (Kolkata)' });
    expect(wc.searchZones('tokyo', zones)[0].zone).toBe('Asia/Tokyo');
    expect(wc.searchZones('new y', zones)[0].zone).toBe('America/New_York');
    expect(wc.searchZones('', zones)).toEqual([]);
    for (const z of [...Object.values(wc.ALIASES), ...wc.DEFAULT_ZONES]) expect(wc.isZone(z), z).toBe(true);
  });
});

describe('screen recorder', () => {
  it('picks the best format the browser supports', () => {
    expect(rec.pickMime((t) => t.startsWith('video/webm'))).toBe('video/webm;codecs=vp9,opus');
    expect(rec.pickMime((t) => t === 'video/mp4')).toBe('video/mp4');
    expect(rec.pickMime(() => true, 'webm')).toBe('video/webm;codecs=vp9,opus');
    expect(rec.pickMime(() => false)).toBeNull();
    expect(rec.pickMime(() => {
      throw new Error('x');
    })).toBeNull();
  });

  it('names and sizes files', () => {
    expect(rec.fileName(new Date(2026, 11, 15, 9, 5), 'video/mp4')).toBe('screen-recording-2026-12-15-09-05.mp4');
    expect(rec.extensionFor('video/webm;codecs=vp9')).toBe('webm');
    expect(rec.formatBytes(512)).toBe('512 B');
    expect(rec.formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
    expect(rec.duration(65_000)).toBe('1:05');
    expect(rec.duration(3_725_000)).toBe('1:02:05');
    expect(rec.videoBitrate('standard', 1920, 1080)).toBe(4_147_200);
    expect(rec.videoBitrate('high', 3840, 2160)).toBe(16_000_000);
  });

  it('explains when recording is not possible', () => {
    const ok = { hasDisplayMedia: true, hasRecorder: true, secure: true, mobile: false };
    expect(rec.unsupportedReason(ok)).toBeNull();
    expect(rec.unsupportedReason({ ...ok, hasDisplayMedia: false, mobile: true })).toMatch(/Phones/);
    expect(rec.unsupportedReason({ ...ok, hasDisplayMedia: false })).toMatch(/share its screen/);
    expect(rec.unsupportedReason({ ...ok, secure: false })).toMatch(/https/);
  });
});
