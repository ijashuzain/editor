// Pieces shared by the office tools: labelled fields, drafts kept in this
// browser, downloads, and printing one sheet of paper.

import { useEffect, useRef, useState } from 'react';
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { useEditor } from '../../store';
import { track } from '../../analytics';
import { loadDraft, saveDraft } from '../../office/storage';
import type { Paper } from '../../office/invoice';

export const toast = (text: string, kind: 'info' | 'error' | 'ok' = 'info') => useEditor.getState().toast(text, kind);

export function download(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  track('export');
}

/** State that is saved in this browser a moment after each change. */
export function useDraft<T>(key: string, normalize: (v: unknown) => T, fallback: () => T): [T, (next: T | ((cur: T) => T)) => void, boolean] {
  const [value, setValue] = useState<T>(() => loadDraft(key, normalize, fallback));
  const [saveFailed, setSaveFailed] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => setSaveFailed(!saveDraft(key, value)), 400);
    return () => clearTimeout(t);
  }, [key, value]);
  return [value, setValue, saveFailed];
}

export function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`off-field${wide ? ' wide' : ''}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Input({ value, onChange, ...rest }: { value: string; onChange: (v: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return <input className="off-input" value={value} onChange={(e) => onChange(e.target.value)} {...rest} />;
}

export function NumberInput({ value, onChange, min = 0, step = 'any', ...rest }: { value: number; onChange: (v: number) => void; min?: number; step?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'min' | 'step'>) {
  // Keep what is typed (for "1." or an empty box) and pass numbers on.
  const [text, setText] = useState(String(value));
  useEffect(() => {
    if (Number(text) !== value && !(text === '' && value === 0)) setText(String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <input
      className="off-input off-num"
      type="number"
      inputMode="decimal"
      min={min}
      step={step}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value);
        onChange(Number.isFinite(n) ? Math.max(min, n) : 0);
      }}
      {...rest}
    />
  );
}

export function Area({ value, onChange, rows = 3, ...rest }: { value: string; onChange: (v: string) => void; rows?: number } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'>) {
  return <textarea className="off-input" rows={rows} value={value} onChange={(e) => onChange(e.target.value)} {...rest} />;
}

/**
 * Prints one sheet: while `children` is set it is put straight under <body>,
 * everything else is hidden by the print styles, and the browser's print dialog
 * opens (where "Save as PDF" is one of the printers).
 */
export function usePrint(paper: Paper) {
  const [sheet, setSheet] = useState<ReactNode>(null);
  useEffect(() => {
    if (!sheet) return;
    document.body.classList.add('off-printing');
    const done = () => {
      document.body.classList.remove('off-printing');
      setSheet(null);
    };
    const t = setTimeout(() => {
      window.addEventListener('afterprint', done, { once: true });
      window.print();
      // Browsers whose print() doesn't block, and those that never send afterprint.
      setTimeout(done, 1000);
    }, 50);
    return () => {
      clearTimeout(t);
      window.removeEventListener('afterprint', done);
      document.body.classList.remove('off-printing');
    };
  }, [sheet]);
  const portal = sheet
    ? createPortal(
        <div className="off-print-root">
          <style>{`@page { size: ${paper === 'letter' ? 'letter' : 'A4'}; margin: 0; }`}</style>
          {sheet}
        </div>,
        document.body,
      )
    : null;
  return { print: (node: ReactNode) => (track('export'), setSheet(node)), portal };
}

/** Read an image the visitor picked into a PNG data URL no larger than `max` pixels a side. */
export async function imageToPng(file: File, max = 600): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Read a JSON or text file the visitor picked. */
export function readFileText(file: File): Promise<string> {
  return file.text();
}

export function SavedNote({ failed }: { failed: boolean }) {
  return <p className={`off-saved${failed ? ' warn' : ''}`}>{failed ? 'This browser isn’t letting us save, so download a copy before you leave.' : 'Saved in this browser only. Nothing is uploaded.'}</p>;
}
