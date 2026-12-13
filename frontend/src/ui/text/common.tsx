// Pieces shared by the text tools: a text box that survives a reload of the tab,
// and the open / copy / download / clear buttons.

import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Copy, Download, FolderOpen, X } from 'lucide-react';
import { useEditor } from '../../store';
import { track } from '../../analytics';

const KEY = 'editor.text.';
/** Bigger files would make typing slow; this is about 2,000 pages of text. */
const MAX_FILE = 5 * 1024 * 1024;
const MAX_SAVED = 1024 * 1024;

const toast = (text: string, kind: 'info' | 'error' | 'ok' = 'info') => useEditor.getState().toast(text, kind);

function readSaved(key: string, initial: string): string {
  try {
    return sessionStorage.getItem(KEY + key) ?? initial;
  } catch {
    return initial;
  }
}

/** Text kept in this tab (sessionStorage), so a reload doesn't lose it; cleared when the tab closes. */
export function useStoredText(key: string, initial = ''): [string, (v: string) => void] {
  const [value, setValue] = useState(() => readSaved(key, initial));
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      try {
        if (!value || value.length > MAX_SAVED) sessionStorage.removeItem(KEY + key);
        else sessionStorage.setItem(KEY + key, value);
      } catch {
        /* storage full or blocked: nothing to do */
      }
    }, 400);
    return () => clearTimeout(timer.current);
  }, [key, value]);
  return [value, setValue];
}

export async function copyText(text: string) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    toast('Copied.', 'ok');
    track('export');
  } catch {
    toast('Your browser blocked copying. Select the text and press Ctrl+C (Cmd+C on a Mac).', 'error');
  }
}

export function downloadText(name: string, text: string, type = 'text/plain') {
  if (!text) return;
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  track('export');
}

const ACCEPT = 'text/*,.txt,.md,.markdown,.csv,.tsv,.json,.xml,.html,.htm,.css,.js,.jsx,.ts,.tsx,.py,.java,.c,.cpp,.h,.cs,.go,.rs,.php,.rb,.swift,.kt,.dart,.sql,.yml,.yaml,.toml,.ini,.log,.srt,.vtt';

/** Ask for a text file and read it; null when cancelled or unreadable. */
export function openTextFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = ACCEPT;
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      resolve(await readTextFile(file));
    };
    input.click();
  });
}

export async function readTextFile(file: File): Promise<string | null> {
  if (file.size > MAX_FILE) {
    toast('That file is over 5 MB. Open a smaller text file.', 'error');
    return null;
  }
  const text = await file.text();
  // A NUL character almost always means a binary file such as a Word document or a PDF.
  if (text.includes('\u0000')) {
    toast('That doesn’t look like a text file. Copy the text out of the document and paste it here.', 'error');
    return null;
  }
  track('file');
  return text;
}

export function TextBox({
  label,
  value,
  onChange,
  placeholder,
  rows = 12,
  readOnly,
  mono,
  hideLabel,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  rows?: number;
  readOnly?: boolean;
  mono?: boolean;
  hideLabel?: boolean;
}) {
  const id = useId();
  const [over, setOver] = useState(false);
  return (
    <div className="txt-field">
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'txt-label'}>
        {label}
      </label>
      <textarea
        id={id}
        className={`txt-area${mono ? ' mono' : ''}${over ? ' over' : ''}`}
        value={value}
        rows={rows}
        placeholder={placeholder}
        readOnly={readOnly}
        spellCheck={!readOnly && !mono}
        onChange={(e) => onChange?.(e.target.value)}
        // A text file dropped on the box opens in it.
        onDragOver={(e) => {
          if (readOnly || !e.dataTransfer.types.includes('Files')) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={async (e) => {
          if (readOnly || !e.dataTransfer.files.length) return;
          e.preventDefault();
          e.stopPropagation();
          setOver(false);
          const t = await readTextFile(e.dataTransfer.files[0]);
          if (t !== null) onChange?.(t);
        }}
      />
    </div>
  );
}

/** A row of buttons under a text box. */
export function Bar({ children }: { children: ReactNode }) {
  return <div className="txt-bar">{children}</div>;
}

export function OpenButton({ onText }: { onText: (t: string) => void }) {
  return (
    <button className="btn outline" onClick={async () => {
      const t = await openTextFile();
      if (t !== null) onText(t);
    }}>
      <FolderOpen size={15} strokeWidth={1.5} /> Open file
    </button>
  );
}

export function CopyButton({ text, primary, label = 'Copy' }: { text: string; primary?: boolean; label?: string }) {
  return (
    <button className={`btn ${primary ? 'primary' : 'outline'}`} disabled={!text} onClick={() => copyText(text)}>
      <Copy size={15} strokeWidth={1.5} /> {label}
    </button>
  );
}

export function DownloadButton({ text, name, type }: { text: string; name: string; type?: string }) {
  return (
    <button className="btn outline" disabled={!text} onClick={() => downloadText(name, text, type)}>
      <Download size={15} strokeWidth={1.5} /> Download
    </button>
  );
}

export function ClearButton({ disabled, onClear }: { disabled: boolean; onClear: () => void }) {
  return (
    <button className="btn" disabled={disabled} onClick={onClear}>
      <X size={15} strokeWidth={1.5} /> Clear
    </button>
  );
}

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="txt-check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}

/** A choice of a few options, shown as joined buttons. */
export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="txt-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} role="radio" aria-checked={o.id === value} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
