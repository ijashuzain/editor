// CSV viewer: open a CSV, TSV or Excel file (or paste text) and see it as a
// table you can search and sort, then download what is showing as CSV.

import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ClipboardPaste, Download, FileSpreadsheet, X } from 'lucide-react';
import { DropZone } from '../Tools';
import { Check, Privacy, Seg } from '../image/Shell';
import { DELIMITERS, columnKind, columnName, detectDelimiter, padRows, parseCsv, sortedOrder, toCsv } from '../../office/csv';
import type { Delimiter } from '../../office/csv';
import type { Sheet } from '../../office/xlsx';
import { download, toast } from './common';

const PAGE = 100;
const SAMPLE = `Name,City,Joined,Orders,Spent
Asha Menon,Kochi,2024-03-11,14,"₹12,480"
Ben Carter,Leeds,2023-11-02,3,£96.50
Chen Wei,Singapore,2025-01-20,22,"S$1,204.00"
Dana Ortiz,Austin,2024-07-08,9,$412.30
Elif Kaya,Istanbul,2022-05-30,31,"₺18,900"
Farah Siddiqui,Dubai,2025-06-14,5,AED 740
Gopal Rao,Bengaluru,2023-02-17,17,"₹8,215"`;

interface Source {
  name: string;
  text?: string; // CSV text, parsed with the chosen delimiter
  sheets?: Sheet[]; // an Excel workbook
}

export default function CsvViewer() {
  const [src, setSrc] = useState<Source | null>(null);
  const [delim, setDelim] = useState<Delimiter>(',');
  const [sheetIx, setSheetIx] = useState(0);
  const [header, setHeader] = useState(true);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ col: number; dir: 1 | -1 } | null>(null);
  const [page, setPage] = useState(0);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState('');
  const [busy, setBusy] = useState(false);

  const openText = (name: string, text: string) => {
    setDelim(name.toLowerCase().endsWith('.tsv') ? '\t' : detectDelimiter(text));
    setSrc({ name, text });
    setSheetIx(0);
    setSort(null);
    setPage(0);
    setQuery('');
  };

  const onFiles = async ([file]: File[]) => {
    if (!file) return;
    setBusy(true);
    try {
      if (/\.(xlsx|xlsm|xls|ods)$/i.test(file.name)) {
        const { readWorkbook, trimRows } = await import('../../office/xlsx');
        const sheets = (await readWorkbook(new Uint8Array(await file.arrayBuffer()))).map((s) => ({ ...s, rows: trimRows(s.rows) }));
        setSrc({ name: file.name, sheets });
        setSheetIx(Math.max(0, sheets.findIndex((s) => !s.hidden && s.rows.length)));
        setSort(null);
        setPage(0);
        setQuery('');
      } else {
        openText(file.name, await file.text());
      }
    } catch (e) {
      toast((e as Error).message || 'That file couldn’t be read.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const all = useMemo(() => {
    if (!src) return { rows: [] as string[][], width: 0 };
    const rows = src.sheets ? (src.sheets[sheetIx]?.rows ?? []) : parseCsv(src.text ?? '', delim);
    return padRows(rows);
  }, [src, delim, sheetIx]);

  const head = header && all.rows.length ? all.rows[0] : null;
  const body = useMemo(() => (header ? all.rows.slice(1) : all.rows), [all, header]);
  const names = useMemo(() => Array.from({ length: all.width }, (_, i) => (head?.[i]?.trim() ? head[i] : columnName(i))), [all.width, head]);
  const kinds = useMemo(() => Array.from({ length: all.width }, (_, i) => columnKind(body, i)), [all.width, body]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    let order = sort ? sortedOrder(body, sort.col, sort.dir) : body.map((_, i) => i);
    if (q) order = order.filter((i) => body[i].some((v) => v.toLowerCase().includes(q)));
    return order;
  }, [body, sort, query]);

  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const at = Math.min(page, pages - 1);
  const slice = shown.slice(at * PAGE, at * PAGE + PAGE);

  const clickHead = (col: number) => {
    setPage(0);
    setSort((cur) => (!cur || cur.col !== col ? { col, dir: 1 } : cur.dir === 1 ? { col, dir: -1 } : null));
  };

  const downloadShown = () => {
    const rows = shown.map((i) => body[i]);
    const base = (src?.sheets ? `${src.name.replace(/\.[^.]+$/, '')} - ${src.sheets[sheetIx]?.name}` : (src?.name ?? 'table').replace(/\.[^.]+$/, '')).replace(/[\\/:*?"<>|]+/g, '-');
    download(`${base}${query || sort ? ' (filtered)' : ''}.csv`, '﻿' + toCsv(head ? [head, ...rows] : rows, src?.sheets ? ',' : delim), 'text/csv;charset=utf-8');
  };

  if (!src) {
    return (
      <div className="off">
        <DropZone multiple={false} label="Drop a CSV, TSV or Excel file here" accept=".csv,.tsv,.txt,.xlsx,.xlsm,text/csv,text/tab-separated-values,text/plain" onFiles={onFiles} />
        {busy && <p className="muted small center">Reading…</p>}
        <div className="off-row center">
          <button className="btn outline" onClick={() => setPasting((p) => !p)}>
            <ClipboardPaste size={15} strokeWidth={1.5} /> Paste CSV text
          </button>
          <button className="btn" onClick={() => openText('sample.csv', SAMPLE)}>
            <FileSpreadsheet size={15} strokeWidth={1.5} /> Try a sample
          </button>
        </div>
        {pasting && (
          <div className="off-paste">
            <textarea className="off-input mono" rows={8} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Paste rows here, with commas, semicolons or tabs between the values" aria-label="CSV text" />
            <button className="btn primary" disabled={!pasted.trim()} onClick={() => openText('pasted.csv', pasted)}>
              Show as a table
            </button>
          </div>
        )}
        <Privacy>The file is read in this browser. Nothing is uploaded.</Privacy>
      </div>
    );
  }

  return (
    <div className="off wide">
      <div className="off-bar">
        <strong className="off-file" title={src.name}>
          {src.name}
        </strong>
        <span className="muted small">
          {body.length.toLocaleString()} {body.length === 1 ? 'row' : 'rows'} · {all.width} {all.width === 1 ? 'column' : 'columns'}
        </span>
        <span className="grow" />
        <button className="btn outline" onClick={downloadShown} disabled={!shown.length && !head}>
          <Download size={15} strokeWidth={1.5} /> Download {query ? 'matching rows' : 'CSV'}
        </button>
        <button className="btn" onClick={() => setSrc(null)}>
          <X size={15} strokeWidth={1.5} /> Close
        </button>
      </div>
      <div className="off-row">
        {src.sheets && src.sheets.length > 1 && (
          <label className="off-select">
            <span>Sheet</span>
            <select
              value={sheetIx}
              onChange={(e) => {
                setSheetIx(Number(e.target.value));
                setSort(null);
                setPage(0);
              }}
            >
              {src.sheets.map((s, i) => (
                <option key={i} value={i}>
                  {s.name}
                  {s.hidden ? ' (hidden)' : ''}
                </option>
              ))}
            </select>
          </label>
        )}
        {!src.sheets && (
          <Seg
            label="Separator"
            value={delim}
            onChange={(v) => {
              setDelim(v);
              setSort(null);
              setPage(0);
            }}
            options={DELIMITERS}
          />
        )}
        <Check
          checked={header}
          onChange={(v) => {
            setHeader(v);
            setSort(null);
          }}
        >
          First row is the header
        </Check>
        <input
          className="off-input off-search"
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(0);
          }}
          placeholder="Search"
          aria-label="Search the table"
        />
      </div>

      {all.width === 0 ? (
        <p className="muted center">This {src.sheets ? 'sheet' : 'file'} is empty.</p>
      ) : (
        <div className="off-table-wrap">
          <table className="off-table">
            <thead>
              <tr>
                <th className="rownum">#</th>
                {names.map((n, i) => (
                  <th key={i} className={kinds[i] === 'number' ? 'off-num' : undefined} aria-sort={sort?.col === i ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
                    <button onClick={() => clickHead(i)} title="Sort">
                      {n}
                      {sort?.col === i && (sort.dir === 1 ? <ArrowUp size={12} strokeWidth={2} /> : <ArrowDown size={12} strokeWidth={2} />)}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {slice.map((ri) => (
                <tr key={ri}>
                  <td className="rownum">{ri + 1}</td>
                  {body[ri].map((v, ci) => (
                    <td key={ci} className={kinds[ci] === 'number' ? 'off-num' : undefined}>
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {!slice.length && <p className="muted center small">{query ? 'No rows match your search.' : 'No rows under the header.'}</p>}
        </div>
      )}
      {pages > 1 && (
        <div className="off-row center">
          <button className="btn icon" aria-label="Previous page" disabled={at === 0} onClick={() => setPage(at - 1)}>
            <ChevronLeft size={16} strokeWidth={1.75} />
          </button>
          <span className="small">
            Rows {(at * PAGE + 1).toLocaleString()}–{Math.min(shown.length, at * PAGE + PAGE).toLocaleString()} of {shown.length.toLocaleString()}
          </span>
          <button className="btn icon" aria-label="Next page" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>
            <ChevronRight size={16} strokeWidth={1.75} />
          </button>
        </div>
      )}
      <Privacy>The file is read in this browser. Nothing is uploaded.</Privacy>
    </div>
  );
}
