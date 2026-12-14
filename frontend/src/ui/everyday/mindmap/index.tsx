// The mind map page. Lists the maps saved in this browser; opening one shows it
// full screen, with its id in the address so a reload or the back button works.

import './mindmap.css';
import { useEffect, useState } from 'react';
import { FolderOpen, Plus, Trash2 } from 'lucide-react';
import { pickFile } from '../../../actions';
import { mapFromOutline, parseFile } from '../../../everyday/mindmap/file';
import type { MapMeta, MindMap, Topic } from '../../../everyday/mindmap/model';
import { cloneWithNewIds, newMap } from '../../../everyday/mindmap/model';
import { deleteMap, listMaps, loadMap, nextName, saveMap } from '../../../everyday/mindmap/storage';
import { toast } from '../copy';
import { MapView } from './MapView';

const idFromHash = () => decodeURIComponent(location.hash.slice(1));

function ago(t: number) {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'Edited just now';
  if (s < 3600) return `Edited ${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `Edited ${Math.floor(s / 3600)} h ago`;
  return `Edited ${new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

export default function MindMapPage() {
  const [maps, setMaps] = useState<MapMeta[] | null>(null);
  const [open, setOpen] = useState<MindMap | null>(null);
  const [over, setOver] = useState(false);

  const refresh = () =>
    listMaps()
      .then(setMaps)
      .catch(() => setMaps([]));

  const show = async (id: string, push = true) => {
    const m = await loadMap(id).catch(() => undefined);
    if (!m) {
      if (!push) history.replaceState(null, '', location.pathname);
      toast('That mind map isn’t saved in this browser.', 'error');
      return;
    }
    if (push) history.pushState(null, '', `#${encodeURIComponent(id)}`);
    setOpen(m);
  };

  const create = async (root?: Topic, name?: string) => {
    const list = maps ?? (await listMaps().catch(() => []));
    const m = newMap(name ?? nextName(list), root);
    try {
      await saveMap(m);
    } catch {
      toast('This browser isn’t letting the page save mind maps, so this one won’t be kept. Export a mind map file to keep your work.', 'error');
    }
    history.pushState(null, '', `#${encodeURIComponent(m.id)}`);
    setOpen(m);
  };

  const openFiles = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    if (f.size > 5_000_000) return toast('That file is too big for a mind map.', 'error');
    const text = await f.text().catch(() => '');
    const base = f.name.replace(/\.(mindmap\.)?(json|md|markdown|txt)$/i, '');
    if (/\.json$/i.test(f.name) || f.type === 'application/json') {
      try {
        const data = parseFile(text);
        return create(cloneWithNewIds(data.root), data.name);
      } catch (e) {
        return toast((e as Error).message, 'error');
      }
    }
    const root = mapFromOutline(text);
    if (!root) return toast('Open a mind map file, or a Markdown or text outline.', 'error');
    create(root, base || undefined);
  };

  const remove = async (m: MapMeta) => {
    if (!confirm(`Delete “${m.name}”? It can’t be brought back.`)) return;
    await deleteMap(m.id).catch(() => toast('Couldn’t delete this mind map.', 'error'));
    refresh();
  };

  useEffect(() => {
    refresh();
    const id = idFromHash();
    if (id) show(id, false);
    const pop = () => {
      const h = idFromHash();
      if (h) show(h, false);
      else {
        setOpen(null);
        refresh();
      }
    };
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    document.body.classList.toggle('mm-open', !!open);
    return () => document.body.classList.remove('mm-open');
  }, [open]);

  const close = () => {
    if (idFromHash()) history.back();
    else setOpen(null);
    // Give the last save a moment before the list reads it.
    setTimeout(refresh, 150);
  };

  return (
    <>
      <div
        className={`mm-start${over ? ' over' : ''}`}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes('Files')) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={(e) => e.currentTarget === e.target && setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOver(false);
          openFiles([...e.dataTransfer.files]);
        }}
      >
        <div className="home-row">
          <button className="btn primary mm-big" onClick={() => create()}>
            <Plus size={16} strokeWidth={1.75} /> New mind map
          </button>
          <button className="btn outline mm-big" onClick={async () => openFiles(await pickFile('.json,.md,.markdown,.txt,application/json,text/markdown,text/plain'))}>
            <FolderOpen size={16} strokeWidth={1.5} /> Open a file
          </button>
        </div>
        <p className="mm-start-note">Mind maps are saved in this browser as you type. Drop a mind map file or a Markdown or text outline here to open it.</p>
        {maps && maps.length > 0 && (
          <div className="mm-maps">
            {maps.map((m) => (
              <div className="mm-card" key={m.id}>
                <button className="mm-card-open" onClick={() => show(m.id)}>
                  <span className="mm-thumb">{m.thumb ? <img alt="" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(m.thumb)}`} /> : <span className="muted">Empty</span>}</span>
                  <b>{m.name}</b>
                  <span className="muted">
                    {m.topics} {m.topics === 1 ? 'topic' : 'topics'} · {ago(m.updatedAt)}
                  </span>
                </button>
                <button className="btn icon danger mm-card-del" aria-label={`Delete ${m.name}`} data-tip="Delete" onClick={() => remove(m)}>
                  <Trash2 size={14} strokeWidth={1.5} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      {open && <MapView key={open.id} initial={open} onClose={close} />}
    </>
  );
}
