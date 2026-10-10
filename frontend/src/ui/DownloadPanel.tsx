import { useEffect } from 'react';
import { CircleCheck, Download, Info, PenLine, X } from 'lucide-react';
import { closeDownloadPanel, saveBytes } from '../actions';
import { useEditor } from '../store';
import { AD_SLOTS, AdSlot } from './AdSlot';
import { ProgressSteps } from './Progress';

const fmtSize = (n: number) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`);

/**
 * Opens when Download is clicked. While the PDF is prepared it shows the real steps;
 * when it is ready the download starts and the panel offers it again. The ad space
 * stays in place across both phases, so the unit loads once.
 */
export function DownloadPanel() {
  const dl = useEditor((s) => s.dl);

  useEffect(() => {
    if (!dl) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeDownloadPanel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [!!dl]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!dl) return null;
  const ready = dl.phase === 'ready' && dl.bytes;
  return (
    <>
      <div className="overlay-bg" onClick={ready ? closeDownloadPanel : undefined} />
      <div className="dialog ready-panel" role="dialog" aria-modal="true" aria-labelledby="dl-title">
        <div className="dialog-head">
          <h2 id="dl-title" className="row">
            {ready ? <CircleCheck size={20} strokeWidth={1.75} className="ok-icon" /> : <span className="spin" />}
            {ready ? 'Your PDF is ready' : 'Preparing your PDF'}
          </h2>
          <button className="btn icon" aria-label={ready ? 'Close' : 'Cancel'} onClick={closeDownloadPanel}>
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        {ready ? (
          <>
            <p className="muted ready-meta">
              <b>{dl.name}</b> · {dl.pages} {dl.pages === 1 ? 'page' : 'pages'} · {fmtSize(dl.bytes!.byteLength)}. The download has started.
            </p>
            {dl.notes.length > 0 && (
              <ul className="ready-notes">
                {dl.notes.map((n) => (
                  <li key={n}>
                    <Info size={14} strokeWidth={1.75} /> {n}
                  </li>
                ))}
              </ul>
            )}
            <div className="dialog-foot">
              <button className="btn" onClick={closeDownloadPanel}>
                <PenLine size={15} strokeWidth={1.5} /> Keep editing
              </button>
              <span className="spacer" />
              <button className="btn primary" onClick={() => saveBytes(dl.name, dl.bytes!)}>
                <Download size={15} strokeWidth={1.75} /> Download again
              </button>
            </div>
          </>
        ) : (
          <ProgressSteps steps={dl.steps} />
        )}

        <AdSlot slot={AD_SLOTS.download} className="ready-ad" />
      </div>
    </>
  );
}
