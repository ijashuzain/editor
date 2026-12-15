// Standard five-field cron (minute hour day-of-month month day-of-week), as read
// by Vixie cron, cronie, crontab on Linux and macOS, GitHub Actions and most job
// schedulers. Reads names (JAN, MON), lists, ranges, steps and the @daily-style
// shortcuts, explains an expression in plain English and lists its next runs.

import { zonedToUtc, zoneOffset } from './timestamp';

export type FieldId = 'minute' | 'hour' | 'dom' | 'month' | 'dow';

interface FieldSpec {
  id: FieldId;
  label: string;
  min: number;
  max: number;
  names?: string[];
}

export const FIELDS: FieldSpec[] = [
  { id: 'minute', label: 'Minute', min: 0, max: 59 },
  { id: 'hour', label: 'Hour', min: 0, max: 23 },
  { id: 'dom', label: 'Day of month', min: 1, max: 31 },
  { id: 'month', label: 'Month', min: 1, max: 12, names: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] },
  { id: 'dow', label: 'Day of week', min: 0, max: 7, names: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] },
];

export const MACROS: Record<string, string> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** One comma-separated piece of a field: a single value, a range, or a step. */
interface Part {
  /** '*' or a start value. */
  from: number | '*';
  to?: number;
  step?: number;
}

export interface CronField {
  raw: string;
  parts: Part[];
  /** Allowed values, by index (dow folded so 7 is Sunday = 0). */
  allowed: boolean[];
  /** True when the field starts with * (Vixie cron's rule for day matching). */
  star: boolean;
}

export interface Cron {
  expression: string;
  fields: Record<FieldId, CronField>;
  macro?: string;
}

export class CronError extends Error {
  constructor(message: string, readonly field?: FieldId) {
    super(message);
  }
}

function value(text: string, spec: FieldSpec): number {
  const t = text.toUpperCase();
  if (spec.names) {
    const i = spec.names.indexOf(t);
    if (i >= 0) return spec.id === 'month' ? i + 1 : i;
  }
  if (!/^\d+$/.test(t)) throw new CronError(`${spec.label}: “${text}” is not a number${spec.names ? ' or a name such as ' + spec.names[1] : ''}.`, spec.id);
  const n = Number(t);
  if (n < spec.min || n > spec.max) throw new CronError(`${spec.label} must be from ${spec.min} to ${spec.max}; “${text}” is out of range.`, spec.id);
  return n;
}

function parseField(raw: string, spec: FieldSpec): CronField {
  if (!raw) throw new CronError(`${spec.label} is missing.`, spec.id);
  if (/[LW#]/i.test(raw.replace(/[A-Z]{3}/gi, (m) => (spec.names?.includes(m.toUpperCase()) ? '' : m))))
    throw new CronError(`${spec.label}: L, W and # are Quartz extensions that standard cron does not read.`, spec.id);
  const size = spec.id === 'dow' ? 7 : spec.max + 1;
  const allowed = new Array<boolean>(size).fill(false);
  const parts: Part[] = [];
  for (const piece of raw.split(',')) {
    if (!piece) throw new CronError(`${spec.label} has an empty item between commas.`, spec.id);
    const m = /^([^/]+)(?:\/(\d+))?$/.exec(piece);
    if (!m) throw new CronError(`${spec.label}: could not read “${piece}”.`, spec.id);
    const [, range, stepText] = m;
    const step = stepText === undefined ? undefined : Number(stepText);
    if (step !== undefined && (step < 1 || step > spec.max)) throw new CronError(`${spec.label}: the step /${stepText} must be from 1 to ${spec.max}.`, spec.id);
    let from: number, to: number;
    let part: Part;
    if (range === '*' || range === '?') {
      from = spec.min;
      to = spec.id === 'dow' ? 6 : spec.max;
      part = { from: '*', step };
    } else if (range.includes('-')) {
      const [a, b, extra] = range.split('-');
      if (extra !== undefined) throw new CronError(`${spec.label}: could not read “${piece}”.`, spec.id);
      from = value(a, spec);
      to = value(b, spec);
      if (spec.id === 'dow' && to === 7) to = 7;
      if (to < from) throw new CronError(`${spec.label}: the range ${range} goes backwards.`, spec.id);
      part = { from, to, step };
    } else {
      from = value(range, spec);
      to = step !== undefined ? (spec.id === 'dow' ? 6 : spec.max) : from;
      part = { from, step, to: step !== undefined ? to : undefined };
    }
    for (let v = from; v <= to; v += step ?? 1) allowed[spec.id === 'dow' ? v % 7 : v] = true;
    parts.push(part);
  }
  return { raw, parts, allowed, star: raw.startsWith('*') || raw.startsWith('?') };
}

export function parseCron(input: string): Cron {
  const text = input.trim().replace(/\s+/g, ' ');
  if (!text) throw new CronError('Type a cron expression, such as 0 9 * * 1-5.');
  let expr = text;
  let macro: string | undefined;
  if (text.startsWith('@')) {
    const key = text.toLowerCase();
    if (key === '@reboot') throw new CronError('@reboot runs once when the computer starts, so it has no schedule to show.');
    if (!MACROS[key]) throw new CronError(`“${text}” is not a cron shortcut. Use @hourly, @daily, @weekly, @monthly or @yearly.`);
    macro = key;
    expr = MACROS[key];
  }
  const raw = expr.split(' ');
  if (raw.length === 6 || raw.length === 7)
    throw new CronError(`This has ${raw.length} fields, like a Quartz or Spring cron with seconds. Standard cron has 5: minute hour day month weekday.`);
  if (raw.length !== 5) throw new CronError(`Cron needs 5 fields (minute hour day month weekday); this has ${raw.length}.`);
  const fields = Object.fromEntries(FIELDS.map((spec, i) => [spec.id, parseField(raw[i], spec)])) as Record<FieldId, CronField>;
  return { expression: expr, fields, macro };
}

// ---- Plain English ----

const two = (n: number) => String(n).padStart(2, '0');
const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};
function joinList(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

const isEvery = (f: CronField) => f.parts.length === 1 && f.parts[0].from === '*' && !f.parts[0].step;
const singles = (f: CronField): number[] | null => (f.parts.every((p) => p.from !== '*' && p.to === undefined && !p.step) ? f.parts.map((p) => p.from as number) : null);
const values = (f: CronField) => f.allowed.flatMap((on, i) => (on ? [i] : []));

function name(id: FieldId, v: number): string {
  if (id === 'month') return MONTHS[v - 1];
  if (id === 'dow') return DAYS[v % 7];
  if (id === 'hour') return `${two(v)}:00`;
  return String(v);
}

function partText(id: FieldId, p: Part, unit: string): string {
  if (p.from === '*') return p.step ? `every ${ordinal(p.step)} ${unit}` : `every ${unit}`;
  if (p.to === undefined) return name(id, p.from);
  if (p.step) {
    return `every ${ordinal(p.step)} ${unit} from ${name(id, p.from)} through ${name(id, p.to)}`;
  }
  return `${name(id, p.from)} through ${name(id, p.to)}`;
}

function fieldText(f: CronField, id: FieldId, unit: string): string {
  return joinList(f.parts.map((p) => partText(id, p, unit)));
}

function timeText(minute: CronField, hour: CronField): string {
  const mins = singles(minute);
  const hours = singles(hour);
  if (mins && hours && mins.length * hours.length <= 6) {
    const times = hours.flatMap((h) => mins.map((m) => `${two(h)}:${two(m)}`)).sort();
    return `At ${joinList(times)}`;
  }
  const mEvery = isEvery(minute);
  const hEvery = isEvery(hour);
  if (mEvery && hEvery) return 'Every minute';
  const m0 = minute.parts[0];
  let mText: string;
  if (mEvery) mText = 'Every minute';
  else if (minute.parts.length === 1 && m0.from === '*' && m0.step) mText = `Every ${m0.step} minutes`;
  else if (mins) mText = `At minute ${joinList(mins.map(String))}`;
  else mText = `At minutes ${fieldText(minute, 'minute', 'minute')}`;
  if (hEvery) return mins ? `${mText} past every hour` : mText;
  const h0 = hour.parts[0];
  if (hour.parts.length === 1 && h0.from === '*' && h0.step) return `${mText} past every ${ordinal(h0.step)} hour`;
  if (hour.parts.length === 1 && h0.from !== '*' && h0.to !== undefined && !h0.step)
    return mins ? `${mText} past every hour from ${two(h0.from)}:00 through ${two(h0.to)}:00` : `${mText}, from ${two(h0.from)}:00 to ${two(h0.to)}:59`;
  if (hours) {
    if (mins) return `${mText} past the ${joinList(hours.map((h) => `${two(h)}:00`))} hour${hours.length > 1 ? 's' : ''}`;
    return `${mText}, from ${joinList(hours.map((h) => `${two(h)}:00 to ${two(h)}:59`))}`;
  }
  return `${mText}, in hours ${fieldText(hour, 'hour', 'hour')}`;
}

export function describe(cron: Cron): string {
  const { minute, hour, dom, month, dow } = cron.fields;
  let text = timeText(minute, hour);
  const domPart = dom.star && isEvery(dom) ? '' : `on ${dom.parts.length === 1 && dom.parts[0].to === undefined && dom.parts[0].from !== '*' ? 'day' : 'days'} ${fieldText(dom, 'dom', 'day')} of the month`;
  const dowSet = values(dow);
  let dowPart = '';
  if (!(dow.star && isEvery(dow))) {
    if (dowSet.length === 5 && [1, 2, 3, 4, 5].every((d) => dowSet.includes(d))) dowPart = 'on weekdays';
    else if (dowSet.length === 2 && dowSet.includes(0) && dowSet.includes(6)) dowPart = 'on weekends';
    else dowPart = `on ${fieldText(dow, 'dow', 'day of the week')}`;
  }
  if (domPart && dowPart) text += `, ${domPart} or ${dowPart}`;
  else if (domPart || dowPart) text += `, ${domPart || dowPart}`;
  if (!isEvery(month)) text += `, in ${fieldText(month, 'month', 'month')}`;
  return text.replace(/ of the month, in every /, ', in every ') + '.';
}

// ---- Next runs ----

/** The next `count` run times after `from`, as UTC milliseconds, read in a time zone. */
export function nextRuns(cron: Cron, count: number, from = Date.now(), timeZone = 'UTC'): number[] {
  const { minute, hour, dom, month, dow } = cron.fields;
  const mins = values(minute);
  const hours = values(hour);
  const out: number[] = [];
  // Start at the wall-clock day of `from` in the zone.
  const wall = new Date(from + zoneOffset(from, timeZone) * 60000);
  const y = wall.getUTCFullYear();
  const mo = wall.getUTCMonth();
  const d = wall.getUTCDate();
  const restrictedDom = !dom.star;
  const restrictedDow = !dow.star;
  for (let day = 0; day < 366 * 8 && out.length < count; day++) {
    const date = new Date(Date.UTC(y, mo, d + day));
    const M = date.getUTCMonth() + 1;
    if (!month.allowed[M]) continue;
    const D = date.getUTCDate();
    const W = date.getUTCDay();
    const domOk = dom.allowed[D];
    const dowOk = dow.allowed[W];
    const dayOk = restrictedDom && restrictedDow ? domOk || dowOk : domOk && dowOk;
    if (!dayOk) continue;
    for (const h of hours) {
      for (const m of mins) {
        const t = zonedToUtc(date.getUTCFullYear(), M, D, h, m, 0, 0, timeZone);
        if (t > from && (out.length === 0 || t > out[out.length - 1])) {
          out.push(t);
          if (out.length >= count) return out;
        }
      }
    }
  }
  return out;
}

export const PRESETS: { label: string; expr: string }[] = [
  { label: 'Every minute', expr: '* * * * *' },
  { label: 'Every 5 minutes', expr: '*/5 * * * *' },
  { label: 'Every hour', expr: '0 * * * *' },
  { label: 'Every day at midnight', expr: '0 0 * * *' },
  { label: 'Weekdays at 9:00', expr: '0 9 * * 1-5' },
  { label: 'Every Sunday', expr: '0 0 * * 0' },
  { label: 'First of the month', expr: '0 0 1 * *' },
  { label: 'Every year, 1 January', expr: '0 0 1 1 *' },
];
