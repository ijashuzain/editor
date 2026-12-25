import { useEffect, useMemo, useState } from 'react';
import { Check as CheckIcon, FileUp, Trash2, X } from 'lucide-react';
import { pickFile } from '../../actions';
import { track } from '../../analytics';
import { ALGOS, digest, hasHmac, hmac, sameHash, toBase64, toHex } from '../../dev/hash';
import type { HashAlgo } from '../../dev/hash';
import { Bar, Check, CopyButton, Pane, Seg, fmtBytes, toast } from './parts';

export const MAX_FILE = 500 * 1024 * 1024;

type Out = 'hex' | 'HEX' | 'base64';
interface Row {
  algo: HashAlgo;
  hex: string;
  b64: string;
}

export function HashTool() {
  const [input, setInput] = useState('');
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [out, setOut] = useState<Out>('hex');
  const [useKey, setUseKey] = useState(false);
  const [key, setKey] = useState('');
  const [expected, setExpected] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);

  const keyed = useKey && key.length > 0;
  const algos = useMemo(() => ALGOS.filter((a) => !keyed || hasHmac(a.id)), [keyed]);

  useEffect(() => {
    let live = true;
    const data = file ? file.bytes : new TextEncoder().encode(input);
    if (!file && !input) {
      setRows([]);
      return;
    }
    setBusy(true);
    const k = new TextEncoder().encode(key);
    Promise.all(
      algos.map(async (a) => {
        const b = keyed ? await hmac(a.id, k, data) : await digest(a.id, data);
        return { algo: a.id, hex: toHex(b), b64: toBase64(b) };
      }),
    )
      .then((r) => live && setRows(r))
      .catch(() => live && toast('Your browser could not make these hashes. Web Crypto needs a secure (https) page.', 'error'))
      .finally(() => live && setBusy(false));
    return () => {
      live = false;
    };
  }, [input, file, key, keyed, algos]);

  const show = (r: Row) => (out === 'base64' ? r.b64 : out === 'HEX' ? r.hex.toUpperCase() : r.hex);
  const anyMatch = expected.trim() && rows.some((r) => sameHash(expected, r.hex, r.b64));

  const openFile = async () => {
    const [f] = await pickFile('*/*');
    if (!f) return;
    if (f.size > MAX_FILE) return toast('Pick a file under 500 MB. Bigger files are too much for a browser tab.', 'error');
    setFile({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
    track('file');
  };

  return (
    <div className="dev">
      {file ? (
        <div className="dev-file">
          <b>{file.name}</b>
          <span className="muted mono">{fmtBytes(file.bytes.length)}</span>
          <span className="spacer" />
          <button className="btn icon" aria-label="Remove file" onClick={() => setFile(null)}>
            <X size={15} strokeWidth={1.5} />
          </button>
        </div>
      ) : (
        <Pane
          label="Text to hash"
          value={input}
          onChange={setInput}
          rows={5}
          mono={false}
          placeholder="Type or paste text, or open a file to get its checksum"
          actions={
            <>
              <button className="btn" onClick={openFile}>
                <FileUp size={15} strokeWidth={1.5} /> Open file
              </button>
              {input && (
                <button className="btn icon" aria-label="Clear" title="Clear" onClick={() => setInput('')}>
                  <Trash2 size={15} strokeWidth={1.5} />
                </button>
              )}
            </>
          }
        />
      )}
      <Bar>
        <Seg label="Output" value={out} onChange={setOut} options={[{ id: 'hex', label: 'hex' }, { id: 'HEX', label: 'HEX' }, { id: 'base64', label: 'Base64' }]} />
        <Check checked={useKey} onChange={setUseKey}>
          HMAC with a secret key
        </Check>
      </Bar>
      {useKey && (
        <input
          className="dev-field mono"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="Secret key"
          aria-label="Secret key for HMAC"
          spellCheck={false}
          autoComplete="off"
        />
      )}
      <ul className="hash-list" aria-busy={busy}>
        {algos.map((a) => {
          const r = rows.find((x) => x.algo === a.id);
          const match = r && expected.trim() && sameHash(expected, r.hex, r.b64);
          return (
            <li key={a.id} className={match ? 'match' : undefined}>
              <span className="hash-name">
                {keyed ? `HMAC-${a.label}` : a.label}
                {a.weak && !keyed && <span className="muted hash-note" title="Fine for checksums, not for passwords or signatures"> · not for security</span>}
              </span>
              <code className="mono">{r ? show(r) : <span className="faint">—</span>}</code>
              {match && <CheckIcon size={16} strokeWidth={2} className="hash-ok" aria-label="Matches" />}
              <CopyButton text={r ? show(r) : ''} />
            </li>
          );
        })}
      </ul>
      <div className="dev-card">
        <h2 className="dev-h">Compare with a hash</h2>
        <input
          className={`dev-field mono${expected.trim() && rows.length && !anyMatch ? ' invalid' : ''}`}
          value={expected}
          onChange={(e) => setExpected(e.target.value)}
          placeholder="Paste the checksum from the download page"
          aria-label="Hash to compare"
          spellCheck={false}
        />
        {expected.trim() && rows.length > 0 && (
          <p className="dev-status inline">
            {anyMatch ? (
              <span className="ok">It matches the {rows.filter((r) => sameHash(expected, r.hex, r.b64)).map((r) => ALGOS.find((a) => a.id === r.algo)!.label).join(' and ')} hash.</span>
            ) : (
              <span className="bad">No match. The file or text is different, or the hash is for another algorithm.</span>
            )}
          </p>
        )}
      </div>
    </div>
  );
}
