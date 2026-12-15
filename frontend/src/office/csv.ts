// CSV reading and writing for the CSV viewer and Excel to CSV. RFC 4180: fields
// may be quoted, quotes inside are doubled, and quoted fields may hold the
// delimiter and line breaks. Lines may end in \n, \r\n or \r.

export type Delimiter = ',' | ';' | '\t' | '|';

export const DELIMITERS: { id: Delimiter; label: string }[] = [
  { id: ',', label: 'Comma' },
  { id: ';', label: 'Semicolon' },
  { id: '\t', label: 'Tab' },
  { id: '|', label: 'Pipe' },
];

/** Guess the delimiter from the first lines: the one that splits them most evenly. */
export function detectDelimiter(text: string): Delimiter {
  const sample = text.slice(0, 64 * 1024);
  let best: Delimiter = ',';
  let bestScore = 0;
  for (const { id } of DELIMITERS) {
    const rows = parseCsv(sample, id, 20);
    if (rows.length > 1 && sample.length >= 64 * 1024) rows.pop(); // last row may be cut off
    const counts = rows.filter((r) => r.length > 1 || r[0] !== '').map((r) => r.length);
    if (!counts.length || counts[0] < 2) continue;
    const same = counts.filter((c) => c === counts[0]).length;
    const score = counts[0] * (same / counts.length);
    if (score > bestScore) {
      best = id;
      bestScore = score;
    }
  }
  return best;
}

/** Parse CSV text into rows of fields. Stops after `maxRows` rows when given. */
export function parseCsv(text: string, delimiter: Delimiter = ',', maxRows = Infinity): string[][] {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let i = 0;
  const n = text.length;
  let quoted = false;
  while (i < n) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        quoted = false;
        i++;
        continue;
      }
      field += c;
      i++;
      continue;
    }
    if (c === '"' && field === '') {
      quoted = true;
      i++;
    } else if (c === delimiter) {
      row.push(field);
      field = '';
      i++;
    } else if (c === '\n' || c === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += c === '\r' && text[i + 1] === '\n' ? 2 : 1;
      if (rows.length >= maxRows) return rows;
    } else {
      field += c;
      i++;
    }
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Quote a field when it needs it. */
export function csvField(value: string, delimiter: Delimiter = ','): string {
  return value.includes(delimiter) || /["\r\n]/.test(value) || /^\s|\s$/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function toCsv(rows: string[][], delimiter: Delimiter = ',', lineEnd = '\r\n'): string {
  return rows.map((r) => r.map((f) => csvField(f, delimiter)).join(delimiter)).join(lineEnd) + (rows.length ? lineEnd : '');
}

/** Make every row as long as the longest, so a table has straight columns. */
export function padRows(rows: string[][]): { rows: string[][]; width: number } {
  const width = rows.reduce((w, r) => Math.max(w, r.length), 0);
  return { rows: rows.map((r) => (r.length < width ? [...r, ...Array(width - r.length).fill('')] : r)), width };
}

/** Spreadsheet column name: 0 → A, 25 → Z, 26 → AA. */
export function columnName(i: number): string {
  let s = '';
  for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
  return s;
}

const NUM = /^[-+]?(\d{1,3}(,\d{3})+|\d+)?(\.\d+)?([eE][-+]?\d+)?$/;

/** A number for sorting, or null when the field isn't one (commas as thousands separators are allowed). */
export function asNumber(v: string): number | null {
  const t = v.trim().replace(/^[$€£₹¥]/, '').replace(/%$/, '');
  if (!t || !NUM.test(t) || t === '.' || t === '-' || t === '+') return null;
  const n = Number(t.replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

/** Compare two fields: numbers by value, everything else as text (natural order, case-insensitive). */
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
export function compareFields(a: string, b: string): number {
  if (a === '' || b === '') return a === b ? 0 : a === '' ? 1 : -1; // blanks last
  const x = asNumber(a);
  const y = asNumber(b);
  if (x !== null && y !== null) return x - y;
  if (x !== null) return -1;
  if (y !== null) return 1;
  return collator.compare(a, b);
}

/** Row indexes sorted by one column; stable, so equal rows keep their order. */
export function sortedOrder(rows: string[][], col: number, dir: 1 | -1): number[] {
  const idx = rows.map((_, i) => i);
  return idx.sort((i, j) => {
    const a = rows[i][col] ?? '';
    const b = rows[j][col] ?? '';
    if (a === '' || b === '') return a === b ? i - j : a === '' ? 1 : -1; // blanks last either way
    return compareFields(a, b) * dir || i - j;
  });
}

/** What a column mostly holds, for the header hint and right-aligning numbers. */
export function columnKind(rows: string[][], col: number): 'number' | 'text' | 'empty' {
  let nums = 0;
  let filled = 0;
  for (let i = 0; i < rows.length && filled < 500; i++) {
    const v = rows[i][col] ?? '';
    if (!v.trim()) continue;
    filled++;
    if (asNumber(v) !== null) nums++;
  }
  if (!filled) return 'empty';
  return nums / filled >= 0.9 ? 'number' : 'text';
}
