// Excel to CSV: open an .xlsx workbook, pick sheets, download each as CSV or
// all of them in one ZIP. The workbook is read in this browser.

import { useMemo, useState } from 'react';
import { Archive, Download, X } from 'lucide-react';
import { DropZone } from '../Tools';
import { Check, Privacy, Seg } from '../image/Shell';
import { DELIMITERS, padRows, toCsv } from '../../office/csv';
import type { Delimiter } from '../../office/csv';
import type { Sheet } from '../../office/xlsx';
import { download, toast } from './common';

const PREVIEW_ROWS = 8;

export default function ExcelToCsv() {
  const [book, setBook] = useState<{ name: string; sheets: Sheet[] } | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [delim, setDelim] = useState<Delimiter>(',');
  const [bom, setBom] = useState(true);
  const [showHidden, setShowHidden] = useState(false);
  const [busy, setBusy] = useState(false);

  const onFiles = async ([file]: File[]) => {
    if (!file) return;
    setBusy(true);
    try {
      const { readWorkbook, trimRows } = await import('../../office/xlsx');
      const sheets = (await readWorkbook(new Uint8Array(await file.arrayBuffer()))).map((s) => ({ ...s, rows: trimRows(s.rows) }));
      setBook({ name: file.name, sheets });
      setPicked(new Set(sheets.map((s, i) => (!s.hidden && s.rows.length ? i : -1)).filter((i) => i >= 0)));
      setShowHidden(false);
    } catch (e) {
      toast((e as Error).message || 'That workbook couldn’t be read.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const visible = useMemo(() => (book ? book.sheets.map((s, i) => ({ s, i })).filter(({ s }) => showHidden || !s.hidden) : []), [book, showHidden]);
  const hiddenCount = book ? book.sheets.filter((s) => s.hidden).length : 0;
  const chosen = visible.filter(({ i }) => picked.has(i));

  const csvOf = (s: Sheet) => (bom ? '﻿' : '') + toCsv(padRows(s.rows).rows, delim);

  const fileName = async (s: Sheet, many: boolean) => {
    const { sheetFileName } = await import('../../office/xlsx');
    const name = sheetFileName(book!.name, s.name, many);
    return delim === '\t' ? name.replace(/\.csv$/, '.tsv') : name;
  };

  const downloadOne = async (s: Sheet) => download(await fileName(s, book!.sheets.length > 1), csvOf(s), 'text/csv;charset=utf-8');

  const downloadAll = async () => {
    if (chosen.length === 1) return downloadOne(chosen[0].s);
    const { zip } = await import('../../image/zip');
    const enc = new TextEncoder();
    const entries = await Promise.all(chosen.map(async ({ s }) => ({ name: await fileName(s, true), data: enc.encode(csvOf(s)) })));
    download(`${book!.name.replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '-') || 'workbook'} CSV.zip`, zip(entries), 'application/zip');
  };

  if (!book) {
    return (
      <div className="off">
        <DropZone multiple={false} label="Drop an Excel workbook here" accept=".xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hint=".xlsx or .xlsm, or click to choose" onFiles={onFiles} />
        {busy && <p className="muted small center">Reading…</p>}
        <Privacy>The workbook is read in this browser. Nothing is uploaded.</Privacy>
      </div>
    );
  }

  return (
    <div className="off wide">
      <div className="off-bar">
        <strong className="off-file" title={book.name}>
          {book.name}
        </strong>
        <span className="muted small">
          {book.sheets.length} {book.sheets.length === 1 ? 'sheet' : 'sheets'}
        </span>
        <span className="grow" />
        <button className="btn primary" onClick={downloadAll} disabled={!chosen.length}>
          {chosen.length > 1 ? <Archive size={15} strokeWidth={1.5} /> : <Download size={15} strokeWidth={1.75} />}
          {chosen.length > 1 ? `Download ${chosen.length} as ZIP` : 'Download CSV'}
        </button>
        <button className="btn" onClick={() => setBook(null)}>
          <X size={15} strokeWidth={1.5} /> Close
        </button>
      </div>
      <div className="off-row">
        <Seg label="Separator" value={delim} onChange={setDelim} options={DELIMITERS} />
        <Check checked={bom} onChange={setBom}>
          Add a byte-order mark (helps Excel open accents and ₹ correctly)
        </Check>
        {hiddenCount > 0 && (
          <Check checked={showHidden} onChange={setShowHidden}>
            Show {hiddenCount} hidden {hiddenCount === 1 ? 'sheet' : 'sheets'}
          </Check>
        )}
      </div>

      <div className="off-sheets">
        {visible.map(({ s, i }) => {
          const { rows, width } = padRows(s.rows.slice(0, PREVIEW_ROWS));
          return (
            <section key={i} className={`off-sheet${picked.has(i) ? ' on' : ''}`}>
              <div className="off-sheet-head">
                <Check
                  checked={picked.has(i)}
                  onChange={(v) =>
                    setPicked((cur) => {
                      const next = new Set(cur);
                      if (v) next.add(i);
                      else next.delete(i);
                      return next;
                    })
                  }
                >
                  <strong>{s.name}</strong>
                  {s.hidden && <span className="muted small"> (hidden)</span>}
                </Check>
                <span className="muted small">
                  {s.rows.length.toLocaleString()} {s.rows.length === 1 ? 'row' : 'rows'}
                </span>
                <span className="grow" />
                <button className="btn" onClick={() => downloadOne(s)} disabled={!s.rows.length}>
                  <Download size={14} strokeWidth={1.5} /> CSV
                </button>
              </div>
              {width > 0 ? (
                <div className="off-table-wrap short">
                  <table className="off-table">
                    <tbody>
                      {rows.map((r, ri) => (
                        <tr key={ri}>
                          {r.map((v, ci) => (
                            <td key={ci}>{v}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {s.rows.length > PREVIEW_ROWS && <p className="muted small">and {(s.rows.length - PREVIEW_ROWS).toLocaleString()} more rows</p>}
                </div>
              ) : (
                <p className="muted small">This sheet is empty.</p>
              )}
            </section>
          );
        })}
      </div>
      <p className="muted small">Formulas come out as their last saved results, and dates as YYYY-MM-DD. Charts, pictures and formatting aren’t part of a CSV.</p>
      <Privacy>The workbook is read in this browser. Nothing is uploaded.</Privacy>
    </div>
  );
}
