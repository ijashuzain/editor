// Reads Excel workbooks (.xlsx, .xlsm) in the browser, without a spreadsheet
// library. An .xlsx file is a ZIP of XML parts: the workbook lists the sheets,
// sharedStrings holds the text, styles says which cells are dates, and each sheet
// holds its cells. Unzipping uses the browser's own DecompressionStream. Values
// come out as the text a CSV should hold: numbers as numbers, dates as ISO dates,
// formulas as their last saved result.
//
// The old binary .xls format is a different thing entirely and is not read.

export interface Sheet {
  name: string;
  rows: string[][];
  hidden: boolean;
}

export class WorkbookError extends Error {}

/* ---------- zip ---------- */

interface ZipFile {
  name: string;
  method: number;
  offset: number;
  compressedSize: number;
}

function u16(b: Uint8Array, o: number) {
  return b[o] | (b[o + 1] << 8);
}
function u32(b: Uint8Array, o: number) {
  return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
}

/** The files listed in a ZIP's central directory. */
export function listZip(bytes: Uint8Array): Map<string, ZipFile> {
  // The end-of-central-directory record is in the last 64 KB + 22 bytes.
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (u32(bytes, i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new WorkbookError('This file isn’t an Excel workbook (.xlsx).');
  const count = u16(bytes, eocd + 10);
  let p = u32(bytes, eocd + 16);
  const files = new Map<string, ZipFile>();
  const dec = new TextDecoder();
  for (let i = 0; i < count && p + 46 <= bytes.length; i++) {
    if (u32(bytes, p) !== 0x02014b50) break;
    const method = u16(bytes, p + 10);
    const compressedSize = u32(bytes, p + 20);
    const nameLen = u16(bytes, p + 28);
    const extraLen = u16(bytes, p + 30);
    const commentLen = u16(bytes, p + 32);
    const offset = u32(bytes, p + 42);
    const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    files.set(name.replace(/^\/+/, ''), { name, method, offset, compressedSize });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Response(data).body!.pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function readZipFile(bytes: Uint8Array, f: ZipFile): Promise<Uint8Array> {
  const p = f.offset;
  if (u32(bytes, p) !== 0x04034b50) throw new WorkbookError('This workbook is damaged.');
  const start = p + 30 + u16(bytes, p + 26) + u16(bytes, p + 28);
  const data = bytes.subarray(start, start + f.compressedSize);
  if (f.method === 0) return data;
  if (f.method === 8) return inflate(data);
  throw new WorkbookError('This workbook uses a compression this tool can’t read.');
}

/* ---------- xml ---------- */

function parseXml(text: string): Document {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new WorkbookError('This workbook is damaged.');
  return doc;
}

/** Elements by local name, whatever namespace prefix the writer used. */
const els = (parent: Document | Element, name: string): Element[] => Array.from(parent.getElementsByTagNameNS('*', name));
const child = (parent: Element, name: string): Element | undefined => Array.from(parent.children).find((c) => c.localName === name);

/** Text of a shared or inline string: plain <t>, or rich-text runs (<r><t>), skipping phonetic hints. */
function stringText(si: Element): string {
  const t = child(si, 't');
  if (t) return t.textContent ?? '';
  return Array.from(si.children)
    .filter((c) => c.localName === 'r')
    .map((r) => child(r, 't')?.textContent ?? '')
    .join('');
}

/** Resolve a relationship target against the part that points to it. */
function resolvePath(base: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1);
  const parts = base.split('/').slice(0, -1);
  for (const seg of target.split('/')) {
    if (seg === '..') parts.pop();
    else if (seg !== '.') parts.push(seg);
  }
  return parts.join('/');
}

/* ---------- values ---------- */

const BUILTIN_DATE_FORMATS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 30, 36, 45, 46, 47, 50, 57]);

/** Whether a number format code shows a date or time (ignoring text in quotes, colours and conditions). */
export function isDateFormat(code: string): boolean {
  const bare = code.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').replace(/\\./g, '');
  return /[dmyhs]/i.test(bare) && !/^general$/i.test(bare.trim());
}

/** Excel serial date to ISO text: "2024-03-01", "2024-03-01 14:30", or "14:30:15" for times alone. */
export function serialToIso(serial: number, date1904 = false, timeOnly = false): string {
  const ms = Math.round((serial + (date1904 ? 1462 : 0) - 25569) * 86400000);
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  const date = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const secs = d.getUTCSeconds();
  const time = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}${secs ? `:${pad(secs)}` : ''}`;
  if (timeOnly || (serial < 1 && serial >= 0)) return time;
  return Number.isInteger(serial) ? date : `${date} ${time}`;
}

/** A stored number as a CSV should show it: up to 15 significant digits, as Excel shows them. */
export function formatNumber(raw: string): string {
  const n = Number(raw);
  if (!Number.isFinite(n)) return raw;
  if (Number.isInteger(n) && Math.abs(n) < 1e15) return String(n);
  const s = String(Number(n.toPrecision(15)));
  return s;
}

/** "B12" → [row 11, column 1]. */
export function cellRef(ref: string): [number, number] | null {
  const m = /^\$?([A-Z]{1,3})\$?(\d+)$/i.exec(ref);
  if (!m) return null;
  let col = 0;
  for (const ch of m[1].toUpperCase()) col = col * 26 + (ch.charCodeAt(0) - 64);
  return [Number(m[2]) - 1, col - 1];
}

/** Largest sheet read, so a huge file can't exhaust the tab's memory. */
export const MAX_CELLS = 5_000_000;

/* ---------- workbook ---------- */

export async function readWorkbook(bytes: Uint8Array): Promise<Sheet[]> {
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
    throw new WorkbookError('This is an old .xls file. Open it in Excel, Numbers or Google Sheets, save it as .xlsx, then try again.');
  }
  if (u32(bytes, 0) !== 0x04034b50) throw new WorkbookError('This file isn’t an Excel workbook (.xlsx).');
  const files = listZip(bytes);
  const text = async (path: string): Promise<string | null> => {
    const f = files.get(path);
    return f ? new TextDecoder().decode(await readZipFile(bytes, f)) : null;
  };

  // Where the workbook part is (usually xl/workbook.xml).
  let wbPath = 'xl/workbook.xml';
  const rootRels = await text('_rels/.rels');
  if (rootRels) {
    const rel = els(parseXml(rootRels), 'Relationship').find((r) => /officeDocument$/.test(r.getAttribute('Type') ?? ''));
    if (rel) wbPath = resolvePath('', rel.getAttribute('Target') ?? wbPath);
  }
  const wbXml = await text(wbPath);
  if (!wbXml) {
    if (files.has('content.xml')) throw new WorkbookError('This looks like an OpenDocument spreadsheet (.ods). Save it as .xlsx, then try again.');
    throw new WorkbookError('This file isn’t an Excel workbook (.xlsx).');
  }
  const wb = parseXml(wbXml);
  const date1904 = ['1', 'true'].includes(els(wb, 'workbookPr')[0]?.getAttribute('date1904') ?? '');

  const relsPath = resolvePath(wbPath, `_rels/${wbPath.split('/').pop()}.rels`);
  const relsXml = await text(relsPath);
  const targets = new Map<string, string>();
  let sharedPath: string | null = null;
  let stylesPath: string | null = null;
  if (relsXml) {
    for (const r of els(parseXml(relsXml), 'Relationship')) {
      const target = resolvePath(wbPath, r.getAttribute('Target') ?? '');
      const type = r.getAttribute('Type') ?? '';
      targets.set(r.getAttribute('Id') ?? '', target);
      if (/sharedStrings$/.test(type)) sharedPath = target;
      if (/styles$/.test(type)) stylesPath = target;
    }
  }

  const shared: string[] = [];
  const ssXml = await text(sharedPath ?? 'xl/sharedStrings.xml');
  if (ssXml) for (const si of els(parseXml(ssXml), 'si')) shared.push(stringText(si));

  // Which cell styles show dates (and which of those show a time only).
  const dateStyles = new Map<number, 'date' | 'time'>();
  const stXml = await text(stylesPath ?? 'xl/styles.xml');
  if (stXml) {
    const st = parseXml(stXml);
    const custom = new Map<number, string>();
    for (const f of els(st, 'numFmt')) custom.set(Number(f.getAttribute('numFmtId')), f.getAttribute('formatCode') ?? '');
    const xfs = els(st, 'cellXfs')[0];
    if (xfs) {
      Array.from(xfs.children)
        .filter((x) => x.localName === 'xf')
        .forEach((xf, i) => {
          const id = Number(xf.getAttribute('numFmtId') ?? 0);
          const code = custom.get(id);
          const isDate = code !== undefined ? isDateFormat(code) : BUILTIN_DATE_FORMATS.has(id);
          if (!isDate) return;
          const timeOnly = code !== undefined ? !/[dy]/i.test(code.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '')) : [18, 19, 20, 21, 45, 46, 47].includes(id);
          dateStyles.set(i, timeOnly ? 'time' : 'date');
        });
    }
  }

  const sheets: Sheet[] = [];
  let cells = 0;
  for (const s of els(wb, 'sheet')) {
    const rid = s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') ?? s.getAttribute('r:id') ?? '';
    const path = targets.get(rid) ?? `xl/worksheets/sheet${sheets.length + 1}.xml`;
    const xml = await text(path);
    if (xml === null) continue; // a chart sheet or a missing part
    const doc = parseXml(xml);
    const rows: string[][] = [];
    let nextRow = 0;
    for (const r of els(doc, 'row')) {
      const ri = r.getAttribute('r') ? Number(r.getAttribute('r')) - 1 : nextRow;
      nextRow = ri + 1;
      const row: string[] = [];
      let nextCol = 0;
      for (const c of Array.from(r.children)) {
        if (c.localName !== 'c') continue;
        const pos = cellRef(c.getAttribute('r') ?? '');
        const ci = pos ? pos[1] : nextCol;
        nextCol = ci + 1;
        const t = c.getAttribute('t') ?? 'n';
        const v = child(c, 'v')?.textContent ?? '';
        let out = '';
        if (t === 's') out = shared[Number(v)] ?? '';
        else if (t === 'inlineStr') out = child(c, 'is') ? stringText(child(c, 'is')!) : '';
        else if (t === 'str' || t === 'e') out = v;
        else if (t === 'b') out = v === '1' ? 'TRUE' : v === '0' ? 'FALSE' : v;
        else if (t === 'd') out = v.replace('T', ' ').replace(/(\d{2}:\d{2})(:00)?(\.\d+)?Z?$/, '$1').replace(/ 00:00$/, '');
        else if (v !== '') {
          const style = dateStyles.get(Number(c.getAttribute('s') ?? 0));
          out = style && Number.isFinite(Number(v)) ? serialToIso(Number(v), date1904, style === 'time') : formatNumber(v);
        }
        if (out === '') continue;
        while (row.length < ci) row.push('');
        row[ci] = out;
      }
      if (!row.length) continue;
      cells += row.length;
      if (cells > MAX_CELLS) throw new WorkbookError('This workbook is too big to convert in the browser.');
      while (rows.length < ri) rows.push([]);
      rows[ri] = row;
    }
    sheets.push({ name: s.getAttribute('name') ?? `Sheet${sheets.length + 1}`, rows, hidden: ['hidden', 'veryHidden'].includes(s.getAttribute('state') ?? '') });
  }
  if (!sheets.length) throw new WorkbookError('This workbook has no sheets with cells.');
  return sheets;
}

/** Trim empty rows and columns from the end, as a CSV export does. */
export function trimRows(rows: string[][]): string[][] {
  const out = rows.map((r) => {
    let n = r.length;
    while (n && (r[n - 1] ?? '') === '') n--;
    return r.slice(0, n).map((v) => v ?? '');
  });
  while (out.length && !out[out.length - 1].length) out.pop();
  return out;
}

/** A safe file name for a sheet's CSV: "Book - Sheet 1.csv". */
export function sheetFileName(book: string, sheet: string, many: boolean): string {
  const base = book.replace(/\.(xlsx|xlsm|xltx|xltm)$/i, '');
  const clean = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'sheet';
  return `${clean(many ? `${base} - ${sheet}` : base)}.csv`;
}
