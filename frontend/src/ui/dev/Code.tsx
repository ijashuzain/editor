// Code beautifier (HTML, CSS, JavaScript), CSS minifier and JavaScript minifier.
// The libraries behind them load the first time a page needs them.

import { useDeferredValue, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { FileUp, Trash2 } from 'lucide-react';
import { pickFile } from '../../actions';
import { track } from '../../analytics';
import {
  CSS_SAMPLE,
  CodeError,
  DEFAULT_BEAUTIFY,
  DEFAULT_JS_MINIFY,
  HTML_SAMPLE,
  JS_SAMPLE,
  LANGS,
  UGLY_JS_SAMPLE,
  beautify,
  detectLang,
  langLabel,
  minifyCss,
  minifyJs,
  saving,
} from '../../dev/code';
import type { BeautifyOptions, CodeLang, JsMinifyOptions } from '../../dev/code';
import { Bar, Check, CopyButton, DownloadButton, Pane, Seg, fmtBytes, toast } from './parts';

/** Biggest file these tools open. */
export const MAX_CODE_FILE = 5 * 1024 * 1024;

const EXT: Record<CodeLang, { ext: string; type: string; accept: string }> = {
  html: { ext: 'html', type: 'text/html', accept: '.html,.htm,.xhtml,.vue,.svelte,text/html' },
  css: { ext: 'css', type: 'text/css', accept: '.css,.scss,.less,text/css' },
  js: { ext: 'js', type: 'text/javascript', accept: '.js,.mjs,.cjs,.jsx,.ts,.tsx,.json,text/javascript,application/json' },
};

interface Result {
  text: string;
  error?: string;
  line?: number;
  col?: number;
}

/** Runs `work` on the (deferred) input whenever it or `deps` change; keeps the newest result only. */
function useResult(input: string, work: (text: string) => Promise<string>, deps: unknown[]) {
  const text = useDeferredValue(input);
  const [out, setOut] = useState<Result>({ text: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    if (!text.trim()) {
      setOut({ text: '' });
      return;
    }
    setBusy(true);
    work(text)
      .then((t) => live && setOut({ text: t }))
      .catch((e) => {
        if (!live) return;
        if (e instanceof CodeError) setOut({ text: '', error: e.message, line: e.line, col: e.col });
        else setOut({ text: '', error: e instanceof Error ? e.message : 'This code could not be read' });
      })
      .finally(() => live && setBusy(false));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, ...deps]);
  return { out, busy };
}

function Shell({
  bar,
  input,
  setInput,
  inputLabel,
  placeholder,
  samples,
  accept,
  out,
  busy,
  outName,
  outType,
  status,
}: {
  bar: ReactNode;
  input: string;
  setInput: (v: string) => void;
  inputLabel: string;
  placeholder: string;
  samples: ReactNode;
  accept: string;
  out: Result;
  busy: boolean;
  outName: string;
  outType: string;
  status: ReactNode;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const open = async () => {
    const [f] = await pickFile(accept);
    if (!f) return;
    if (f.size > MAX_CODE_FILE) return toast('That file is over 5 MB, which is too big to work on here.', 'error');
    setInput(await f.text());
    track('file');
  };
  const goToError = () => {
    if (!out.line) return;
    const ta = ref.current!;
    const at = input.split('\n').slice(0, out.line - 1).reduce((n, l) => n + l.length + 1, 0) + (out.col ?? 1) - 1;
    ta.focus();
    ta.setSelectionRange(at, Math.min(at + 1, input.length));
    ta.scrollTop = Math.max(0, (out.line - 3) * 19);
  };
  return (
    <div className="dev wide code-tool">
      <Bar>{bar}</Bar>
      <div className="dev-split">
        <Pane
          label={inputLabel}
          value={input}
          onChange={setInput}
          rows={18}
          taRef={ref}
          invalid={!!out.error}
          placeholder={placeholder}
          actions={
            <>
              <button className="btn" onClick={open}>
                <FileUp size={15} strokeWidth={1.5} /> Open file
              </button>
              {!input && samples}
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
          placeholder={busy && !out.text ? 'Loading…' : 'The result shows here.'}
          actions={
            <>
              <CopyButton text={out.text} />
              <DownloadButton name={outName} data={out.text} type={outType} />
            </>
          }
        />
      </div>
      <p className="dev-status" role="status">
        {out.error ? (
          <span className="bad">
            {out.error}
            {out.line ? ` (line ${out.line}${out.col ? `, column ${out.col}` : ''})` : ''}.
            {out.line ? (
              <button className="btn" onClick={goToError}>
                Go to error
              </button>
            ) : null}
          </span>
        ) : (
          status
        )}
      </p>
    </div>
  );
}

/** "12.4 KB → 7.9 KB, 36% smaller", or nothing before there is a result. */
function Saved({ before, after }: { before: string; after: string }) {
  if (!after) return null;
  const s = saving(before, after);
  return (
    <span className="code-saved">
      {fmtBytes(s.before)} → {fmtBytes(s.after)}
      {s.percent > 0 ? <span className="ok">, {s.percent}% smaller</span> : <span className="muted">, already as small as it gets</span>}
    </span>
  );
}

type LangChoice = CodeLang | 'auto';

export function BeautifyTool() {
  const [input, setInput] = useState('');
  const [choice, setChoice] = useState<LangChoice>('auto');
  const [o, setO] = useState<BeautifyOptions>(DEFAULT_BEAUTIFY);
  const lang: CodeLang = choice === 'auto' ? detectLang(input) : choice;
  const { out, busy } = useResult(input, (t) => beautify(t, lang, o), [lang, o]);
  const set = <K extends keyof BeautifyOptions>(k: K, v: BeautifyOptions[K]) => setO((cur) => ({ ...cur, [k]: v }));
  const sample = (l: CodeLang, s: string) => () => {
    setChoice(l);
    setInput(s);
  };
  return (
    <Shell
      bar={
        <>
          <Seg<LangChoice> label="Language" value={choice} onChange={setChoice} options={[{ id: 'auto', label: 'Auto' }, ...LANGS]} />
          {choice === 'auto' && input.trim() && <span className="muted code-detected">Reading it as {langLabel(lang)}</span>}
          <Seg label="Indent" value={o.indent} onChange={(v) => set('indent', v)} options={[{ id: 2, label: '2 spaces' }, { id: 4, label: '4 spaces' }, { id: 'tab', label: 'Tabs' }]} />
          <label className="dev-num">
            Blank lines
            <select className="dev-select" value={o.blankLines} onChange={(e) => set('blankLines', Number(e.target.value))} aria-label="Blank lines to keep">
              <option value={0}>Remove</option>
              <option value={1}>Keep 1</option>
              <option value={2}>Keep 2</option>
            </select>
          </label>
          <label className="dev-num">
            Wrap at
            <select className="dev-select" value={o.wrap} onChange={(e) => set('wrap', Number(e.target.value))} aria-label="Wrap long lines">
              <option value={0}>Don’t wrap</option>
              <option value={80}>80</option>
              <option value={100}>100</option>
              <option value={120}>120</option>
            </select>
          </label>
          {lang === 'js' && (
            <Check checked={o.braceOnNewLine} onChange={(v) => set('braceOnNewLine', v)}>
              Braces on new line
            </Check>
          )}
        </>
      }
      input={input}
      setInput={setInput}
      inputLabel="Your code"
      placeholder="Paste HTML, CSS or JavaScript, minified or messy"
      samples={
        <>
          <button className="btn" onClick={sample('html', HTML_SAMPLE)}>
            HTML sample
          </button>
          <button className="btn" onClick={sample('js', UGLY_JS_SAMPLE)}>
            JS sample
          </button>
        </>
      }
      accept={[EXT.html.accept, EXT.css.accept, EXT.js.accept, 'text/plain'].join(',')}
      out={out}
      busy={busy}
      outName={`formatted.${EXT[lang].ext}`}
      outType={EXT[lang].type}
      status={out.text ? <span className="muted">Formatted as {langLabel(lang)}.</span> : null}
    />
  );
}

export function CssMinifyTool() {
  const [input, setInput] = useState('');
  const [restructure, setRestructure] = useState(true);
  const [keepLicense, setKeepLicense] = useState(true);
  const { out, busy } = useResult(input, (t) => minifyCss(t, { restructure, keepLicense }), [restructure, keepLicense]);
  return (
    <Shell
      bar={
        <>
          <Check checked={restructure} onChange={setRestructure}>
            Merge rules
          </Check>
          <Check checked={keepLicense} onChange={setKeepLicense}>
            Keep /*! license */ comments
          </Check>
        </>
      }
      input={input}
      setInput={setInput}
      inputLabel="Your CSS"
      placeholder="Paste CSS, such as .card { padding: 16px; color: #ff0000; }"
      samples={
        <button className="btn" onClick={() => setInput(CSS_SAMPLE)}>
          Try a sample
        </button>
      }
      accept={EXT.css.accept}
      out={out}
      busy={busy}
      outName="style.min.css"
      outType="text/css"
      status={<Saved before={input} after={out.text} />}
    />
  );
}

export function JsMinifyTool() {
  const [input, setInput] = useState('');
  const [o, setO] = useState<JsMinifyOptions>(DEFAULT_JS_MINIFY);
  const set = <K extends keyof JsMinifyOptions>(k: K, v: JsMinifyOptions[K]) => setO((cur) => ({ ...cur, [k]: v }));
  const { out, busy } = useResult(input, (t) => minifyJs(t, o), [o]);
  return (
    <Shell
      bar={
        <>
          <Check checked={o.mangle} onChange={(v) => set('mangle', v)}>
            Shorten names
          </Check>
          <Check checked={o.compress} onChange={(v) => set('compress', v)}>
            Compress code
          </Check>
          <Check checked={o.module} onChange={(v) => set('module', v)}>
            ES module
          </Check>
          <Check checked={o.keepLicense} onChange={(v) => set('keepLicense', v)}>
            Keep license comments
          </Check>
        </>
      }
      input={input}
      setInput={setInput}
      inputLabel="Your JavaScript"
      placeholder="Paste JavaScript, such as function add(a, b) { return a + b; }"
      samples={
        <button className="btn" onClick={() => setInput(JS_SAMPLE)}>
          Try a sample
        </button>
      }
      accept={'.js,.mjs,.cjs,text/javascript'}
      out={out}
      busy={busy}
      outName="script.min.js"
      outType="text/javascript"
      status={<Saved before={input} after={out.text} />}
    />
  );
}
