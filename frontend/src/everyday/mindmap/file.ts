// Getting maps in and out: the mind map file (JSON), Markdown and plain-text
// outlines, and pasted lists that become topics.

import type { MindMap, Topic } from './model';
import { BRANCH_COLORS, topic, uid } from './model';

const FORMAT = 'editor-mindmap';
const MAX_TOPICS = 5000;

export function toFile(m: MindMap): string {
  const strip = (t: Topic): unknown => ({
    text: t.text,
    ...(t.color ? { color: t.color } : {}),
    ...(t.collapsed ? { collapsed: true } : {}),
    ...(t.children.length ? { children: t.children.map(strip) } : {}),
  });
  return JSON.stringify({ format: FORMAT, version: 1, name: m.name, root: strip(m.root) }, null, 1);
}

const COLORS = new Set(BRANCH_COLORS.map((c) => c.id));

/** Reads a mind map file. Throws a message people can read when the file isn't one. */
export function parseFile(text: string): { name: string; root: Topic } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This isn’t a mind map file.');
  }
  const d = data as { format?: string; name?: unknown; root?: unknown };
  if (!d || d.format !== FORMAT || typeof d.root !== 'object') throw new Error('This isn’t a mind map file.');
  let n = 0;
  const read = (x: unknown, depth: number): Topic => {
    if (++n > MAX_TOPICS) throw new Error('This mind map is too big to open.');
    if (depth > 60) throw new Error('This mind map is nested too deeply to open.');
    const o = (x ?? {}) as { text?: unknown; color?: unknown; collapsed?: unknown; children?: unknown };
    const t: Topic = { id: uid(), text: typeof o.text === 'string' ? o.text.slice(0, 2000) : '', children: [] };
    if (typeof o.color === 'string' && COLORS.has(o.color)) t.color = o.color;
    if (o.collapsed === true) t.collapsed = true;
    if (Array.isArray(o.children)) t.children = o.children.map((c) => read(c, depth + 1));
    return t;
  };
  const root = read(d.root, 0);
  return { name: typeof d.name === 'string' && d.name.trim() ? d.name.slice(0, 120) : root.text.slice(0, 60) || 'Mind map', root };
}

/** Markdown: the central idea as a heading, then a nested list. */
export function toMarkdown(root: Topic): string {
  const lines = [`# ${oneLine(root.text) || 'Central idea'}`, ''];
  const add = (t: Topic, depth: number) => {
    lines.push(`${'  '.repeat(depth)}- ${oneLine(t.text)}`);
    t.children.forEach((c) => add(c, depth + 1));
  };
  root.children.forEach((c) => add(c, 0));
  return lines.join('\n') + '\n';
}

/** Plain text: one topic per line, indented with tabs. */
export function toText(root: Topic): string {
  const lines: string[] = [];
  const add = (t: Topic, depth: number) => {
    lines.push(`${'\t'.repeat(depth)}${oneLine(t.text)}`);
    t.children.forEach((c) => add(c, depth + 1));
  };
  add(root, 0);
  return lines.join('\n') + '\n';
}

const oneLine = (s: string) => s.replace(/\s*\n\s*/g, ' ').trim();

/**
 * Turns an indented outline (tabs or spaces, with or without "-", "*", "1." or
 * Markdown headings) into topics. Returns the top-level topics.
 */
export function parseOutline(text: string): Topic[] {
  const rows: { level: number; text: string }[] = [];
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    if (!raw.trim()) continue;
    const heading = raw.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      rows.push({ level: (heading[1].length - 1) * 100, text: heading[2].trim() });
      continue;
    }
    const indent = raw.match(/^[\t ]*/)![0].replace(/\t/g, '    ').length;
    const text = raw.trim().replace(/^([-*+•]|\d+[.)])\s+/, '').replace(/^\[[ xX]\]\s+/, '');
    // Headings sit above list items, which nest by their indent.
    rows.push({ level: 1000 + indent, text });
  }
  const top: Topic[] = [];
  const stack: { level: number; t: Topic }[] = [];
  for (const r of rows.slice(0, MAX_TOPICS)) {
    const t = topic(r.text.slice(0, 2000));
    while (stack.length && stack[stack.length - 1].level >= r.level) stack.pop();
    if (stack.length) stack[stack.length - 1].t.children.push(t);
    else top.push(t);
    stack.push({ level: r.level, t });
  }
  return top;
}

/** A whole map from an outline: one top-level line becomes the central idea; several get a new one. */
export function mapFromOutline(text: string, fallbackName = 'Central idea'): Topic | null {
  const top = parseOutline(text);
  if (!top.length) return null;
  if (top.length === 1) return top[0];
  return { ...topic(fallbackName), children: top };
}

