// Text compare: a line-by-line difference, with the changed words marked inside
// lines that were edited rather than added or removed. Uses jsdiff (BSD-3-Clause).

import { diffLines, diffWordsWithSpace } from 'diff';

export interface CompareOptions {
  ignoreCase: boolean;
  ignoreWhitespace: boolean;
}

export interface Part {
  text: string;
  changed: boolean;
}

export type Row =
  | { type: 'same'; oldNo: number; newNo: number; text: string }
  | { type: 'del'; oldNo: number; text: string; parts?: Part[] }
  | { type: 'add'; newNo: number; text: string; parts?: Part[] }
  /** A run of unchanged lines folded away. */
  | { type: 'skip'; count: number; rows: Row[] };

export interface Comparison {
  rows: Row[];
  added: number;
  removed: number;
  identical: boolean;
}

const splitLines = (value: string) => {
  const lines = value.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  return lines;
};

/** Word-level marks for a removed line and the added line that replaced it. */
function wordParts(a: string, b: string, o: CompareOptions): [Part[], Part[]] {
  const left: Part[] = [];
  const right: Part[] = [];
  for (const c of diffWordsWithSpace(a, b, { ignoreCase: o.ignoreCase })) {
    if (!c.added) left.push({ text: c.value, changed: !!c.removed });
    if (!c.removed) right.push({ text: c.value, changed: !!c.added });
  }
  return [left, right];
}

/** Lines of context kept around each change; longer unchanged runs are folded. */
export const CONTEXT = 3;

export function compareText(a: string, b: string, o: CompareOptions): Comparison | null {
  // jsdiff gives up (returns undefined) past the time limit, for huge, very different texts.
  // "Ignore spacing" ignores every difference in spaces and tabs, not only at line ends.
  const norm = (s: string) => {
    const t = o.ignoreWhitespace ? s.replace(/\s+/g, '') : s;
    return o.ignoreCase ? t.toLowerCase() : t;
  };
  // The line diff honours `comparator` at run time; its types leave it out.
  const options = { comparator: (x: string, y: string) => norm(x) === norm(y), timeout: 4000 } as { timeout: number };
  const changes = diffLines(a.replace(/\r\n?/g, '\n'), b.replace(/\r\n?/g, '\n'), options);
  if (!changes) return null;

  const rows: Row[] = [];
  let oldNo = 1;
  let newNo = 1;
  let added = 0;
  let removed = 0;
  for (let i = 0; i < changes.length; i++) {
    const c = changes[i];
    if (!c.added && !c.removed) {
      for (const text of splitLines(c.value)) rows.push({ type: 'same', oldNo: oldNo++, newNo: newNo++, text });
      continue;
    }
    if (c.removed) {
      const dels = splitLines(c.value);
      const next = changes[i + 1];
      const adds = next?.added ? splitLines(next.value) : [];
      if (next?.added) i++;
      // Pair removed and added lines one to one, so an edited line shows its changed words.
      const delRows = dels.map((text) => ({ type: 'del' as const, oldNo: oldNo++, text, parts: undefined as Part[] | undefined }));
      const addRows = adds.map((text) => ({ type: 'add' as const, newNo: newNo++, text, parts: undefined as Part[] | undefined }));
      for (let k = 0; k < Math.min(dels.length, adds.length); k++) {
        if (dels.length * adds.length > 4000) break;
        [delRows[k].parts, addRows[k].parts] = wordParts(dels[k], adds[k], o);
      }
      rows.push(...delRows, ...addRows);
      removed += dels.length;
      added += adds.length;
      continue;
    }
    for (const text of splitLines(c.value)) rows.push({ type: 'add', newNo: newNo++, text });
    added += splitLines(c.value).length;
  }
  return { rows: fold(rows), added, removed, identical: added === 0 && removed === 0 };
}

/** Fold unchanged runs longer than twice the context. */
function fold(rows: Row[]): Row[] {
  const out: Row[] = [];
  let i = 0;
  while (i < rows.length) {
    if (rows[i].type !== 'same') {
      out.push(rows[i++]);
      continue;
    }
    let j = i;
    while (j < rows.length && rows[j].type === 'same') j++;
    const run = rows.slice(i, j);
    const keepBefore = i === 0 ? 0 : CONTEXT;
    const keepAfter = j === rows.length ? 0 : CONTEXT;
    if (run.length > keepBefore + keepAfter + 2) {
      out.push(...run.slice(0, keepBefore));
      const hidden = run.slice(keepBefore, run.length - keepAfter);
      out.push({ type: 'skip', count: hidden.length, rows: hidden });
      out.push(...run.slice(run.length - keepAfter));
    } else out.push(...run);
    i = j;
  }
  return out;
}
