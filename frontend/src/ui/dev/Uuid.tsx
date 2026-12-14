import { useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { formatUuid, inspectUuid, uuidV4, uuidV7 } from '../../dev/uuid';
import { Bar, Check, CopyButton, DownloadButton, Pane, Seg } from './parts';

export function UuidTool() {
  const [version, setVersion] = useState<4 | 7>(4);
  const [count, setCount] = useState(1);
  const [upper, setUpper] = useState(false);
  const [hyphens, setHyphens] = useState(true);
  const [braces, setBraces] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const [check, setCheck] = useState('');

  const make = () => setIds(Array.from({ length: count }, () => (version === 7 ? uuidV7() : uuidV4())));
  useEffect(make, [version, count]); // eslint-disable-line react-hooks/exhaustive-deps

  const text = ids.map((u) => formatUuid(u, { upper, hyphens, braces })).join('\n');
  const info = useMemo(() => (check.trim() ? inspectUuid(check) : undefined), [check]);

  return (
    <div className="dev">
      <Bar>
        <Seg label="Version" value={version} onChange={setVersion} options={[{ id: 4, label: 'Version 4 (random)' }, { id: 7, label: 'Version 7 (by time)' }]} />
        <label className="dev-num">
          How many
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={1000}
            value={count}
            onChange={(e) => setCount(Math.max(1, Math.min(1000, Math.floor(Number(e.target.value)) || 1)))}
          />
        </label>
      </Bar>
      <Bar>
        <Check checked={upper} onChange={setUpper}>Uppercase</Check>
        <Check checked={hyphens} onChange={setHyphens}>Hyphens</Check>
        <Check checked={braces} onChange={setBraces}>Braces {'{ }'}</Check>
      </Bar>
      {count === 1 ? (
        <div className="dev-one">
          <output className="mono">{text}</output>
          <CopyButton text={text} />
          <button className="btn outline" onClick={make}>
            <RefreshCw size={15} strokeWidth={1.5} /> New
          </button>
        </div>
      ) : (
        <Pane
          label={`${ids.length} UUIDs`}
          value={text}
          readOnly
          rows={Math.min(14, ids.length + 1)}
          actions={
            <>
              <button className="btn" onClick={make}>
                <RefreshCw size={15} strokeWidth={1.5} /> New
              </button>
              <CopyButton text={text} label="Copy all" />
              <DownloadButton name="uuids.txt" data={text + '\n'} type="text/plain" />
            </>
          }
        />
      )}
      <div className="dev-card">
        <h2 className="dev-h">Check a UUID</h2>
        <input className="dev-field mono" value={check} onChange={(e) => setCheck(e.target.value)} placeholder="Paste a UUID to see its version" spellCheck={false} aria-label="UUID to check" />
        {info === null && <p className="dev-status"><span className="bad">This is not a UUID: it needs 32 hex digits.</span></p>}
        {info && (
          <table className="dev-table">
            <tbody>
              <tr><th>Standard form</th><td className="mono">{info.canonical}</td></tr>
              <tr><th>Version</th><td>{info.version > 0 && info.version < 15 ? `${info.version} · ${info.note}` : info.note}</td></tr>
              <tr><th>Variant</th><td>{info.variant}</td></tr>
              {info.time && !Number.isNaN(info.time.getTime()) && (
                <tr><th>Made at</th><td>{info.time.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' })} <span className="muted mono">({info.time.toISOString()})</span></td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
