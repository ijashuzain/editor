// Page lists as people type them: "1-3, 5, 8-". Pages are counted from 1 in the
// text and from 0 in the results.

export class PageRangeError extends Error {}

/**
 * Read "1-3, 5, 8-" into groups of 0-based page indices, one group per comma.
 * "8-" runs to the last page and "-3" starts at the first. Throws PageRangeError with a
 * message fit to show when a part can't be read or names a page that isn't there.
 */
export function parseRanges(text: string, pageCount: number): number[][] {
  const parts = text
    .split(/[,;\n]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (!parts.length) throw new PageRangeError('Type the pages you want, such as 1-3, 5.');
  return parts.map((part) => {
    const m = /^(\d*)\s*(?:[-–—]|to)\s*(\d*)$/i.exec(part) ?? /^(\d+)()$/.exec(part);
    if (!m || (!m[1] && !m[2])) throw new PageRangeError(`“${part}” isn’t a page or a range. Use numbers like 4 or 2-6.`);
    const single = !/[-–—]|to/i.test(part);
    const from = m[1] ? Number(m[1]) : 1;
    const to = single ? from : m[2] ? Number(m[2]) : pageCount;
    if (from < 1 || to < 1) throw new PageRangeError('Pages start at 1.');
    if (from > pageCount || to > pageCount)
      throw new PageRangeError(`This PDF has ${pageCount} ${pageCount === 1 ? 'page' : 'pages'}, so “${part}” is past the end.`);
    const out: number[] = [];
    if (from <= to) for (let i = from; i <= to; i++) out.push(i - 1);
    else for (let i = from; i >= to; i--) out.push(i - 1);
    return out;
  });
}

/** Every page in the groups once, in the order first named. */
export const flatPages = (groups: number[][]) => [...new Set(groups.flat())];

/** 0-based indices back to short text: [0,1,2,4] -> "1-3, 5". */
export function formatPages(indices: number[]): string {
  const sorted = [...new Set(indices)].sort((a, b) => a - b);
  const out: string[] = [];
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    out.push(i === j ? `${sorted[i] + 1}` : `${sorted[i] + 1}-${sorted[j] + 1}`);
    i = j + 1;
  }
  return out.join(', ');
}

/** [0..count) in chunks of `size`. */
export function chunks(count: number, size: number): number[][] {
  const n = Math.max(1, Math.floor(size));
  const out: number[][] = [];
  for (let i = 0; i < count; i += n) out.push(Array.from({ length: Math.min(n, count - i) }, (_, k) => i + k));
  return out;
}
