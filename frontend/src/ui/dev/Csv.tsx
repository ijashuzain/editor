import { useDeferredValue, useMemo, useState } from 'react';
import { ArrowDownUp, FileUp, Trash2 } from 'lucide-react';
import { pickFile } from '../../actions';
import { track } from '../../analytics';
import { CsvError, DELIMITERS, csvToJson, guessDelimiter, jsonToCsv, parseCsv } from '../../dev/csv';
import type { Delimiter } from '../../dev/csv';
import { Bar, Check, CopyButton, DownloadButton, Pane, Seg, toast } from './parts';

const SAMPLE = 'name,city,age,member\nAsha Menon,Kochi,31,true\n"Rahul, Jr.",Bengaluru,27,false\nFatima,"Dubai",,true\n';
export const MAX_FILE = 50 * 1024 * 1024;

export function CsvTool() {
  const [mode, setMode] = useState<'to-json' | 'to-csv'>('to-json');
  const [input, setInput] = useState('');
  const [delim, setDelim] = useState<Delimiter | 'auto'>('auto');
  const [header, setHeader] = useState(true);
  const [types, setTypes] = useState(true);
  const [trim, setTrim] = useState(true);
  const [shape, setShape] = useState<'objects' | 'arrays'>('objects');
  const [minify, setMinify] = useState(false);
  const text = useDeferredValue(input);

  const result = useMemo((): { text: string; error?: string; note?: string } => {
    if (!text.trim()) return { text: '' };
    try {
      if (mode === 'to-json') {
        const d = delim === 'auto' ? guessDelimiter(text) : delim;
        const rows = parseCsv(text, d);
        const data = csvToJson(rows, { header, types, trim, shape });
        const name = DELIMITERS.find((x) => x.id === d)!.label.toLowerCase();
        return {
          text: minify ? JSON.stringify(data) : JSON.stringify(data, null, 2),
          note: `${data.length} ${data.length === 1 ? 'row' : 'rows'} · ${rows[0]?.length ?? 0} columns · ${name}-separated`,
        };
      }
      let data: unknown;
      try {
        data = JSON.parse(text);
      } catch {
        return { text: '', error: 'This is not valid JSON. Check it with the JSON formatter.' };
      }
      const out = jsonToCsv(data, delim === 'auto' ? ',' : delim);
      return { text: out, note: `${out ? out.split('\r\n').length - 1 : 0} rows` };
    } catch (e) {
      return { text: '', error: e instanceof CsvError ? e.message : 'This could not be converted.' };
    }
  }, [text, mode, delim, header, types, trim, shape, minify]);

  const open = async () => {
    const [f] = await pickFile(mode === 'to-json' ? '.csv,.tsv,.txt,text/csv,text/plain' : '.json,application/json');
    if (!f) return;
    if (f.size > MAX_FILE) return toast('That file is over 50 MB, which is too big to convert here.', 'error');
    setInput(await f.text());
    track('file');
  };

  const swap = () => {
    setInput(result.text);
    setMode(mode === 'to-json' ? 'to-csv' : 'to-json');
  };

  return (
    <div className="dev wide">
      <Bar>
        <Seg label="Direction" value={mode} onChange={(m) => { setMode(m); setInput(''); }} options={[{ id: 'to-json', label: 'CSV to JSON' }, { id: 'to-csv', label: 'JSON to CSV' }]} />
        <label className="dev-num">
          Separator
          <select className="dev-select" value={delim} onChange={(e) => setDelim(e.target.value as Delimiter | 'auto')} aria-label="Separator">
            {mode === 'to-json' && <option value="auto">Detect</option>}
            {mode === 'to-csv' && <option value="auto">Comma</option>}
            {DELIMITERS.filter((d) => mode === 'to-json' || d.id !== ',').map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
      </Bar>
      {mode === 'to-json' && (
        <Bar>
          <Seg label="Shape" value={shape} onChange={setShape} options={[{ id: 'objects', label: 'Objects' }, { id: 'arrays', label: 'Arrays' }]} />
          {shape === 'objects' && (
            <Check checked={header} onChange={setHeader}>
              First row is the header
            </Check>
          )}
          <Check checked={types} onChange={setTypes}>
            Numbers and true/false
          </Check>
          <Check checked={trim} onChange={setTrim}>
            Trim spaces
          </Check>
          <Check checked={minify} onChange={setMinify}>
            One line
          </Check>
        </Bar>
      )}
      <div className="dev-split">
        <Pane
          label={mode === 'to-json' ? 'Your CSV' : 'Your JSON'}
          value={input}
          onChange={setInput}
          rows={16}
          invalid={!!result.error}
          placeholder={mode === 'to-json' ? 'Paste CSV, or open a .csv file' : 'Paste a JSON array, such as [{"name":"Asha"}]'}
          actions={
            <>
              <button className="btn" onClick={open}>
                <FileUp size={15} strokeWidth={1.5} /> Open file
              </button>
              {!input && mode === 'to-json' && (
                <button className="btn" onClick={() => setInput(SAMPLE)}>
                  Try a sample
                </button>
              )}
              {input && (
                <button className="btn icon" aria-label="Clear" title="Clear" onClick={() => setInput('')}>
                  <Trash2 size={15} strokeWidth={1.5} />
                </button>
              )}
            </>
          }
        />
        <Pane
          label={mode === 'to-json' ? 'JSON' : 'CSV'}
          value={result.text}
          readOnly
          rows={16}
          placeholder={mode === 'to-json' ? 'The JSON shows here.' : 'The CSV shows here.'}
          actions={
            <>
              <CopyButton text={result.text} />
              <DownloadButton
                name={mode === 'to-json' ? 'data.json' : 'data.csv'}
                data={mode === 'to-csv' && result.text ? '﻿' + result.text : result.text}
                type={mode === 'to-json' ? 'application/json' : 'text/csv'}
              />
            </>
          }
        />
      </div>
      <div className="dev-swap">
        <button className="btn" onClick={swap} disabled={!result.text} title="Use the result as the input">
          <ArrowDownUp size={15} strokeWidth={1.5} /> Swap
        </button>
      </div>
      <p className="dev-status" role="status">
        {result.error ? <span className="bad">{result.error}</span> : result.note ? <span className="ok">{result.note}</span> : null}
      </p>
    </div>
  );
}
