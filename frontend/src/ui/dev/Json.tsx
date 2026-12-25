import { useDeferredValue, useMemo, useRef, useState } from 'react';
import { FileUp, Trash2 } from 'lucide-react';
import { pickFile } from '../../actions';
import { track } from '../../analytics';
import { describeJson, formatJson, minifyJson, parseJson } from '../../dev/json';
import type { Indent } from '../../dev/json';
import { Bar, Check, CopyButton, DownloadButton, Pane, Seg, toast } from './parts';

/** Biggest file the formatter opens. */
export const MAX_FILE = 50 * 1024 * 1024;

const SAMPLE = '{"name":"editor","tools":["JSON formatter","Base64","Regex tester"],"free":true,"version":2,"owner":{"company":"Vexel Lab","city":"Kochi"}}';

export function JsonFormatter() {
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<'format' | 'minify'>('format');
  const [indent, setIndent] = useState<Indent>(2);
  const [sort, setSort] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const text = useDeferredValue(input);

  const parsed = useMemo(() => (text.trim() ? parseJson(text) : null), [text]);
  const output = useMemo(() => {
    if (!parsed?.ok) return '';
    return mode === 'format' ? formatJson(parsed.value, indent, sort) : minifyJson(parsed.value, sort);
  }, [parsed, mode, indent, sort]);

  const goToError = () => {
    if (!parsed || parsed.ok || !parsed.error.line) return;
    const ta = inputRef.current!;
    const lines = input.split('\n');
    const at = lines.slice(0, parsed.error.line - 1).reduce((n, l) => n + l.length + 1, 0) + (parsed.error.column ?? 1) - 1;
    ta.focus();
    ta.setSelectionRange(at, Math.min(at + 1, input.length));
    // Scroll the line into view: a rough line height is enough.
    ta.scrollTop = Math.max(0, (parsed.error.line - 3) * 19);
  };

  const open = async () => {
    const [f] = await pickFile('.json,application/json,text/plain');
    if (!f) return;
    if (f.size > MAX_FILE) return toast('That file is over 50 MB, which is too big to format here.', 'error');
    setInput(await f.text());
    track('file');
  };

  return (
    <div className="dev wide">
      <Bar>
        <Seg label="Output" value={mode} onChange={setMode} options={[{ id: 'format', label: 'Format' }, { id: 'minify', label: 'Minify' }]} />
        {mode === 'format' && (
          <Seg label="Indent" value={indent} onChange={setIndent} options={[{ id: 2, label: '2 spaces' }, { id: 4, label: '4 spaces' }, { id: 'tab', label: 'Tabs' }]} />
        )}
        <Check checked={sort} onChange={setSort}>
          Sort keys
        </Check>
      </Bar>
      <div className="dev-split">
        <Pane
          label="Your JSON"
          value={input}
          onChange={setInput}
          taRef={inputRef}
          invalid={parsed?.ok === false}
          placeholder='Paste JSON here, for example {"name": "editor"}'
          rows={18}
          actions={
            <>
              <button className="btn" onClick={open}>
                <FileUp size={15} strokeWidth={1.5} /> Open file
              </button>
              {!input && (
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
          label="Result"
          value={output}
          readOnly
          rows={18}
          placeholder="The formatted JSON shows here."
          actions={
            <>
              <CopyButton text={output} />
              <DownloadButton name={mode === 'format' ? 'formatted.json' : 'minified.json'} data={output} type="application/json" />
            </>
          }
        />
      </div>
      <div className="dev-status" role="status">
        {parsed?.ok && <span className="ok">{describeJson(parsed.value)}</span>}
        {parsed && !parsed.ok && (
          <span className="bad">
            {parsed.error.message}
            {parsed.error.line ? ` · line ${parsed.error.line}, column ${parsed.error.column}` : ''}
            {parsed.error.line ? (
              <button className="btn" onClick={goToError}>
                Go to error
              </button>
            ) : null}
          </span>
        )}
      </div>
    </div>
  );
}
