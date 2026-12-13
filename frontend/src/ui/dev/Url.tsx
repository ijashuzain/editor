import { useMemo, useState } from 'react';
import { ArrowDownUp, Trash2 } from 'lucide-react';
import { UrlDecodeError, decodeUrl, encodeUrl, parseUrl } from '../../dev/url';
import type { UrlMode } from '../../dev/url';
import { Bar, Check, CopyButton, Pane, Seg } from './parts';

export function UrlTool() {
  const [dir, setDir] = useState<'encode' | 'decode'>('encode');
  const [scope, setScope] = useState<UrlMode>('component');
  const [plus, setPlus] = useState(false);
  const [input, setInput] = useState('');

  const result = useMemo(() => {
    if (!input) return { text: '' };
    if (dir === 'encode') return { text: encodeUrl(input, scope, plus) };
    try {
      return { text: decodeUrl(input, scope, plus) };
    } catch (e) {
      return { text: '', error: e instanceof UrlDecodeError ? e.message : 'This could not be decoded.' };
    }
  }, [dir, scope, plus, input]);

  // Show the parts of whichever side is a readable full address.
  const parts = useMemo(() => parseUrl(dir === 'decode' ? result.text || input : input), [dir, input, result.text]);

  return (
    <div className="dev">
      <Bar>
        <Seg label="Direction" value={dir} onChange={setDir} options={[{ id: 'encode', label: 'Encode' }, { id: 'decode', label: 'Decode' }]} />
        <Seg label="What it is" value={scope} onChange={setScope} options={[{ id: 'component', label: 'One value' }, { id: 'uri', label: 'Whole URL' }]} />
        <Check checked={plus} onChange={setPlus}>
          + for spaces
        </Check>
      </Bar>
      <Pane
        label={dir === 'encode' ? 'Text to encode' : 'URL or text to decode'}
        value={input}
        onChange={setInput}
        rows={5}
        invalid={!!result.error}
        placeholder={dir === 'encode' ? 'For example: café & tea / 50%' : 'For example: caf%C3%A9%20%26%20tea'}
        actions={
          input ? (
            <button className="btn icon" aria-label="Clear" title="Clear" onClick={() => setInput('')}>
              <Trash2 size={15} strokeWidth={1.5} />
            </button>
          ) : null
        }
      />
      <div className="dev-swap">
        <button
          className="btn"
          disabled={!result.text}
          onClick={() => {
            setInput(result.text);
            setDir(dir === 'encode' ? 'decode' : 'encode');
          }}
        >
          <ArrowDownUp size={15} strokeWidth={1.5} /> Swap
        </button>
      </div>
      {result.error ? (
        <p className="dev-status"><span className="bad">{result.error}</span></p>
      ) : (
        <Pane label="Result" value={result.text} readOnly rows={5} placeholder="The result shows here." actions={<CopyButton text={result.text} />} />
      )}
      {parts && (
        <div className="dev-card">
          <h2 className="dev-h">Parts of this URL</h2>
          <table className="dev-table">
            <tbody>
              <tr><th>Protocol</th><td className="mono">{parts.protocol}</td></tr>
              {parts.username && <tr><th>User</th><td className="mono">{parts.username}</td></tr>}
              <tr><th>Host</th><td className="mono">{parts.host}</td></tr>
              {parts.port && <tr><th>Port</th><td className="mono">{parts.port}</td></tr>}
              <tr><th>Path</th><td className="mono">{parts.path}</td></tr>
              {parts.hash && <tr><th>Fragment</th><td className="mono">#{parts.hash}</td></tr>}
            </tbody>
          </table>
          {parts.params.length > 0 && (
            <>
              <h2 className="dev-h">Query parameters ({parts.params.length})</h2>
              <table className="dev-table">
                <tbody>
                  {parts.params.map(([k, v], i) => (
                    <tr key={i}>
                      <th className="mono">{k}</th>
                      <td className="mono">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      )}
    </div>
  );
}
