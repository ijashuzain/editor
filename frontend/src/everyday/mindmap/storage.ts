// Mind maps are saved in this browser (IndexedDB), never on a server. One record
// per map, plus a small index with names, dates and previews for the maps list.

import { createStore, del, get, set } from 'idb-keyval';
import { layout } from './layout';
import type { MapMeta, MindMap } from './model';
import { count } from './model';
import { mapSvg } from './render';

const store = createStore('editor-mindmap', 'maps');
const INDEX = 'index';
const key = (id: string) => `map:${id}`;

export async function listMaps(): Promise<MapMeta[]> {
  const list = ((await get(INDEX, store)) as MapMeta[] | undefined) ?? [];
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
}

export const loadMap = (id: string) => get(key(id), store) as Promise<MindMap | undefined>;

export function thumbnail(m: MindMap): string | undefined {
  try {
    return mapSvg(layout(m.root), { background: null, text: '#37352f', rootFill: '#37352f', rootText: '#ffffff', topicFill: '#ebebea' }, 12).svg;
  } catch {
    return undefined;
  }
}

let queue: Promise<unknown> = Promise.resolve();
/** Writes run one after another so the index never loses an update. */
const serial = <T>(job: () => Promise<T>) => (queue = queue.then(job, job)) as Promise<T>;

export function saveMap(m: MindMap) {
  return serial(async () => {
    await set(key(m.id), m, store);
    const list = ((await get(INDEX, store)) as MapMeta[] | undefined) ?? [];
    const meta: MapMeta = { id: m.id, name: m.name, updatedAt: m.updatedAt, topics: count(m.root), thumb: thumbnail(m) };
    await set(INDEX, [meta, ...list.filter((x) => x.id !== m.id)], store);
  });
}

export function deleteMap(id: string) {
  return serial(async () => {
    await del(key(id), store);
    const list = ((await get(INDEX, store)) as MapMeta[] | undefined) ?? [];
    await set(INDEX, list.filter((x) => x.id !== id), store);
  });
}

export function nextName(list: MapMeta[]) {
  const taken = new Set(list.map((m) => m.name));
  for (let i = list.length + 1; ; i++) if (!taken.has(`Mind map ${i}`)) return `Mind map ${i}`;
}
