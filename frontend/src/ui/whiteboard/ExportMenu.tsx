// Download the board as PNG, SVG, PDF, or as a board file that opens here again.

import { useEffect, useRef, useState } from 'react';
import { Download, FileImage, FileJson, FileText, Image as ImageIcon } from 'lucide-react';
import { saveBytes } from '../../actions';
import { useEditor } from '../../store';
import { pdfBlob, pngBlob, svgBlob } from '../../whiteboard/export';
import { toFile } from '../../whiteboard/file';
import { useBoard } from './state';

const fileName = (name: string) =>
  (name.trim() || 'whiteboard')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);

export function ExportMenu() {
  const [open, setOpen] = useState(false);
  const [transparent, setTransparent] = useState(false);
  const [onlySel, setOnlySel] = useState(false);
  const [busy, setBusy] = useState(false);
  const hasSel = useBoard((s) => s.selected.length > 0);
  const empty = useBoard((s) => s.elements.length === 0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('pointerdown', away);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);

  const run = async (kind: 'png' | 'svg' | 'pdf' | 'board') => {
    const s = useBoard.getState();
    const ids = new Set(s.selected);
    const els = onlySel && hasSel ? s.elements.filter((e) => ids.has(e.id)) : s.elements;
    const name = fileName(s.name);
    const opts = { background: transparent && kind !== 'pdf' ? null : '#ffffff' };
    setBusy(true);
    try {
      if (kind === 'board') saveBytes(`${name}.board.json`, new Blob([toFile(s.name, els, s.files)], { type: 'application/json' }));
      else if (kind === 'svg') saveBytes(`${name}.svg`, svgBlob(els, s.files, opts));
      else if (kind === 'png') saveBytes(`${name}.png`, (await pngBlob(els, s.files, opts)).blob);
      else saveBytes(`${name}.pdf`, await pdfBlob(els, s.files, opts));
      setOpen(false);
    } catch (e) {
      useEditor.getState().toast((e as Error).message || 'Couldn’t export this board.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="wb-export" ref={ref}>
      <button className="btn primary" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Download size={15} strokeWidth={1.75} /> Export
      </button>
      {open && (
        <div className="wb-menu" role="menu">
          <button className="btn" role="menuitem" disabled={busy || empty} onClick={() => run('png')}>
            <ImageIcon size={15} strokeWidth={1.5} /> PNG image
          </button>
          <button className="btn" role="menuitem" disabled={busy || empty} onClick={() => run('svg')}>
            <FileImage size={15} strokeWidth={1.5} /> SVG image
          </button>
          <button className="btn" role="menuitem" disabled={busy || empty} onClick={() => run('pdf')}>
            <FileText size={15} strokeWidth={1.5} /> PDF
          </button>
          <button className="btn" role="menuitem" disabled={busy} onClick={() => run('board')}>
            <FileJson size={15} strokeWidth={1.5} /> Board file
          </button>
          <hr />
          <label className="wb-check">
            <input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} /> Transparent background
          </label>
          {hasSel && (
            <label className="wb-check">
              <input type="checkbox" checked={onlySel} onChange={(e) => setOnlySel(e.target.checked)} /> Only the selection
            </label>
          )}
          <p className="wb-menu-note">A board file opens here again with everything editable.</p>
        </div>
      )}
    </div>
  );
}
