import { memo, useEffect, useRef, useState } from 'react';
import { Copy, FilePlus, FileUp, RotateCw, Trash } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { displaySize } from '../model/geometry';
import type { PageRef } from '../model/types';
import { getDoc, renderInto } from '../pdf/pdfjs';
import { insertPdfPages, scrollToPage } from '../actions';
import { useEditor } from '../store';
import { ObjectsLayer, innerTransform } from './PageView';

const THUMB_W = 140;

export function Sidebar({ collapsed, onPick }: { collapsed: boolean; onPick: () => void }) {
  const pages = useEditor((s) => s.doc.pages);
  const active = useEditor((s) => s.activePage);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dropAt, setDropAt] = useState<{ i: number; after: boolean } | null>(null);
  const list = useRef<HTMLDivElement>(null);

  // Keep the active thumbnail in view.
  useEffect(() => {
    list.current?.querySelector('.thumb.active')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const finishDrop = () => {
    if (dragFrom !== null && dropAt) {
      let to = dropAt.i + (dropAt.after ? 1 : 0);
      if (to > dragFrom) to -= 1;
      useEditor.getState().movePage(dragFrom, to);
    }
    setDragFrom(null);
    setDropAt(null);
  };

  return (
    <aside className={`sidebar${collapsed ? ' collapsed' : ''}`} aria-label="Pages" aria-hidden={collapsed}>
      <div className="sidebar-head">
        <span>Pages</span>
        <span className="mono">{pages.length}</span>
      </div>
      <div className="thumbs" ref={list}>
        {pages.map((p, i) => (
          <div
            key={p.id}
            className={[
              'thumb',
              p.id === active ? 'active' : '',
              dragFrom === i ? 'dragging' : '',
              dropAt?.i === i ? (dropAt.after ? 'drop-after' : 'drop-before') : '',
            ].join(' ')}
            draggable
            role="button"
            tabIndex={0}
            aria-label={`Page ${i + 1}`}
            onClick={() => {
              scrollToPage(p.id);
              onPick();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') scrollToPage(p.id);
              if ((e.key === 'Delete' || e.key === 'Backspace') && !e.repeat) useEditor.getState().deletePage(p.id);
            }}
            onDragStart={(e) => {
              setDragFrom(i);
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', String(i));
            }}
            onDragOver={(e) => {
              if (dragFrom === null) return;
              e.preventDefault();
              const r = e.currentTarget.getBoundingClientRect();
              setDropAt({ i, after: e.clientY > r.top + r.height / 2 });
            }}
            onDrop={(e) => {
              e.preventDefault();
              finishDrop();
            }}
            onDragEnd={() => {
              setDragFrom(null);
              setDropAt(null);
            }}
          >
            <Thumb page={p} />
            <span className="thumb-num mono">{i + 1}</span>
            <div className="thumb-acts" onClick={(e) => e.stopPropagation()}>
              <button className="btn icon" aria-label="Rotate page" onClick={() => useEditor.getState().rotatePage(p.id, 1)}>
                <RotateCw size={14} strokeWidth={1.5} />
              </button>
              <button className="btn icon" aria-label="Duplicate page" onClick={() => useEditor.getState().duplicatePage(p.id)}>
                <Copy size={14} strokeWidth={1.5} />
              </button>
              <button className="btn icon danger" aria-label="Delete page" onClick={() => useEditor.getState().deletePage(p.id)}>
                <Trash size={14} strokeWidth={1.5} />
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="sidebar-foot">
        <button className="btn" onClick={() => useEditor.getState().insertBlank(active)}>
          <FilePlus size={15} strokeWidth={1.5} /> Blank page
        </button>
        <button className="btn" onClick={() => insertPdfPages(active)}>
          <FileUp size={15} strokeWidth={1.5} /> Insert from PDF
        </button>
      </div>
    </aside>
  );
}

const Thumb = memo(function Thumb({ page }: { page: PageRef }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const source = useEditor((s) => (page.src ? s.sources.find((x) => x.id === page.src!.sourceId) : undefined));
  const objects = useEditor(useShallow((s) => s.doc.objects.filter((o) => o.pageId === page.id)));
  const [visible, setVisible] = useState(false);
  const ds = displaySize(page);
  const zoom = THUMB_W / ds.w;

  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    const io = new IntersectionObserver(([en]) => en.isIntersecting && setVisible(true), { rootMargin: '400px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !source || !page.src || !canvas.current) return;
    let cancel = () => {};
    let dead = false;
    // Thumbnails render after the main pages, at low priority.
    const t = setTimeout(async () => {
      try {
        const doc = await getDoc(source.id, source.bytes);
        const p = await doc.getPage(page.src!.index + 1);
        if (dead || !canvas.current) return;
        const job = renderInto(p, canvas.current, zoom * Math.min(2, window.devicePixelRatio || 1));
        cancel = job.cancel;
        await job.promise;
      } catch {
        // A cancelled or failed thumbnail stays blank.
      }
    }, 250);
    return () => {
      dead = true;
      clearTimeout(t);
      cancel();
    };
  }, [visible, source, page.src, zoom]);

  return (
    <div ref={holder} className="thumb-page" style={{ width: ds.w * zoom, height: ds.h * zoom }}>
      <div className="page-inner" style={{ width: page.width * zoom, height: page.height * zoom, transform: innerTransform(page, zoom) }}>
        {page.src && <canvas ref={canvas} className="page-canvas" />}
        <div className="layer" style={{ width: page.width, height: page.height, transform: `scale(${zoom})` }}>
          <ObjectsLayer objects={objects} zoom={zoom} />
        </div>
      </div>
    </div>
  );
});
