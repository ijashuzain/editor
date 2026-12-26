import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { bitLength, groupSize, parseBase, toBase } from '../../dev/base';
import { Bar, Check, CopyButton } from './parts';

const FIXED = [
  { base: 2, label: 'Binary', hint: 'base 2' },
  { base: 8, label: 'Octal', hint: 'base 8' },
  { base: 10, label: 'Decimal', hint: 'base 10' },
  { base: 16, label: 'Hexadecimal', hint: 'base 16' },
];

const CUSTOM_BASES = Array.from({ length: 35 }, (_, i) => i + 2);

export function NumberBaseTool() {
  // The row being typed in keeps its own text; every other row is written from the value.
  const [source, setSource] = useState<{ row: string; base: number; text: string }>({ row: '10', base: 10, text: '' });
  const [custom, setCustom] = useState(36);
  const [upper, setUpper] = useState(true);
  const [group, setGroup] = useState(false);

  const parsed = useMemo(() => (source.text.trim() ? parseBase(source.text, source.base) : null), [source]);
  const value = parsed?.ok ? parsed.value : null;

  const rows = [...FIXED.map((f) => ({ ...f, row: String(f.base) })), { base: custom, label: 'Custom', hint: `base ${custom}`, row: 'custom' }];
  const shown = (base: number) => (value === null ? '' : toBase(value, base, { upper, group: group ? groupSize(base) : 0 }));
  const plain = (base: number) => (value === null ? '' : toBase(value, base, { upper }));

  return (
    <div className="dev">
      <Bar>
        <Check checked={upper} onChange={setUpper}>
          Capital letters (A to Z)
        </Check>
        <Check checked={group} onChange={setGroup}>
          Group digits
        </Check>
        {source.text && (
          <button className="btn" onClick={() => setSource({ ...source, text: '' })}>
            <Trash2 size={15} strokeWidth={1.5} /> Clear
          </button>
        )}
      </Bar>
      <div className="dev-card nb-rows">
        {rows.map((r) => {
          const editing = source.row === r.row;
          const id = `nb-${r.row}`;
          return (
            <div className="nb-row" key={r.row}>
              <label htmlFor={id} className="nb-label">
                <span>{r.label}</span>
                {r.row === 'custom' ? (
                  <select
                    className="dev-select"
                    aria-label="Custom base"
                    value={custom}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      // Keep the number when the custom row is the one being typed in.
                      if (source.row === 'custom' && value !== null) setSource({ row: 'custom', base: next, text: toBase(value, next, { upper }) });
                      setCustom(next);
                    }}
                  >
                    {CUSTOM_BASES.map((b) => (
                      <option key={b} value={b}>
                        base {b}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="muted">{r.hint}</span>
                )}
              </label>
              <input
                id={id}
                className={`dev-field mono${editing && parsed && !parsed.ok ? ' invalid' : ''}`}
                value={editing ? source.text : shown(r.base)}
                placeholder={r.base === 10 ? 'Type a number in any row, for example 255' : ''}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                inputMode={r.base <= 10 ? 'numeric' : 'text'}
                onChange={(e) => setSource({ row: r.row, base: r.base, text: e.target.value })}
              />
              <CopyButton text={plain(r.base)} className="btn outline" />
            </div>
          );
        })}
      </div>
      <div className="dev-status" role="status">
        {parsed && !parsed.ok && <span className="bad">{parsed.error}</span>}
        {value !== null && (
          <span className="ok">
            {bitLength(value)} bit{bitLength(value) === 1 ? '' : 's'}
            {value < 0n ? ' plus the minus sign' : ''} · {plain(10).replace('-', '').length} decimal digit{plain(10).replace('-', '').length === 1 ? '' : 's'}
          </span>
        )}
      </div>
    </div>
  );
}
