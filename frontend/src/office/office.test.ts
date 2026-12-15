// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { asNumber, columnName, detectDelimiter, parseCsv, sortedOrder, toCsv } from './csv';
import { cellRef, formatNumber, isDateFormat, readWorkbook, serialToIso, sheetFileName, trimRows, WorkbookError } from './xlsx';
import { blankInvoice, nextNumber, normalizeInvoice, totals, money, addDays } from './invoice';
import type { Invoice } from './invoice';
import { blankResume, bullets, contactParts, listItems, normalizeResume, sampleResume, sectionHasContent } from './resume';
import { htmlDocument, markdownTitle, prefixLines, renderMarkdown, surround } from './markdown';
import { missingChars, pdfSafe, pdfName, wrap } from './pdf';
import { invoicePdf } from './invoicePdf';
import { resumePdf } from './resumePdf';
import { zip } from '../image/zip';

const font = (name: string) => new Uint8Array(readFileSync(join(process.cwd(), 'public', 'fonts', `${name}.ttf`)));
const FONTS: [Uint8Array, Uint8Array] = [font('NotoSans-Regular'), font('NotoSans-Bold')];

async function pdfText(bytes: Uint8Array): Promise<{ pages: number; text: string }> {
  const doc = await getDocument({ data: bytes.slice(), isEvalSupported: false, verbosity: 0 }).promise;
  let text = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const c = await (await doc.getPage(i)).getTextContent();
    text += c.items.map((x) => ('str' in x ? x.str : '')).join(' ') + '\n';
  }
  return { pages: doc.numPages, text };
}

describe('csv', () => {
  it('reads quoted fields, doubled quotes, line breaks in quotes and every line ending', () => {
    const rows = parseCsv('﻿name,note\r\n"Smith, Jo","said ""hi""\nthen left"\nA,B\rC,D');
    expect(rows).toEqual([
      ['name', 'note'],
      ['Smith, Jo', 'said "hi"\nthen left'],
      ['A', 'B'],
      ['C', 'D'],
    ]);
  });

  it('writes what it reads', () => {
    const rows = [['a', 'b,c'], ['"q"', 'line\nbreak'], [' pad', '']];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
    expect(toCsv([['x', 'y']], ';')).toBe('x;y\r\n');
  });

  it('guesses the delimiter', () => {
    expect(detectDelimiter('a;b;c\n1;2;3\n4;5;6')).toBe(';');
    expect(detectDelimiter('a\tb\n1\t2')).toBe('\t');
    expect(detectDelimiter('name,city\n"Doe; J",Kochi')).toBe(',');
  });

  it('sorts numbers by value and puts blanks last', () => {
    const rows = [['10'], [''], ['9'], ['1,200'], ['apple']];
    expect(sortedOrder(rows, 0, 1)).toEqual([2, 0, 3, 4, 1]);
    expect(sortedOrder(rows, 0, -1)).toEqual([4, 3, 0, 2, 1]);
    expect(asNumber('₹1,234.50')).toBe(1234.5);
    expect(asNumber('12a')).toBeNull();
    expect(columnName(0)).toBe('A');
    expect(columnName(27)).toBe('AB');
  });
});

/* ---------- a small workbook built here, stored and deflated ---------- */

const enc = new TextEncoder();
const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';

function workbookParts(): Record<string, string> {
  return {
    '[Content_Types].xml': '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
    '_rels/.rels':
      '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': `<?xml version="1.0"?><workbook ${NS}><sheets><sheet name="Sales" sheetId="1" r:id="rId1"/><sheet name="Notes" sheetId="2" r:id="rId2" state="hidden"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels':
      '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="/xl/worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    'xl/sharedStrings.xml': `<?xml version="1.0"?><sst ${NS}><si><t>Item</t></si><si><t>Date</t></si><si><r><t>Tea, </t></r><r><rPr><b/></rPr><t>green</t></r></si><si><t xml:space="preserve"> padded </t></si></sst>`,
    'xl/styles.xml': `<?xml version="1.0"?><styleSheet ${NS}><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><cellXfs count="3"><xf numFmtId="0"/><xf numFmtId="164"/><xf numFmtId="20"/></cellXfs></styleSheet>`,
    'xl/worksheets/sheet1.xml': `<?xml version="1.0"?><worksheet ${NS}><sheetData>
      <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="inlineStr"><is><t>Price</t></is></c><c r="D1" t="str"><v>Ok</v></c></row>
      <row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" s="1"><v>45352</v></c><c r="C2"><v>0.30000000000000004</v></c><c r="D2" t="b"><v>1</v></c></row>
      <row r="4"><c r="A4" t="s"><v>3</v></c><c r="C4"><f>C2*2</f><v>0.6</v></c><c r="E4" s="2"><v>0.5</v></c></row>
    </sheetData></worksheet>`,
    'xl/worksheets/sheet2.xml': `<?xml version="1.0"?><worksheet ${NS}><sheetData><row r="1"><c r="B1" t="e"><v>#DIV/0!</v></c></row></sheetData></worksheet>`,
  };
}

function storedZip(parts: Record<string, string>) {
  return zip(Object.entries(parts).map(([name, s]) => ({ name, data: enc.encode(s) })));
}

/** A ZIP with deflated entries, as Excel writes them (made with the platform's CompressionStream). */
async function deflatedZip(parts: Record<string, string>) {
  const stored = storedZip(parts);
  const out: number[] = [];
  const central: number[] = [];
  const view = new DataView(stored.buffer, stored.byteOffset, stored.byteLength);
  let p = 0;
  const entries: { name: Uint8Array; crc: number; size: number; data: Uint8Array }[] = [];
  while (view.getUint32(p, true) === 0x04034b50) {
    const crc = view.getUint32(p + 14, true);
    const size = view.getUint32(p + 18, true);
    const nl = view.getUint16(p + 26, true);
    const el = view.getUint16(p + 28, true);
    const name = stored.subarray(p + 30, p + 30 + nl);
    const raw = stored.subarray(p + 30 + nl + el, p + 30 + nl + el + size);
    const data = new Uint8Array(await new Response(new Response(raw).body!.pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    entries.push({ name, crc, size, data });
    p += 30 + nl + el + size;
  }
  const le = (n: number, bytes: number) => Array.from({ length: bytes }, (_, i) => (n >>> (8 * i)) & 255);
  for (const e of entries) {
    const offset = out.length;
    out.push(...le(0x04034b50, 4), ...le(20, 2), ...le(0, 2), ...le(8, 2), ...le(0, 4), ...le(e.crc, 4), ...le(e.data.length, 4), ...le(e.size, 4), ...le(e.name.length, 2), ...le(0, 2), ...e.name, ...e.data);
    central.push(...le(0x02014b50, 4), ...le(20, 2), ...le(20, 2), ...le(0, 2), ...le(8, 2), ...le(0, 4), ...le(e.crc, 4), ...le(e.data.length, 4), ...le(e.size, 4), ...le(e.name.length, 2), ...le(0, 2), ...le(0, 2), ...le(0, 2), ...le(0, 2), ...le(0, 4), ...le(offset, 4), ...e.name);
  }
  const cdOffset = out.length;
  out.push(...central, ...le(0x06054b50, 4), ...le(0, 2), ...le(0, 2), ...le(entries.length, 2), ...le(entries.length, 2), ...le(central.length, 4), ...le(cdOffset, 4), ...le(0, 2));
  return new Uint8Array(out);
}

describe('xlsx', () => {
  const expected = [
    ['Item', 'Date', 'Price', 'Ok'],
    ['Tea, green', '2024-03-01', '0.3', 'TRUE'],
    [],
    [' padded ', '', '0.6', '', '12:00'],
  ];

  it('reads sheets, shared and rich strings, dates, times, booleans and formula results', async () => {
    const sheets = await readWorkbook(storedZip(workbookParts()));
    expect(sheets.map((s) => [s.name, s.hidden])).toEqual([
      ['Sales', false],
      ['Notes', true],
    ]);
    expect(sheets[0].rows).toEqual(expected);
    expect(sheets[1].rows).toEqual([['', '#DIV/0!']]);
    expect(toCsv(trimRows(sheets[0].rows))).toBe('Item,Date,Price,Ok\r\n"Tea, green",2024-03-01,0.3,TRUE\r\n\r\n" padded ",,0.6,,12:00\r\n');
  });

  it('reads deflated workbooks', async () => {
    const sheets = await readWorkbook(await deflatedZip(workbookParts()));
    expect(sheets[0].rows).toEqual(expected);
  });

  it('explains files it can’t read', async () => {
    await expect(readWorkbook(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0, 0, 0]))).rejects.toThrow(/old \.xls/);
    await expect(readWorkbook(enc.encode('a,b\n1,2'))).rejects.toBeInstanceOf(WorkbookError);
    await expect(readWorkbook(storedZip({ 'content.xml': '<x/>' }))).rejects.toThrow(/\.ods/);
  });

  it('converts values like Excel shows them', () => {
    expect(serialToIso(45352)).toBe('2024-03-01');
    expect(serialToIso(45352.75)).toBe('2024-03-01 18:00');
    expect(serialToIso(0, true)).toBe('00:00');
    expect(serialToIso(1, true)).toBe('1904-01-02');
    expect(formatNumber('123456789012')).toBe('123456789012');
    expect(formatNumber('1.1000000000000001')).toBe('1.1');
    expect(isDateFormat('[$-409]d mmm yyyy')).toBe(true);
    expect(isDateFormat('"Day "0')).toBe(false);
    expect(isDateFormat('#,##0.00')).toBe(false);
    expect(cellRef('AB12')).toEqual([11, 27]);
    expect(sheetFileName('Report.xlsx', 'Q1/Q2', true)).toBe('Report - Q1-Q2.csv');
    expect(sheetFileName('Report.xlsx', 'Sheet1', false)).toBe('Report.csv');
  });
});

describe('invoice', () => {
  const inv = (patch: Partial<Invoice> = {}): Invoice => ({
    ...blankInvoice(new Date(2026, 0, 10), 'INR'),
    items: [
      { id: 'a', description: 'Design', qty: 2, rate: 1000, tax: 18 },
      { id: 'b', description: 'Hosting', qty: 1, rate: 500, tax: 0 },
    ],
    ...patch,
  });

  it('adds up lines, discount, tax by rate, shipping and payments', () => {
    const t = totals(inv({ discountType: 'percent', discount: 10, shipping: 100, paid: 1000 }));
    expect(t.subtotal).toBe(2500);
    expect(t.discount).toBe(250);
    // Tax is charged on the discounted amount: 2000 × 0.9 × 18%.
    expect(t.taxes).toEqual([{ rate: 18, amount: 324 }]);
    expect(t.total).toBe(2674);
    expect(t.balance).toBe(1674);
  });

  it('never discounts more than the subtotal and rounds to the currency', () => {
    expect(totals(inv({ discountType: 'amount', discount: 99999 })).total).toBe(0);
    const yen = totals({ ...inv(), currency: 'JPY', items: [{ id: 'x', description: '', qty: 3, rate: 33.33, tax: 10 }] });
    expect(yen.subtotal).toBe(100);
    expect(yen.tax).toBe(10);
  });

  it('numbers the next invoice and formats money', () => {
    expect(nextNumber('INV-0009')).toBe('INV-0010');
    expect(nextNumber('2026/7')).toBe('2026/8');
    expect(nextNumber('A')).toBe('A-2');
    expect(money(123456.5, 'INR')).toBe('₹1,23,456.50');
    expect(addDays('2026-01-25', 14)).toBe('2026-02-08');
  });

  it('fills in what a saved draft is missing and drops what it shouldn’t hold', () => {
    const n = normalizeInvoice({ number: 'X-1', items: [{ description: 'A', qty: 'two' }], logo: 'javascript:alert(1)', accent: 'red' });
    expect(n.number).toBe('X-1');
    expect(n.items[0]).toMatchObject({ description: 'A', qty: 1, rate: 0 });
    expect(n.logo).toBe('');
    expect(n.accent).toBe('#2383e2');
  });

  it('makes a PDF with the invoice’s real text, over several pages when needed', async () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ id: String(i), description: `Line item ${i + 1}`, qty: 1, rate: 10, tax: 5 }));
    const bytes = await invoicePdf(inv({ from: 'Vexel Studio\nKochi, Kerala', to: 'Acme Ltd\nMumbai', items: many, notes: 'Thank you!' }), FONTS);
    const { pages, text } = await pdfText(bytes);
    expect(pages).toBeGreaterThan(1);
    expect(text).toContain('Vexel Studio');
    expect(text).toContain('Acme Ltd');
    expect(text).toContain('Line item 60');
    expect(text).toContain('₹630.00'); // 600 + 5% GST
    expect(text).toContain('GST (5%)');
    expect(text).toContain('Page 2 of');
  });
});

describe('resume', () => {
  it('splits bullets and list items, and builds the contact line', () => {
    expect(bullets('- one\n\n• two\n3. three')).toEqual(['one', 'two', 'three']);
    expect(listItems('Figma, CSS\nHTML,')).toEqual(['Figma', 'CSS', 'HTML']);
    expect(contactParts({ ...blankResume(), email: 'a@b.c', links: 'site.dev · github.com/x' })).toEqual(['a@b.c', 'site.dev', 'github.com/x']);
    expect(blankResume().sections.some(sectionHasContent)).toBe(false);
  });

  it('keeps what it can from a backup file', () => {
    const r = normalizeResume({ name: 'Jo', sections: [{ kind: 'list', heading: 'Skills', text: 'A, B' }, { heading: 'Jobs', entries: [{ title: 'Dev' }] }] });
    expect(r.name).toBe('Jo');
    expect(r.sections[0].kind).toBe('list');
    expect(r.sections[1]).toMatchObject({ kind: 'entries', heading: 'Jobs' });
    expect(r.sections[1].entries[0]).toMatchObject({ title: 'Dev', org: '' });
  });

  it('makes a PDF with selectable text', async () => {
    const { pages, text } = await pdfText(await resumePdf(sampleResume(), FONTS));
    expect(pages).toBe(1);
    expect(text).toContain('Asha Menon');
    expect(text).toContain('EXPERIENCE');
    expect(text).toContain('Senior product designer');
    expect(text).toContain('Mar 2022 – Present');
  });
});

describe('pdf text', () => {
  it('finds letters the font lacks and wraps long lines', async () => {
    expect(missingChars('Café ₹ € — ok')).toEqual([]);
    expect(missingChars('Name: അജയ് 😀')).toEqual(['അ', 'ജ', 'യ', '്', '😀']);
    expect(pdfSafe('a\tb ക')).toBe('a    b ?');
    expect(pdfName('Invoice', 'INV/01')).toBe('Invoice INV-01.pdf');
    const { PDFDocument, StandardFonts } = await import('pdf-lib');
    const f = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
    const lines = wrap('a '.repeat(50) + 'x'.repeat(80), f, 10, 100);
    expect(lines.every((l) => f.widthOfTextAtSize(l, 10) <= 100)).toBe(true);
    expect(lines.join('').replace(/ /g, '')).toBe('a'.repeat(50) + 'x'.repeat(80));
  });
});

describe('markdown', () => {
  it('renders markdown, shows raw HTML as text and refuses script links', () => {
    const html = renderMarkdown('# Hi\n\n**bold** <script>alert(1)</script> [x](javascript:alert(1)) [y](https://example.com)\n\n- [x] done\n- [ ] todo\n\n| a | b |\n|---|---|\n| 1 | 2 |');
    expect(html).toContain('<h1>Hi</h1>');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('href="javascript');
    expect(html).toContain('href="https://example.com" target="_blank" rel="noopener noreferrer nofollow"');
    expect(html).toContain('<li class="task"><input type="checkbox" disabled checked> done</li>');
    expect(html).toContain('<table>');
  });

  it('makes a titled HTML file and edits the selection', () => {
    expect(markdownTitle('intro\n\n## My *notes*')).toBe('My notes');
    expect(htmlDocument('# A <b>')).toContain('<title>A &lt;b</title>');
    expect(surround('hello world', 6, 11, '**')).toEqual({ text: 'hello **world**', start: 8, end: 13 });
    expect(prefixLines('one\ntwo', 0, 7, '- ').text).toBe('- one\n- two');
    expect(prefixLines('- one\n- two', 0, 11, '- ').text).toBe('one\ntwo');
    expect(prefixLines('a\nb', 0, 3, '1. ').text).toBe('1. a\n2. b');
  });
});
