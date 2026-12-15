// Unix timestamps and dates. A number's unit (seconds, milliseconds, micro- or
// nanoseconds) is guessed from how many digits it has, the way most tools do.
// Dates without an offset are read in the chosen time zone.

export type TsUnit = 's' | 'ms' | 'us' | 'ns';

export const UNIT_LABEL: Record<TsUnit, string> = { s: 'seconds', ms: 'milliseconds', us: 'microseconds', ns: 'nanoseconds' };

export interface ParsedTime {
  ms: number;
  /** How the input was read. */
  read: 'number' | 'date';
  unit?: TsUnit;
  /** Extra precision below a millisecond, as digits, for µs and ns input. */
  subMs?: string;
}

export class TimeError extends Error {}

export function guessUnit(digits: string): TsUnit {
  const n = digits.replace(/^-/, '').split('.')[0].replace(/^0+(?=\d)/, '').length;
  if (n <= 11) return 's';
  if (n <= 14) return 'ms';
  if (n <= 17) return 'us';
  return 'ns';
}

const MAX_MS = 8.64e15;

/** Offset of a time zone from UTC at a moment, in minutes (e.g. +330 for India). */
export function zoneOffset(ms: number, timeZone: string): number {
  const f = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const p: Record<string, number> = {};
  for (const part of f.formatToParts(new Date(ms))) if (part.type !== 'literal') p[part.type] = Number(part.value);
  const u = new Date(Date.UTC(2000, p.month - 1, p.day, p.hour, p.minute, p.second));
  u.setUTCFullYear(p.year); // Date.UTC treats years 0–99 as 1900–1999
  const asUtc = u.getTime();
  const floor = ms - (((ms % 1000) + 1000) % 1000);
  return Math.round((asUtc - floor) / 60000);
}

/** A wall-clock time in a zone to UTC milliseconds. */
export function zonedToUtc(y: number, mo: number, d: number, h: number, mi: number, s: number, msPart: number, timeZone: string): number {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s, msPart);
  if (timeZone === 'UTC') return guess;
  let off = zoneOffset(guess, timeZone);
  let t = guess - off * 60000;
  const off2 = zoneOffset(t, timeZone);
  if (off2 !== off) {
    off = off2;
    t = guess - off * 60000;
  }
  return t;
}

const ISO_LOCAL = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?)?$/;

export function parseTime(input: string, timeZone: string, unit?: TsUnit): ParsedTime {
  const s = input.trim();
  if (!s) throw new TimeError('Type a timestamp or a date.');
  if (/^-?\d+(\.\d+)?$/.test(s)) {
    const u = unit ?? guessUnit(s);
    const [whole, frac = ''] = s.split('.');
    let ms: number;
    let subMs: string | undefined;
    if (u === 's') ms = Number(s) * 1000;
    else if (u === 'ms') ms = Number(s);
    else {
      const div = u === 'us' ? 3 : 6;
      const neg = whole.startsWith('-');
      const digits = whole.replace('-', '').padStart(div + 1, '0');
      ms = Number(digits.slice(0, -div)) * (neg ? -1 : 1);
      subMs = digits.slice(-div) + frac;
    }
    if (!Number.isFinite(ms) || Math.abs(ms) > MAX_MS) throw new TimeError('That number is too big to be a date.');
    return { ms: Math.round(ms), read: 'number', unit: u, subMs };
  }
  const m = ISO_LOCAL.exec(s);
  if (m) {
    const [, y, mo, d, h = '0', mi = '0', sec = '0', frac = '0'] = m;
    if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31 || +h > 23 || +mi > 59 || +sec > 59) throw new TimeError('That date has a number out of range.');
    const ms = zonedToUtc(+y, +mo, +d, +h, +mi, +sec, Number(frac.padEnd(3, '0').slice(0, 3)), timeZone);
    const check = new Date(ms + zoneOffset(ms, timeZone) * 60000);
    if (check.getUTCDate() !== +d) throw new TimeError('That day does not exist in that month.');
    return { ms, read: 'date' };
  }
  const ms = Date.parse(s);
  if (Number.isNaN(ms)) throw new TimeError('Could not read that. Try 1734259200, 2026-12-15 10:30 or 2026-12-15T10:30:00Z.');
  return { ms, read: 'date' };
}

const pad = (n: number, w = 2) => String(Math.abs(n)).padStart(w, '0');

export function offsetText(min: number): string {
  return `${min < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(min) / 60))}:${pad(Math.abs(min) % 60)}`;
}

/** ISO 8601 in a zone, with its offset: 2026-12-15T16:00:00+05:30. */
export function isoInZone(ms: number, timeZone: string): string {
  const off = zoneOffset(ms, timeZone);
  const d = new Date(ms + off * 60000);
  const msPart = d.getUTCMilliseconds();
  return (
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}` +
    (msPart ? `.${pad(msPart, 3)}` : '') +
    (off === 0 && timeZone === 'UTC' ? 'Z' : offsetText(off))
  );
}

export function readable(ms: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(ms));
}

/** ISO week number and day of the year, in a zone. */
export function calendarInfo(ms: number, timeZone: string): { week: number; weekYear: number; dayOfYear: number } {
  const d = new Date(ms + zoneOffset(ms, timeZone) * 60000);
  const y = d.getUTCFullYear();
  const day0 = Date.UTC(y, d.getUTCMonth(), d.getUTCDate());
  const dayOfYear = Math.round((day0 - Date.UTC(y, 0, 1)) / 86400000) + 1;
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  const thursday = new Date(day0 + (3 - dow) * 86400000);
  const weekYear = thursday.getUTCFullYear();
  const week = Math.floor((thursday.getTime() - Date.UTC(weekYear, 0, 1)) / 604800000) + 1;
  return { week, weekYear, dayOfYear };
}

export function timeZones(): string[] {
  const list = (Intl as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') ?? [];
  return ['UTC', ...list.filter((z) => z !== 'UTC')];
}

export const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
