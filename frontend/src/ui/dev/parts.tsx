// Small shared pieces of the developer tools: panes, toggles and copy/download.

import { useId } from 'react';
import type { ReactNode } from 'react';
import { Check as CheckIcon, Copy, Download } from 'lucide-react';
import { useState } from 'react';
import { saveBytes } from '../../actions';
import { track } from '../../analytics';
import { useEditor } from '../../store';

export const toast = (text: string, kind?: 'error' | 'ok' | 'info') => useEditor.getState().toast(text, kind);

/** Copies text, with a fallback for browsers that block the clipboard API. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    if (!ok) {
      toast('Your browser blocked copying. Select the text and copy it yourself.', 'error');
      return false;
    }
  }
  track('export');
  return true;
}

export function CopyButton({ text, label = 'Copy', disabled, className = 'btn outline' }: { text: string; label?: string; disabled?: boolean; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className={className}
      disabled={disabled || !text}
      onClick={async () => {
        if (await copyText(text)) {
          setDone(true);
          setTimeout(() => setDone(false), 1200);
        }
      }}
    >
      {done ? <CheckIcon size={15} strokeWidth={1.5} /> : <Copy size={15} strokeWidth={1.5} />} {done ? 'Copied' : label}
    </button>
  );
}

export function DownloadButton({ name, data, type, label = 'Download', disabled }: { name: string; data: string | Uint8Array; type: string; label?: string; disabled?: boolean }) {
  return (
    <button
      className="btn outline"
      disabled={disabled || !data.length}
      onClick={() => saveBytes(name, typeof data === 'string' ? new TextEncoder().encode(data) : data, type)}
    >
      <Download size={15} strokeWidth={1.5} /> {label}
    </button>
  );
}

export function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="dev-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.id)} role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="dev-check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}

/** A labelled text area with its own buttons above it. */
export function Pane({
  label,
  value,
  onChange,
  placeholder,
  readOnly,
  actions,
  rows = 12,
  invalid,
  taRef,
  mono = true,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  readOnly?: boolean;
  actions?: ReactNode;
  rows?: number;
  invalid?: boolean;
  taRef?: React.Ref<HTMLTextAreaElement>;
  mono?: boolean;
}) {
  const id = useId();
  return (
    <div className="dev-pane">
      <div className="dev-pane-head">
        <label htmlFor={id}>{label}</label>
        <span className="spacer" />
        {actions}
      </div>
      <textarea
        id={id}
        ref={taRef}
        className={`dev-text${mono ? ' mono' : ''}${invalid ? ' invalid' : ''}`}
        value={value}
        rows={rows}
        readOnly={readOnly}
        placeholder={placeholder}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        onChange={(e) => onChange?.(e.target.value)}
      />
    </div>
  );
}

export function Bar({ children }: { children: ReactNode }) {
  return <div className="dev-bar">{children}</div>;
}

export const fmtBytes = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`);
