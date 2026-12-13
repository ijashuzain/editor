import { describe, expect, it } from 'vitest';
import { CATEGORIES, TOOLS, comingSoon, isLive, liveSections } from './tools';
import { PDF_HOME, toolPages } from '../seo/pages';

describe('platform tools', () => {
  it('have unique ids and known categories', () => {
    const ids = TOOLS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    const cats = new Set(CATEGORIES.map((c) => c.id));
    for (const t of TOOLS) expect(cats.has(t.category), t.id).toBe(true);
  });

  it('link live tools only to pages this site serves', () => {
    const routes = new Set(['/' + PDF_HOME.slug, ...Object.keys(toolPages).map((s) => '/' + s)]);
    for (const t of TOOLS.filter(isLive)) expect(routes.has(t.href!), t.id).toBe(true);
  });

  it('put the PDF editor first and keep coming-soon tools out of the live list', () => {
    expect(liveSections()[0].tools[0].id).toBe('pdf-editor');
    const live = liveSections().flatMap((s) => s.tools);
    for (const t of comingSoon()) expect(live).not.toContain(t);
  });
});
