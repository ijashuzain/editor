// World clock logic: time zone names, offsets and labels, worked out with the
// browser's own Intl time zone data, so daylight saving is always current.

/** Used when the browser can't list its time zones. */
const FALLBACK = [
  'UTC', 'Pacific/Honolulu', 'America/Anchorage', 'America/Los_Angeles', 'America/Denver', 'America/Chicago', 'America/New_York', 'America/Toronto',
  'America/Mexico_City', 'America/Bogota', 'America/Sao_Paulo', 'America/Argentina/Buenos_Aires', 'Atlantic/Reykjavik', 'Europe/London', 'Europe/Dublin',
  'Europe/Lisbon', 'Europe/Paris', 'Europe/Berlin', 'Europe/Madrid', 'Europe/Rome', 'Europe/Amsterdam', 'Europe/Stockholm', 'Europe/Warsaw', 'Europe/Athens',
  'Europe/Istanbul', 'Europe/Moscow', 'Africa/Cairo', 'Africa/Lagos', 'Africa/Nairobi', 'Africa/Johannesburg', 'Asia/Dubai', 'Asia/Riyadh', 'Asia/Tehran',
  'Asia/Karachi', 'Asia/Kolkata', 'Asia/Kathmandu', 'Asia/Dhaka', 'Asia/Bangkok', 'Asia/Jakarta', 'Asia/Singapore', 'Asia/Kuala_Lumpur', 'Asia/Manila',
  'Asia/Hong_Kong', 'Asia/Shanghai', 'Asia/Taipei', 'Asia/Seoul', 'Asia/Tokyo', 'Australia/Perth', 'Australia/Adelaide', 'Australia/Sydney',
  'Pacific/Auckland',
];

/** Places people search for that aren't in a time zone's name. */
export const ALIASES: Record<string, string> = {
  India: 'Asia/Kolkata', Mumbai: 'Asia/Kolkata', Delhi: 'Asia/Kolkata', 'New Delhi': 'Asia/Kolkata', Bengaluru: 'Asia/Kolkata', Bangalore: 'Asia/Kolkata',
  Chennai: 'Asia/Kolkata', Hyderabad: 'Asia/Kolkata', Kochi: 'Asia/Kolkata', Pune: 'Asia/Kolkata', 'San Francisco': 'America/Los_Angeles',
  Seattle: 'America/Los_Angeles', 'Silicon Valley': 'America/Los_Angeles', Washington: 'America/New_York', Boston: 'America/New_York', Miami: 'America/New_York',
  Atlanta: 'America/New_York', Dallas: 'America/Chicago', Houston: 'America/Chicago', Austin: 'America/Chicago', Vancouver: 'America/Vancouver',
  Montreal: 'America/Toronto', 'Abu Dhabi': 'Asia/Dubai', Doha: 'Asia/Qatar', Muscat: 'Asia/Muscat', Beijing: 'Asia/Shanghai', China: 'Asia/Shanghai',
  Japan: 'Asia/Tokyo', Osaka: 'Asia/Tokyo', Korea: 'Asia/Seoul', Melbourne: 'Australia/Melbourne', Canberra: 'Australia/Sydney', Wellington: 'Pacific/Auckland',
  Munich: 'Europe/Berlin', Frankfurt: 'Europe/Berlin', Barcelona: 'Europe/Madrid', Milan: 'Europe/Rome', Zurich: 'Europe/Zurich', Geneva: 'Europe/Zurich',
  Edinburgh: 'Europe/London', Manchester: 'Europe/London', UK: 'Europe/London', 'Saint Petersburg': 'Europe/Moscow', Lahore: 'Asia/Karachi',
  Islamabad: 'Asia/Karachi', 'Ho Chi Minh City': 'Asia/Ho_Chi_Minh', Hanoi: 'Asia/Bangkok', 'Rio de Janeiro': 'America/Sao_Paulo', 'Cape Town': 'Africa/Johannesburg',
  'Kuwait City': 'Asia/Kuwait', Jeddah: 'Asia/Riyadh', Mecca: 'Asia/Riyadh', 'Tel Aviv': 'Asia/Jerusalem', Colombo: 'Asia/Colombo', 'Sri Lanka': 'Asia/Colombo',
  UTC: 'UTC', GMT: 'UTC',
};

/** Older names some browsers report, mapped to today's. */
const RENAMED: Record<string, string> = { 'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Saigon': 'Asia/Ho_Chi_Minh', 'Asia/Katmandu': 'Asia/Kathmandu', 'Europe/Kiev': 'Europe/Kyiv', 'Etc/UTC': 'UTC', 'Etc/GMT': 'UTC' };

export const canonical = (zone: string) => RENAMED[zone] ?? zone;

export function allZones(): string[] {
  try {
    const list = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone');
    if (list?.length) return [...new Set(['UTC', ...list.map(canonical)])];
  } catch {
    /* older browser */
  }
  return FALLBACK;
}

export function localZone(): string {
  try {
    return canonical(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  } catch {
    return 'UTC';
  }
}

export function isZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** "Asia/Kolkata" → "Kolkata", "America/Argentina/Buenos_Aires" → "Buenos Aires". */
export function cityName(zone: string): string {
  if (zone === 'UTC') return 'UTC';
  return zone.split('/').pop()!.replace(/_/g, ' ');
}

/** "Asia/Kolkata" → "Asia". */
export const regionName = (zone: string) => (zone.includes('/') ? zone.split('/')[0].replace(/_/g, ' ') : '');

/** Minutes ahead of UTC in a zone at a moment, daylight saving included. */
export function offsetMinutes(zone: string, at: number): number {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'), get('second'));
  return Math.round((asUtc - Math.floor(at / 1000) * 1000) / 60_000);
}

/** "UTC+5:30", "UTC−8", "UTC". */
export function offsetLabel(min: number): string {
  if (min === 0) return 'UTC';
  const a = Math.abs(min);
  return `UTC${min > 0 ? '+' : '−'}${Math.floor(a / 60)}${a % 60 ? `:${String(a % 60).padStart(2, '0')}` : ''}`;
}

/** "+5h 30m", "−3h", "Same time" compared with another zone's offset. */
export function differenceLabel(min: number, base: number): string {
  const d = min - base;
  if (d === 0) return 'Same time';
  const a = Math.abs(d);
  const h = Math.floor(a / 60);
  const m = a % 60;
  return `${d > 0 ? '+' : '−'}${h ? `${h}h` : ''}${h && m ? ' ' : ''}${m ? `${m}m` : ''}`;
}

/** Day difference of a zone's calendar date from another's at a moment: -1, 0 or 1. */
export function dayShift(zone: string, base: string, at: number): number {
  const day = (z: string) => {
    const s = new Intl.DateTimeFormat('en-CA', { timeZone: z, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
    return Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
  };
  return Math.round((day(zone) - day(base)) / 86_400_000);
}

/** The hour of day (0 to 23.98) in a zone at a moment. */
export function hourIn(zone: string, at: number): number {
  const local = at + offsetMinutes(zone, at) * 60_000;
  const d = new Date(local);
  return d.getUTCHours() + d.getUTCMinutes() / 60;
}

/** Working hours (9 to 18), the early and late edges, or night. */
export function dayPart(hour: number): 'work' | 'edge' | 'night' {
  if (hour >= 9 && hour < 18) return 'work';
  if ((hour >= 7 && hour < 9) || (hour >= 18 && hour < 22)) return 'edge';
  return 'night';
}

export interface ZoneMatch {
  zone: string;
  label: string;
}

/** Search zones by city, region or alias; best matches first, at most `limit`. */
export function searchZones(query: string, zones: string[], limit = 8): ZoneMatch[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const out: (ZoneMatch & { score: number })[] = [];
  const seen = new Set<string>();
  for (const [name, zone] of Object.entries(ALIASES)) {
    const n = name.toLowerCase();
    if (n.startsWith(q) || (q.length >= 3 && n.includes(q))) {
      out.push({ zone, label: `${name} (${cityName(zone)})`, score: n === q ? 0 : n.startsWith(q) ? 1 : 3 });
    }
  }
  for (const zone of zones) {
    const city = cityName(zone).toLowerCase();
    const full = zone.toLowerCase().replace(/_/g, ' ');
    let score = -1;
    if (city === q) score = 0;
    else if (city.startsWith(q)) score = 1;
    else if (q.length >= 2 && full.includes(q)) score = 2;
    if (score >= 0) out.push({ zone, label: zone === 'UTC' ? 'UTC' : `${cityName(zone)}, ${regionName(zone)}`, score });
  }
  out.sort((a, b) => a.score - b.score || a.label.localeCompare(b.label));
  const res: ZoneMatch[] = [];
  for (const m of out) {
    const key = `${m.zone}|${m.label.split(' (')[0]}`;
    if (seen.has(key)) continue;
    seen.add(key);
    res.push({ zone: m.zone, label: m.label });
    if (res.length >= limit) break;
  }
  return res;
}

export const DEFAULT_ZONES = ['America/New_York', 'Europe/London', 'Asia/Dubai', 'Asia/Tokyo'];
