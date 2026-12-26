import { useDeferredValue, useMemo, useRef, useState } from 'react';
import { ArrowDownUp, Trash2 } from 'lucide-react';
import { jsonToYaml, yamlToJson } from '../../dev/yaml';
import { Bar, CopyButton, DownloadButton, Pane, Seg } from './parts';

type Dir = 'yaml' | 'json';

const SAMPLES: Record<Dir, string> = {
  yaml: `# A small app config
name: editor
version: 2
free: true
tools:
  - YAML to JSON
  - Number base converter
defaults: &defaults
  theme: light
  language: en
owner:
  <<: *defaults
  company: Vexel Lab
  city: Kochi
`,
  json: '{"name":"editor","version":2,"free":true,"tools":["YAML to JSON","Number base converter"],"owner":{"company":"Vexel Lab","city":"Kochi"}}',
};

export function YamlTool() {
  // dir is the input format: 'yaml' turns YAML into JSON, 'json' turns JSON into YAML.
  const [dir, setDir] = useState<Dir>('yaml');
  const [indent, setIndent] = useState<2 | 4>(2);
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const text = useDeferredValue(input);

  const result = useMemo(() => (text.trim() ? (dir === 'yaml' ? yamlToJson(text, indent) : jsonToYaml(text, indent)) : null), [text, dir, indent]);
  const output = result?.ok ? result.text : '';
  const from = dir === 'yaml' ? 'YAML' : 'JSON';
  const to = dir === 'yaml' ? 'JSON' : 'YAML';

  const goToError = () => {
    if (!result || result.ok || !result.error.line) return;
    const ta = inputRef.current!;
    const lines = input.split('\n');
    const at = lines.slice(0, result.error.line - 1).reduce((n, l) => n + l.length + 1, 0) + (result.error.column ?? 1) - 1;
    ta.focus();
    ta.setSelectionRange(at, Math.min(at + 1, input.length));
    ta.scrollTop = Math.max(0, (result.error.line - 3) * 19);
  };

  return (
    <div className="dev wide">
      <Bar>
        <Seg
          label="Direction"
          value={dir}
          onChange={setDir}
          options={[
            { id: 'yaml', label: 'YAML to JSON' },
            { id: 'json', label: 'JSON to YAML' },
          ]}
        />
        <Seg label="Indent" value={indent} onChange={setIndent} options={[{ id: 2, label: '2 spaces' }, { id: 4, label: '4 spaces' }]} />
      </Bar>
      <div className="dev-split">
        <Pane
          label={`Your ${from}`}
          value={input}
          onChange={setInput}
          taRef={inputRef}
          invalid={result?.ok === false}
          placeholder={dir === 'yaml' ? 'Paste YAML here, for example\nname: editor\ntools:\n  - YAML to JSON' : 'Paste JSON here, for example {"name": "editor"}'}
          rows={18}
          actions={
            <>
              {!input && (
                <button className="btn" onClick={() => setInput(SAMPLES[dir])}>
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
          label={to}
          value={output}
          readOnly
          rows={18}
          placeholder={`The ${to} shows here.`}
          actions={
            <>
              <button
                className="btn"
                disabled={!output}
                title={`Use this ${to} as the input`}
                onClick={() => {
                  setInput(output);
                  setDir(dir === 'yaml' ? 'json' : 'yaml');
                }}
              >
                <ArrowDownUp size={15} strokeWidth={1.5} /> Swap
              </button>
              <CopyButton text={output} />
              <DownloadButton
                name={dir === 'yaml' ? 'converted.json' : 'converted.yaml'}
                data={output}
                type={dir === 'yaml' ? 'application/json' : 'application/yaml'}
              />
            </>
          }
        />
      </div>
      <div className="dev-status" role="status">
        {result?.ok && (
          <span className="ok">
            Valid {from}
            {dir === 'yaml' && result.docs > 1 ? ` · ${result.docs} documents, shown as one JSON array` : ''}
          </span>
        )}
        {result && !result.ok && (
          <span className="bad">
            {result.error.message}
            {result.error.line ? ` · line ${result.error.line}, column ${result.error.column}` : ''}
            {result.error.line ? (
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
