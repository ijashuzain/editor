// Boards are saved in this browser (IndexedDB), never on a server. One record per
// board plus a small index with names, dates and previews for the boards list.

import { createStore, del, get, set } from 'idb-keyval';
import { usedFiles } from './file';
import { boardSvg } from './render';
import { uid } from './types';
import type { Board, BoardMeta, El } from './types';

const store = createStore('editor-whiteboard', 'boards');
const INDEX = 'index';
const key = (id: string) => `board:${id}`;

export async function listBoards(): Promise<BoardMeta[]> {
  const list = ((await get(INDEX, store)) as BoardMeta[] | undefined) ?? [];
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
}

export const loadBoard = (id: string) => get(key(id), store) as Promise<Board | undefined>;

/** A small preview for the boards list. Images show as grey boxes to keep the index light. */
export function thumbnail(elements: El[]): string | undefined {
  if (!elements.length) return undefined;
  const { svg } = boardSvg(elements.slice(-400), {}, { background: null, ink: '#37352f', noImages: true, margin: 16 });
  return svg;
}

let queue: Promise<unknown> = Promise.resolve();
/** Writes run one after another so the index never loses an update. */
const serial = <T>(job: () => Promise<T>) => (queue = queue.then(job, job)) as Promise<T>;

export function saveBoard(board: Board, withThumb = true) {
  return serial(async () => {
    const files = usedFiles(board.elements, board.files);
    await set(key(board.id), { ...board, files }, store);
    const list = ((await get(INDEX, store)) as BoardMeta[] | undefined) ?? [];
    const old = list.find((m) => m.id === board.id);
    const meta: BoardMeta = { id: board.id, name: board.name, updatedAt: board.updatedAt, thumb: withThumb ? thumbnail(board.elements) : old?.thumb };
    await set(INDEX, [meta, ...list.filter((m) => m.id !== board.id)], store);
  });
}

export function deleteBoard(id: string) {
  return serial(async () => {
    await del(key(id), store);
    const list = ((await get(INDEX, store)) as BoardMeta[] | undefined) ?? [];
    await set(INDEX, list.filter((m) => m.id !== id), store);
  });
}

export function newBoard(name: string, elements: El[] = [], files: Record<string, string> = {}): Board {
  const now = Date.now();
  return { id: uid(), name, elements, files, view: { x: 0, y: 0, zoom: 1 }, createdAt: now, updatedAt: now };
}

/** "Board 3" style names that aren't taken yet. */
export function nextName(list: BoardMeta[]) {
  const taken = new Set(list.map((m) => m.name));
  for (let i = list.length + 1; ; i++) if (!taken.has(`Board ${i}`)) return `Board ${i}`;
}
