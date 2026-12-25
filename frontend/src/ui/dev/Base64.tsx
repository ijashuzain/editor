import { useEffect, useMemo, useState } from 'react';
import { ArrowDownUp, FileUp, Trash2, X } from 'lucide-react';
import { pickFile } from '../../actions';
import { track } from '../../analytics';
import { Base64Error, bytesToBase64, cleanBase64, decodeText, encodeText, extFor, sniff } from '../../dev/base64';
import { Bar, Check, CopyButton, DownloadButton, Pane, Seg, fmtBytes, toast } from './parts';

export const MAX_FILE = 25 * 1024 * 1024;

export function Base64Tool() {
  const [mode, setMode] = useState<'encode' | 'decode'>('encode');
  const [input, setInput] = useState('');
  const [urlSafe, setUrlSafe] = useState(false);
  const [dataUrl, setDataUrl] = useState(false);
  const [file, setFile] = useState<{ name: string; type: string; bytes: Uint8Array } | null>(null);

  const result = useMemo((): { text: string; error?: string; bytes?: Uint8Array; binary?: boolean; mime?: string } => {
    if (mode === 'encode') {
      if (file) {
        const b64 = bytesToBase64(file.bytes, urlSafe && !dataUrl);
        return { text: dataUrl ? `data:${file.type || 'application/octet-stream'};base64,${b64}` : b64 };
      }
      return { text: input ? encodeText(input, urlSafe) : '' };
    }
    if (!input.trim()) return { text: '' };
    try {
      const d = decodeText(input);
      const mime = cleanBase64(input).mime;
      return { text: d.binary ? '' : d.text, bytes: d.bytes, binary: d.binary, mime };
    } catch (e) {
      return { text: '', error: e instanceof Base64Error ? e.message : 'This is not valid Base64.' };
    }
  }, [mode, input, urlSafe, dataUrl, file]);

  const kind = result.binary && result.bytes ? (result.mime ? { mime: result.mime, ext: extFor(result.mime) } : sniff(result.bytes)) : null;
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!kind || !kind.mime.startsWith('image/') || !result.bytes) return setPreview(null);
    const url = URL.createObjectURL(new Blob([result.bytes as BlobPart], { type: kind.mime }));
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [result.bytes, kind?.mime]); // eslint-disable-line react-hooks/exhaustive-deps

  const openFile = async () => {
    const [f] = await pickFile('*/*');
    if (!f) return;
    if (f.size > MAX_FILE) return toast('Pick a file under 25 MB; Base64 of bigger files is too long to use.', 'error');
    setFile({ name: f.name, type: f.type, bytes: new Uint8Array(await f.arrayBuffer()) });
    setMode('encode');
    track('file');
  };

  const swap = () => {
    if (mode === 'encode' && file) return;
    setInput(mode === 'encode' ? result.text : result.binary ? '' : result.text);
    setMode(mode === 'encode' ? 'decode' : 'encode');
  };

  return (
    <div className="dev">
      <Bar>
        <Seg label="Direction" value={mode} onChange={(m) => { setMode(m); setFile(null); }} options={[{ id: 'encode', label: 'Encode' }, { id: 'decode', label: 'Decode' }]} />
        {mode === 'encode' && (
          <Check checked={urlSafe} onChange={setUrlSafe}>
            URL-safe
          </Check>
        )}
        {mode === 'encode' && file && (
          <Check checked={dataUrl} onChange={setDataUrl}>
            As data: URL
          </Check>
        )}
      </Bar>
      {mode === 'encode' && file ? (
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
          label={mode === 'encode' ? 'Text to encode' : 'Base64 to decode'}
          value={input}
          onChange={setInput}
          invalid={!!result.error}
          rows={8}
          placeholder={mode === 'encode' ? 'Type or paste text' : 'Paste Base64, URL-safe Base64 or a data: URL'}
          actions={
            <>
              {mode === 'encode' && (
                <button className="btn" onClick={openFile}>
                  <FileUp size={15} strokeWidth={1.5} /> Open file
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
      )}
      <div className="dev-swap">
        <button className="btn" onClick={swap} disabled={(mode === 'encode' && !!file) || !!result.binary} title="Use the result as the input">
          <ArrowDownUp size={15} strokeWidth={1.5} /> Swap
        </button>
      </div>
      {result.error ? (
        <p className="dev-status"><span className="bad">{result.error}</span></p>
      ) : kind && result.bytes ? (
        <div className="dev-file decoded">
          {preview && <img className="checker" src={preview} alt="Decoded image" />}
          <div>
            <b>This is a file, not text</b>
            <span className="muted"> · {kind.ext.toUpperCase()} · {fmtBytes(result.bytes.length)}</span>
          </div>
          <span className="spacer" />
          <DownloadButton name={`decoded.${kind.ext}`} data={result.bytes} type={kind.mime} label="Download file" />
        </div>
      ) : (
        <Pane
          label="Result"
          value={result.text}
          readOnly
          rows={8}
          placeholder={mode === 'encode' ? 'The Base64 shows here.' : 'The decoded text shows here.'}
          actions={
            <>
              {result.text && <span className="muted dev-count">{fmtBytes(new TextEncoder().encode(result.text).length)}</span>}
              <CopyButton text={result.text} />
            </>
          }
        />
      )}
    </div>
  );
}
