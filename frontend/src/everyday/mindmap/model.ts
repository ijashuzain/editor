// Mind map data and the edits made to it. A map is one tree of topics; every edit
// returns a new tree, which keeps undo simple and lets React see the change.

export interface Topic {
  id: string;
  text: string;
  children: Topic[];
  /** Children hidden. */
  collapsed?: boolean;
  /** Branch colour id (see BRANCH_COLORS); set on the root's children, inherited below. */
  color?: string;
}

export interface MindMap {
  id: string;
  name: string;
  root: Topic;
  /** Where the view was, so a map reopens as it was left. */
  view?: { x: number; y: number; zoom: number };
  createdAt: number;
  updatedAt: number;
}

export interface MapMeta {
  id: string;
  name: string;
  updatedAt: number;
  /** Number of topics, for the maps list. */
  topics: number;
  thumb?: string;
}

/** Branch colours that read well on light and dark backgrounds. */
export const BRANCH_COLORS: { id: string; name: string; hex: string }[] = [
  { id: 'blue', name: 'Blue', hex: '#2383e2' },
  { id: 'orange', name: 'Orange', hex: '#d9730d' },
  { id: 'green', name: 'Green', hex: '#0f7b6c' },
  { id: 'purple', name: 'Purple', hex: '#9065b0' },
  { id: 'red', name: 'Red', hex: '#e03e3e' },
  { id: 'pink', name: 'Pink', hex: '#c14c8a' },
  { id: 'yellow', name: 'Yellow', hex: '#cb912f' },
  { id: 'brown', name: 'Brown', hex: '#9f6b53' },
];

export const colorHex = (id: string | undefined) => (BRANCH_COLORS.find((c) => c.id === id) ?? BRANCH_COLORS[0]).hex;

export function uid(): string {
  const a = new Uint32Array(2);
  crypto.getRandomValues(a);
  return a[0].toString(36) + a[1].toString(36);
}

export const topic = (text = '', children: Topic[] = []): Topic => ({ id: uid(), text, children });

export function newMap(name: string, root?: Topic): MindMap {
  const now = Date.now();
  return { id: uid(), name, root: root ?? topic('Central idea'), createdAt: now, updatedAt: now };
}

/** Every topic, depth first, with its parent and depth. */
export function* walk(t: Topic, parent: Topic | null = null, depth = 0): Generator<{ t: Topic; parent: Topic | null; depth: number }> {
  yield { t, parent, depth };
  for (const c of t.children) yield* walk(c, t, depth + 1);
}

export const count = (t: Topic) => [...walk(t)].length;

export function find(root: Topic, id: string): { t: Topic; parent: Topic | null; depth: number } | null {
  for (const x of walk(root)) if (x.t.id === id) return x;
  return null;
}

/** The path of topics from the root to `id`, both included. */
export function pathTo(root: Topic, id: string): Topic[] | null {
  if (root.id === id) return [root];
  for (const c of root.children) {
    const p = pathTo(c, id);
    if (p) return [root, ...p];
  }
  return null;
}

/** The colour a topic's branch is drawn in: its own, or the nearest ancestor's below the root. */
export function branchColor(root: Topic, id: string): string | undefined {
  const p = pathTo(root, id);
  if (!p) return undefined;
  for (let i = p.length - 1; i >= 1; i--) if (p[i].color) return p[i].color;
  return undefined;
}

/** A copy of the tree with the topic `id` replaced by what `fn` returns. */
export function update(root: Topic, id: string, fn: (t: Topic) => Topic): Topic {
  if (root.id === id) return fn(root);
  let changed = false;
  const children = root.children.map((c) => {
    const n = update(c, id, fn);
    if (n !== c) changed = true;
    return n;
  });
  return changed ? { ...root, children } : root;
}

/** A colour for a new main branch: the first one not used yet, in order. */
function freshColor(root: Topic): string {
  const used = new Set(root.children.map((c) => c.color));
  return (BRANCH_COLORS.find((c) => !used.has(c.id)) ?? BRANCH_COLORS[root.children.length % BRANCH_COLORS.length]).id;
}

export function addChild(root: Topic, parentId: string, child: Topic = topic()): { root: Topic; id: string } {
  const c = parentId === root.id && !child.color ? { ...child, color: freshColor(root) } : child;
  return { root: update(root, parentId, (p) => ({ ...p, collapsed: false, children: [...p.children, c] })), id: c.id };
}

/** A new topic right after `id`, under the same parent. On the root, a new child. */
export function addSibling(root: Topic, id: string): { root: Topic; id: string } {
  const f = find(root, id);
  if (!f || !f.parent) return addChild(root, root.id);
  const parent = f.parent;
  let t = topic();
  if (parent.id === root.id) t = { ...t, color: freshColor(root) };
  const i = parent.children.findIndex((c) => c.id === id);
  const children = [...parent.children.slice(0, i + 1), t, ...parent.children.slice(i + 1)];
  return { root: update(root, parent.id, (p) => ({ ...p, children })), id: t.id };
}

/** Removes a topic and everything under it. The root can't be removed. */
export function remove(root: Topic, id: string): Topic {
  const f = find(root, id);
  if (!f?.parent) return root;
  return update(root, f.parent.id, (p) => ({ ...p, children: p.children.filter((c) => c.id !== id) }));
}

export const setText = (root: Topic, id: string, text: string) => update(root, id, (t) => ({ ...t, text }));

export const toggleCollapsed = (root: Topic, id: string) =>
  update(root, id, (t) => (t.children.length ? { ...t, collapsed: !t.collapsed } : t));

/** Sets a branch colour on a topic; on a main branch it colours that whole branch. */
export const setColor = (root: Topic, id: string, color: string) => (id === root.id ? root : update(root, id, (t) => ({ ...t, color })));

/** True when `id` is `ancestor` or somewhere under it. */
export function isInside(root: Topic, ancestor: string, id: string): boolean {
  const a = find(root, ancestor);
  if (!a) return false;
  return !!find(a.t, id);
}

/**
 * Moves a topic (with everything under it) to a new parent, at `index` among its
 * children (the end when left out). Refused when that would put it inside itself.
 */
export function move(root: Topic, id: string, parentId: string, index?: number): Topic {
  if (id === root.id || isInside(root, id, parentId)) return root;
  const f = find(root, id);
  if (!f?.parent) return root;
  let moving = f.t;
  // A topic that becomes a main branch gets a colour; one that leaves keeps its colour only if set by hand.
  if (parentId === root.id && !moving.color) moving = { ...moving, color: freshColor(root) };
  const without = update(root, f.parent.id, (p) => ({ ...p, children: p.children.filter((c) => c.id !== id) }));
  return update(without, parentId, (p) => {
    const at = index === undefined ? p.children.length : Math.max(0, Math.min(index, p.children.length));
    return { ...p, collapsed: false, children: [...p.children.slice(0, at), moving, ...p.children.slice(at)] };
  });
}

/** Swaps a topic with its previous (-1) or next (+1) sibling. */
export function shift(root: Topic, id: string, dir: -1 | 1): Topic {
  const f = find(root, id);
  if (!f?.parent) return root;
  const kids = [...f.parent.children];
  const i = kids.findIndex((c) => c.id === id);
  const j = i + dir;
  if (j < 0 || j >= kids.length) return root;
  [kids[i], kids[j]] = [kids[j], kids[i]];
  return update(root, f.parent.id, (p) => ({ ...p, children: kids }));
}

/** A fresh copy with new ids, for pasting or opening a file twice. */
export function cloneWithNewIds(t: Topic): Topic {
  return { ...t, id: uid(), children: t.children.map(cloneWithNewIds) };
}
