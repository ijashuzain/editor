import { useEffect } from 'react';
import { CircleCheck, Download, Info, PenLine, X } from 'lucide-react';
import { saveBytes } from '../actions';
import { useEditor } from '../store';
import { AD_SLOTS, AdSlot } from './AdSlot';

const fmtSize = (n: number) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`);

/** Shown after a download: confirms the file, offers it again, and holds the one ad space. */
export function ReadyPanel() {
  const ready = useEditor((s) => s.ready);
  const close = () => useEditor.setState({ ready: null });

  useEffect(() => {
    if (!ready) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ready]);

  if (!ready) return null;
  return (
    <>
      <div className="overlay-bg" onClick={close} />
      <div className="dialog ready-panel" role="dialog" aria-modal="true" aria-labelledby="ready-title">
        <div className="dialog-head">
          <h2 id="ready-title" className="row">
            <CircleCheck size={20} strokeWidth={1.75} className="ok-icon" /> Your PDF is ready
          </h2>
          <button className="btn icon" aria-label="Close" onClick={close}>
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>
        <p className="muted ready-meta">
          <b>{ready.name}</b> · {ready.pages} {ready.pages === 1 ? 'page' : 'pages'} · {fmtSize(ready.bytes.byteLength)}. The download has started.
        </p>
        {ready.notes.length > 0 && (
          <ul className="ready-notes">
            {ready.notes.map((n) => (
              <li key={n}>
                <Info size={14} strokeWidth={1.75} /> {n}
              </li>
            ))}
          </ul>
        )}
        <div className="dialog-foot">
          <button className="btn" onClick={close}>
            <PenLine size={15} strokeWidth={1.5} /> Keep editing
          </button>
          <span className="spacer" />
          <button className="btn primary" onClick={() => saveBytes(ready.name, ready.bytes)}>
            <Download size={15} strokeWidth={1.75} /> Download again
          </button>
        </div>
        <AdSlot slot={AD_SLOTS.download} className="ready-ad" />
      </div>
    </>
  );
}
