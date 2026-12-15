import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The site is one page app, so every tool's stylesheet stays loaded once it has
// been opened. An office class that another stylesheet also styles on its own
// (like the home page's `.resume` bar) changes the office layout. Shared button
// and text helpers are meant to be shared, so they are allowed.
const SHARED = new Set(['btn', 'primary', 'danger', 'icon', 'outline', 'big', 'grow', 'muted', 'mono', 'spin', 'small', 'short', 'wide']);

function files(dir: string, ext: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p, ext) : p.endsWith(ext) ? [p] : [];
  });
}

describe('office class names', () => {
  it('are not styled by another group', () => {
    const src = join(process.cwd(), 'src');
    const office = join(src, 'ui', 'office');
    const used = new Set<string>();
    for (const f of files(office, '.tsx')) {
      for (const m of readFileSync(f, 'utf8').matchAll(/className=\{?[`'"]([^`'"]*)[`'"]/g)) {
        for (const c of m[1].replace(/\$\{[^}]*\}/g, ' ').split(/\s+/)) if (/^[a-z][\w-]*$/.test(c)) used.add(c);
      }
    }
    const others = files(src, '.css').filter((f) => !f.startsWith(office)).map((f) => readFileSync(f, 'utf8')).join('\n');
    const clashes = [...used].filter((c) => !SHARED.has(c) && new RegExp(`\\.${c}(?![\\w-])`).test(others));
    expect(clashes).toEqual([]);
  });
});
