// The whiteboard page. Loaded lazily from main.tsx, so other pages never download
// this code. The page lists the boards saved in this browser; opening one shows it
// full screen, with its id in the address so a reload or the back button works.

import './whiteboard.css';
import { useEffect, useState } from 'react';
import { FolderOpen, Plus, Trash2 } from 'lucide-react';
import { pickFile } from '../../actions';
import { useEditor } from '../../store';
import { parseFile } from '../../whiteboard/file';
import { readImage } from '../../whiteboard/export';
import { deleteBoard, listBoards, loadBoard, newBoard, nextName, saveBoard } from '../../whiteboard/storage';
import { uid } from '../../whiteboard/types';
import type { Board, BoardMeta, El } from '../../whiteboard/types';
import { BoardView } from './Board';
import { useBoard } from './state';

const toast = (text: string, kind?: 'error' | 'ok' | 'info') => useEditor.getState().toast(text, kind);
const idFromHash = () => decodeURIComponent(location.hash.slice(1));

function ago(t: number) {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'Edited just now';
  if (s < 3600) return `Edited ${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `Edited ${Math.floor(s / 3600)} h ago`;
  return `Edited ${new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

export default function WhiteboardView() {
  const [boards, setBoards] = useState<BoardMeta[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  const refresh = () =>
    listBoards()
      .then(setBoards)
      .catch(() => setBoards([]));

  const show = async (id: string, push = true) => {
    const b = await loadBoard(id).catch(() => undefined);
    if (!b) {
      if (!push) history.replaceState(null, '', location.pathname);
      toast('That board isn’t saved in this browser.', 'error');
      return;
    }
    useBoard.getState().open(b);
    if (push) history.pushState(null, '', `#${encodeURIComponent(id)}`);
    setOpenId(id);
  };

  const create = async (elements: El[] = [], files: Record<string, string> = {}, name?: string) => {
    const list = boards ?? (await listBoards().catch(() => []));
    const b: Board = newBoard(name ?? nextName(list), elements, files);
    try {
      await saveBoard(b);
    } catch {
      toast('This browser isn’t letting the page save boards, so this one won’t be kept. Export a board file to keep your work.', 'error');
    }
    useBoard.getState().open(b);
    history.pushState(null, '', `#${encodeURIComponent(b.id)}`);
    setOpenId(b.id);
  };

  const openFiles = async (files: File[]) => {
    const boardFile = files.find((f) => /\.json$/i.test(f.name) || f.type === 'application/json');
    if (boardFile) {
      try {
        const data = parseFile(await boardFile.text());
        return create(data.elements, data.files, data.name);
      } catch (e) {
        return toast((e as Error).message, 'error');
      }
    }
    const images = files.filter((f) => f.type.startsWith('image/'));
    if (!images.length) return toast('Drop a board file or an image.', 'error');
    const els: El[] = [];
    const store: Record<string, string> = {};
    let y = 0;
    for (const f of images) {
      try {
        const { src, w, h } = await readImage(f);
        const k = Math.min(1, 900 / w);
        const key = uid();
        store[key] = src;
        els.push({ id: uid(), type: 'image', color: 'ink', file: key, x: 0, y, w: w * k, h: h * k });
        y += h * k + 32;
      } catch (e) {
        toast((e as Error).message, 'error');
      }
    }
    if (els.length) create(els, store);
  };

  const remove = async (m: BoardMeta) => {
    if (!confirm(`Delete “${m.name}”? It can’t be brought back.`)) return;
    await deleteBoard(m.id).catch(() => toast('Couldn’t delete this board.', 'error'));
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
        setOpenId(null);
        refresh();
      }
    };
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The board covers the page and keeps the browser's own pinch zoom out of the way.
  useEffect(() => {
    document.body.classList.toggle('wb-open', !!openId);
    return () => document.body.classList.remove('wb-open');
  }, [openId]);

  const close = () => {
    if (idFromHash()) history.back();
    else setOpenId(null);
    refresh();
  };

  return (
    <>
      <div
        className={`wb-start${over ? ' over' : ''}`}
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
          <button className="btn primary wb-big" onClick={() => create()}>
            <Plus size={16} strokeWidth={1.75} /> New board
          </button>
          <button className="btn outline wb-big" onClick={async () => openFiles(await pickFile('.json,application/json,image/*'))}>
            <FolderOpen size={16} strokeWidth={1.5} /> Open a board file
          </button>
        </div>
        <p className="wb-start-note">Boards are saved in this browser as you draw. Drop a board file or an image here to open it.</p>
        {boards && boards.length > 0 && (
          <div className="wb-boards">
            {boards.map((m) => (
              <div className="wb-board-card" key={m.id}>
                <button className="wb-board-open" onClick={() => show(m.id)}>
                  <span className="wb-thumb">
                    {m.thumb ? <img alt="" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(m.thumb)}`} /> : <span className="muted">Empty</span>}
                  </span>
                  <b>{m.name}</b>
                  <span className="muted">{ago(m.updatedAt)}</span>
                </button>
                <button className="btn icon danger wb-board-del" aria-label={`Delete ${m.name}`} data-tip="Delete" onClick={() => remove(m)}>
                  <Trash2 size={14} strokeWidth={1.5} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      {openId && <BoardView key={openId} onClose={close} />}
    </>
  );
}
