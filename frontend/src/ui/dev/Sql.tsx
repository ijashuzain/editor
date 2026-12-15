import { useDeferredValue, useEffect, useState } from 'react';
import { FileUp, Trash2 } from 'lucide-react';
import { pickFile } from '../../actions';
import { track } from '../../analytics';
import { DIALECTS, SQL_SAMPLE, formatSql, minifySql } from '../../dev/sql';
import type { SqlDialect, SqlFormatOptions } from '../../dev/sql';
import { Bar, Check, CopyButton, DownloadButton, Pane, Seg, toast } from './parts';

/** sql-formatter's parse errors are long; keep the first line, which says where. */
const shortError = (e: unknown) => (e instanceof Error ? e.message.split('\n')[0].replace(/^Parse error:\s*/i, '') : 'This SQL could not be formatted.');

export function SqlTool() {
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<'format' | 'minify'>('format');
  const [dialect, setDialect] = useState<SqlDialect>('sql');
  const [indent, setIndent] = useState<SqlFormatOptions['indent']>(2);
  const [keywordCase, setKeywordCase] = useState<SqlFormatOptions['keywordCase']>('upper');
  const [comments, setComments] = useState(false);
  const [out, setOut] = useState<{ text: string; error?: string }>({ text: '' });
  const [loading, setLoading] = useState(false);
  const text = useDeferredValue(input);

  useEffect(() => {
    let live = true;
    if (!text.trim()) {
      setOut({ text: '' });
      return;
    }
    if (mode === 'minify') {
      setOut({ text: minifySql(text, comments, dialect === 'mysql' || dialect === 'mariadb') });
      return;
    }
    setLoading(true);
    formatSql(text, { dialect, indent, keywordCase })
      .then((t) => live && setOut({ text: t }))
      .catch((e) => live && setOut({ text: '', error: shortError(e) }))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [text, mode, dialect, indent, keywordCase, comments]);

  const open = async () => {
    const [f] = await pickFile('.sql,text/plain');
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) return toast('That file is over 5 MB, which is too big to format here.', 'error');
    setInput(await f.text());
    track('file');
  };

  return (
    <div className="dev wide">
      <Bar>
        <Seg label="Output" value={mode} onChange={setMode} options={[{ id: 'format', label: 'Format' }, { id: 'minify', label: 'Minify' }]} />
        <label className="dev-num">
          Dialect
          <select className="dev-select" value={dialect} onChange={(e) => setDialect(e.target.value as SqlDialect)} aria-label="SQL dialect">
            {DIALECTS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        {mode === 'format' ? (
          <>
            <Seg label="Keywords" value={keywordCase} onChange={setKeywordCase} options={[{ id: 'upper', label: 'UPPER' }, { id: 'lower', label: 'lower' }, { id: 'preserve', label: 'As typed' }]} />
            <Seg label="Indent" value={indent} onChange={setIndent} options={[{ id: 2, label: '2 spaces' }, { id: 4, label: '4 spaces' }, { id: 'tab', label: 'Tabs' }]} />
          </>
        ) : (
          <Check checked={comments} onChange={setComments}>
            Keep comments
          </Check>
        )}
      </Bar>
      <div className="dev-split">
        <Pane
          label="Your SQL"
          value={input}
          onChange={setInput}
          rows={18}
          invalid={!!out.error}
          placeholder="Paste a query, such as select * from users where id = 1"
          actions={
            <>
              <button className="btn" onClick={open}>
                <FileUp size={15} strokeWidth={1.5} /> Open file
              </button>
              {!input && (
                <button className="btn" onClick={() => setInput(SQL_SAMPLE)}>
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
          label="Result"
          value={out.text}
          readOnly
          rows={18}
          placeholder={loading ? 'Loading the formatter…' : 'The formatted SQL shows here.'}
          actions={
            <>
              <CopyButton text={out.text} />
              <DownloadButton name={mode === 'format' ? 'formatted.sql' : 'minified.sql'} data={out.text} type="application/sql" />
            </>
          }
        />
      </div>
      <p className="dev-status" role="status">
        {out.error && <span className="bad">{out.error}. Check the dialect, or look near that spot for a typo.</span>}
      </p>
    </div>
  );
}
