// Small shared pieces of the calculator pages: labelled number fields, tabs,
// segmented choices and the result panel.

import { useId } from 'react';
import type { ReactNode } from 'react';
import { Copy } from 'lucide-react';
import { copyText } from '../everyday/copy';

export function Field({
  label,
  value,
  onChange,
  prefix,
  suffix,
  hint,
  error,
  type = 'number',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  prefix?: string;
  suffix?: string;
  hint?: ReactNode;
  error?: string | null;
  type?: 'number' | 'date';
}) {
  const id = useId();
  return (
    <div className="cx-field">
      <label htmlFor={id}>{label}</label>
      <div className={`cx-input${error ? ' bad' : ''}`}>
        {prefix && <span className="cx-affix">{prefix}</span>}
        <input
          id={id}
          type={type === 'date' ? 'date' : 'text'}
          inputMode={type === 'number' ? 'decimal' : undefined}
          autoComplete="off"
          value={value}
          aria-invalid={!!error || undefined}
          onChange={(e) => onChange(e.target.value)}
        />
        {suffix && <span className="cx-affix">{suffix}</span>}
      </div>
      {error ? <span className="cx-err">{error}</span> : hint ? <span className="note">{hint}</span> : null}
    </div>
  );
}

export function Tabs<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="cx-tabs" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} role="tab" aria-selected={o.id === value} className="cx-tab" onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Choice<T extends string | number>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="cx-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.id)} role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** The answer: a big figure with a copy button, and the details under it. */
export function Result({ label, value, copy, children }: { label: string; value: ReactNode; copy?: string; children?: ReactNode }) {
  return (
    <section className="cx-result" aria-live="polite">
      <div className="cx-main">
        <span className="cx-label">{label}</span>
        <output className="cx-value">{value}</output>
        {copy !== undefined && (
          <button className="btn icon cx-copy" aria-label={`Copy ${label.toLowerCase()}`} data-tip="Copy" onClick={() => copyText(copy)}>
            <Copy size={15} strokeWidth={1.5} />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

/** Label and figure pairs under a result. */
export function Lines({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <dl className="cx-lines">
      {rows.map(([k, v], i) => (
        <div key={i}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="cx-empty">{children}</p>;
}
