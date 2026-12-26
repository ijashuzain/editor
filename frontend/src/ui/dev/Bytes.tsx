import { useMemo, useState } from 'react';
import { ArrowDownUp, Trash2 } from 'lucide-react';
import { codesToText, textToCodes } from '../../dev/bytes';
import type { ByteFormat } from '../../dev/bytes';
import { Bar, Check, CopyButton, Pane, Seg } from './parts';

const FORMATS: { id: ByteFormat; label: string }[] = [
  { id: 'binary', label: 'Binary' },
  { id: 'hex', label: 'Hex' },
  { id: 'octal', label: 'Octal' },
  { id: 'decimal', label: 'Decimal' },
];

export function BytesTool() {
  const [dir, setDir] = useState<'encode' | 'decode'>('encode');
  const [format, setFormat] = useState<ByteFormat>('binary');
  const [spaced, setSpaced] = useState(true);
  const [input, setInput] = useState('');
  const name = FORMATS.find((f) => f.id === format)!.label.toLowerCase();

  const result = useMemo(() => {
    if (!input) return { text: '', note: '' };
    if (dir === 'encode') {
      const bytes = new TextEncoder().encode(input).length;
      const chars = [...input].length;
      return { text: textToCodes(input, format, { spaced: spaced || format === 'octal' || format === 'decimal', upper: format === 'hex' }), note: `${chars} character${chars === 1 ? '' : 's'} · ${bytes} byte${bytes === 1 ? '' : 's'}` };
    }
    const r = codesToText(input, format);
    return r.ok ? { text: r.text, note: `${r.bytes} byte${r.bytes === 1 ? '' : 's'} · ${[...r.text].length} characters` } : { text: '', note: '', error: r.error };
  }, [dir, format, spaced, input]);

  return (
    <div className="dev">
      <Bar>
        <Seg label="Direction" value={dir} onChange={setDir} options={[{ id: 'encode', label: 'Text to code' }, { id: 'decode', label: 'Code to text' }]} />
        <Seg label="Format" value={format} onChange={setFormat} options={FORMATS} />
        {dir === 'encode' && (format === 'binary' || format === 'hex') && (
          <Check checked={spaced} onChange={setSpaced}>
            Space between bytes
          </Check>
        )}
      </Bar>
      <Pane
        label={dir === 'encode' ? 'Text' : `${FORMATS.find((f) => f.id === format)!.label} to turn into text`}
        value={input}
        onChange={setInput}
        rows={5}
        mono={dir === 'decode'}
        invalid={!!result.error}
        placeholder={dir === 'encode' ? 'For example: Hi 👋' : format === 'binary' ? 'For example: 01001000 01101001' : format === 'hex' ? 'For example: 48 69' : format === 'octal' ? 'For example: 110 151' : 'For example: 72 105'}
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
        <p className="dev-status">
          <span className="bad">{result.error}</span>
        </p>
      ) : (
        <>
          <Pane
            label={dir === 'encode' ? `UTF-8 bytes in ${name}` : 'Text'}
            value={result.text}
            readOnly
            rows={5}
            mono={dir === 'encode'}
            placeholder="The result shows here."
            actions={<CopyButton text={result.text} />}
          />
          <p className="dev-status" role="status">
            {result.note && <span className="ok">{result.note}</span>}
          </p>
        </>
      )}
    </div>
  );
}
