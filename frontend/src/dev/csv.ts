// CSV to JSON and back. The reader follows RFC 4180: quoted fields may hold the
// delimiter, line breaks and "" for a quote. It guesses the delimiter (comma,
// semicolon, tab or pipe) from the first lines, as Excel exports vary by region.

export type Delimiter = ',' | ';' | '\t' | '|';

export const DELIMITERS: { id: Delimiter; label: string }[] = [
  { id: ',', label: 'Comma' },
  { id: ';', label: 'Semicolon' },
  { id: '\t', label: 'Tab' },
  { id: '|', label: 'Pipe' },
];

export class CsvError extends Error {}

/** Counts delimiters outside quotes in the first few lines and picks the most regular one. */
export function guessDelimiter(text: string): Delimiter {
  const sample = text.slice(0, 20000);
  let best: Delimiter = ',';
  let bestScore = -1;
  for (const { id } of DELIMITERS) {
    const counts: number[] = [];
    let n = 0;
    let quoted = false;
    for (let i = 0; i < sample.length && counts.length < 10; i++) {
      const c = sample[i];
      if (c === '"') quoted = !quoted;
      else if (!quoted && c === id) n++;
      else if (!quoted && c === '\n') {
        counts.push(n);
        n = 0;
      }
    }
    if (n) counts.push(n);
    if (!counts.length || counts[0] === 0) continue;
    const same = counts.filter((x) => x === counts[0]).length;
    const score = same * 1000 + counts[0];
    if (score > bestScore) {
      bestScore = score;
      best = id;
    }
  }
  return best;
}

/** Reads CSV into rows of strings. Blank lines are skipped. */
export function parseCsv(text: string, delimiter: Delimiter): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let wasQuoted = false;
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  const pushRow = () => {
    row.push(field);
    if (!(row.length === 1 && row[0] === '' && !wasQuoted)) rows.push(row);
    row = [];
    field = '';
    wasQuoted = false;
  };
  for (; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"' && field === '') {
      quoted = true;
      wasQuoted = true;
    } else if (c === delimiter) {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      pushRow();
    } else field += c;
  }
  if (quoted) throw new CsvError('A quoted field is never closed: there is a " without its closing ".');
  if (field !== '' || row.length || wasQuoted) pushRow();
  return rows;
}

/** Turns "42", "3.5", "true", "null" and "" into numbers, booleans and null. */
export function inferValue(s: string): unknown {
  const t = s.trim();
  if (t === '') return null;
  if (t === 'true' || t === 'TRUE') return true;
  if (t === 'false' || t === 'FALSE') return false;
  if (t === 'null' || t === 'NULL') return null;
  // Keep leading zeros (ids, phone numbers, ZIP codes) and huge numbers as text.
  if (/^-?(0|[1-9]\d{0,14})(\.\d+)?([eE][+-]?\d+)?$/.test(t)) {
    const n = Number(t);
    if (Number.isFinite(n)) return n;
  }
  return s;
}

/** Header names made unique and never empty: "", "name", "name" → column_1, name, name_2. */
export function uniqueHeaders(header: string[]): string[] {
  const seen = new Map<string, number>();
  return header.map((h, i) => {
    let name = h.trim() || `column_${i + 1}`;
    const n = (seen.get(name) ?? 0) + 1;
    seen.set(name, n);
    if (n > 1) name = `${name}_${n}`;
    return name;
  });
}

export interface CsvToJsonOptions {
  header: boolean;
  types: boolean;
  trim: boolean;
  shape: 'objects' | 'arrays';
}

export function csvToJson(rows: string[][], o: CsvToJsonOptions): unknown[] {
  const clean = (v: string): unknown => {
    const s = o.trim ? v.trim() : v;
    return o.types ? inferValue(s) : s;
  };
  if (o.shape === 'arrays') return rows.map((r) => r.map(clean));
  if (!o.header) return rows.map((r) => Object.fromEntries(r.map((v, i) => [`column_${i + 1}`, clean(v)])));
  const [head = [], ...body] = rows;
  const keys = uniqueHeaders(head);
  return body.map((r) => {
    const obj: Record<string, unknown> = {};
    const width = Math.max(keys.length, r.length);
    for (let i = 0; i < width; i++) obj[keys[i] ?? `column_${i + 1}`] = i < r.length ? clean(r[i]) : null;
    return obj;
  });
}

// ---- JSON to CSV ----

function cell(v: unknown, delimiter: string): string {
  let s: string;
  if (v === null || v === undefined) s = '';
  else if (typeof v === 'object') s = JSON.stringify(v);
  else s = String(v);
  return /["\r\n]/.test(s) || s.includes(delimiter) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** JSON to CSV: an array of objects (keys become columns, in first-seen order),
 * an array of arrays, or a single object. Nested values are written as JSON. */
export function jsonToCsv(data: unknown, delimiter: Delimiter = ','): string {
  const list = Array.isArray(data) ? data : data && typeof data === 'object' ? [data] : null;
  if (!list) throw new CsvError('Paste a JSON array of objects, such as [{"name":"Asha","age":31}].');
  if (!list.length) return '';
  if (list.every((r) => Array.isArray(r))) return list.map((r) => (r as unknown[]).map((v) => cell(v, delimiter)).join(delimiter)).join('\r\n');
  const keys: string[] = [];
  const seen = new Set<string>();
  for (const r of list) {
    if (!r || typeof r !== 'object' || Array.isArray(r)) throw new CsvError('Every item in the array must be an object (or every item an array).');
    for (const k of Object.keys(r)) if (!seen.has(k)) seen.add(k), keys.push(k);
  }
  const lines = [keys.map((k) => cell(k, delimiter)).join(delimiter)];
  for (const r of list) lines.push(keys.map((k) => cell((r as Record<string, unknown>)[k], delimiter)).join(delimiter));
  return lines.join('\r\n');
}
