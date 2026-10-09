import { Command } from 'cmdk';
import {
  Copy,
  Download,
  FilePlus,
  FileText,
  FileUp,
  Maximize2,
  Monitor,
  Moon,
  Redo2,
  RotateCcw,
  RotateCw,
  Search,
  Sun,
  Trash,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { download, fitZoom, insertPdfPages, scrollToPage, setTheme } from '../actions';
import { useEditor } from '../store';
import { TOOL_LIST, runTool } from './Editor';

export function CommandPalette({ onClose, openSignature }: { onClose: () => void; openSignature: () => void }) {
  const pages = useEditor((s) => s.doc.pages);
  const active = useEditor((s) => s.activePage);
  const s = useEditor.getState();
  const activeIndex = pages.findIndex((p) => p.id === active);

  const run = (fn: () => void) => () => {
    onClose();
    // Let the palette unmount first so focus returns to the canvas.
    requestAnimationFrame(fn);
  };

  return (
    <>
      <div className="overlay-bg" onClick={onClose} />
      <Command className="palette" label="Command palette" loop onKeyDown={(e) => e.key === 'Escape' && onClose()}>
        <Command.Input autoFocus placeholder="Search tools, pages and actions…" />
        <Command.List>
          <Command.Empty>No results</Command.Empty>

          <Command.Group heading="Tools">
            {TOOL_LIST.map((t) => (
              <Item key={t.id} icon={<t.icon size={16} strokeWidth={1.5} />} label={t.label} hint={t.key} onSelect={run(() => runTool(t.id, openSignature))} />
            ))}
          </Command.Group>

          <Command.Group heading="Document">
            <Item icon={<Download size={16} strokeWidth={1.5} />} label="Download PDF" hint="⌘S" onSelect={run(download)} />
            <Item icon={<Undo2 size={16} strokeWidth={1.5} />} label="Undo" hint="⌘Z" onSelect={run(() => s.undo())} />
            <Item icon={<Redo2 size={16} strokeWidth={1.5} />} label="Redo" hint="⇧⌘Z" onSelect={run(() => s.redo())} />
            <Item icon={<X size={16} strokeWidth={1.5} />} label="Close document" onSelect={run(() => s.close())} />
          </Command.Group>

          <Command.Group heading={`Page ${activeIndex + 1}`}>
            <Item icon={<RotateCw size={16} strokeWidth={1.5} />} label="Rotate page right" onSelect={run(() => active && s.rotatePage(active, 1))} />
            <Item icon={<RotateCcw size={16} strokeWidth={1.5} />} label="Rotate page left" onSelect={run(() => active && s.rotatePage(active, -1))} />
            <Item icon={<Copy size={16} strokeWidth={1.5} />} label="Duplicate page" onSelect={run(() => active && s.duplicatePage(active))} />
            <Item icon={<FilePlus size={16} strokeWidth={1.5} />} label="Insert blank page after" onSelect={run(() => s.insertBlank(active))} />
            <Item icon={<FileUp size={16} strokeWidth={1.5} />} label="Insert pages from PDF" onSelect={run(() => insertPdfPages(active))} />
            <Item icon={<Trash size={16} strokeWidth={1.5} />} label="Delete page" onSelect={run(() => active && s.deletePage(active))} />
          </Command.Group>

          <Command.Group heading="View">
            <Item icon={<Maximize2 size={16} strokeWidth={1.5} />} label="Fit width" hint="⌘0" onSelect={run(() => fitZoom('width'))} />
            <Item icon={<Maximize2 size={16} strokeWidth={1.5} />} label="Fit page" onSelect={run(() => fitZoom('page'))} />
            <Item icon={<ZoomIn size={16} strokeWidth={1.5} />} label="Zoom in" hint="⌘+" onSelect={run(() => s.setZoom(useEditor.getState().zoom * 1.2))} />
            <Item icon={<ZoomOut size={16} strokeWidth={1.5} />} label="Zoom out" hint="⌘−" onSelect={run(() => s.setZoom(useEditor.getState().zoom / 1.2))} />
            <Item icon={<Sun size={16} strokeWidth={1.5} />} label="Light theme" onSelect={run(() => setTheme('light'))} />
            <Item icon={<Moon size={16} strokeWidth={1.5} />} label="Dark theme" onSelect={run(() => setTheme('dark'))} />
            <Item icon={<Monitor size={16} strokeWidth={1.5} />} label="System theme" onSelect={run(() => setTheme('system'))} />
          </Command.Group>

          <Command.Group heading="Go to page">
            {pages.map((p, i) => (
              <Item key={p.id} icon={<FileText size={16} strokeWidth={1.5} />} label={`Page ${i + 1}`} value={`go to page ${i + 1}`} onSelect={run(() => scrollToPage(p.id))} />
            ))}
          </Command.Group>
        </Command.List>
        <div className="row muted" style={{ padding: '8px 14px', borderTop: '1px solid var(--border)', fontSize: 12, gap: 8 }}>
          <Search size={13} strokeWidth={1.5} />
          <span>Type to search</span>
          <span className="spacer" />
          <span className="kbd">↵</span> select <span className="kbd">esc</span> close
        </div>
      </Command>
    </>
  );
}

function Item({ icon, label, hint, value, onSelect }: { icon: ReactNode; label: string; hint?: string; value?: string; onSelect: () => void }) {
  return (
    <Command.Item value={value ?? label} onSelect={onSelect}>
      {icon}
      <span className="grow">{label}</span>
      {hint && <span className="kbd">{hint}</span>}
    </Command.Item>
  );
}
