import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { APPS, KINDS, featureForPage, featuresOf, feedbackHref, kindBySlug } from './catalog';
import { pageList, toolPages } from '../seo/pages';
import { TOOLS } from '../platform/tools';

const backend = JSON.parse(readFileSync(fileURLToPath(new URL('../../../backend/feedback/catalog.json', import.meta.url)), 'utf8')) as Record<
  string,
  { name: string; features: Record<string, string> }
>;

describe('feedback catalog', () => {
  it('matches the server list (backend/feedback/catalog.json)', () => {
    // If this fails after adding a tool, add the same id and name to catalog.json.
    expect(Object.keys(backend)).toEqual(APPS.map((a) => a.id));
    for (const app of APPS) {
      expect(backend[app.id].features, app.id).toEqual(Object.fromEntries(featuresOf(app).map((f) => [f.id, f.name])));
    }
  });

  it('lists every editor tool', () => {
    const ids = featuresOf(APPS[0]).map((f) => f.id);
    for (const t of TOOLS) expect(ids).toContain(t.id);
  });

  it('has one page per kind, none clashing with a tool page', () => {
    for (const k of KINDS) {
      expect(kindBySlug(k.slug)?.id).toBe(k.id);
      expect(toolPages[k.slug]).toBeUndefined();
    }
  });

  it('knows which tool each tool page belongs to', () => {
    const editorIds = new Set(featuresOf(APPS[0]).map((f) => f.id));
    for (const p of pageList) expect(editorIds.has(featureForPage(p)), p.slug).toBe(true);
    expect(featureForPage(toolPages['resize-image'])).toBe('resize-image');
    expect(featureForPage(toolPages['heic-to-jpg'])).toBe('convert-image');
    expect(featureForPage(toolPages['add-text-to-pdf'])).toBe('pdf-editor');
    expect(featureForPage(toolPages['whiteboard'])).toBe('whiteboard');
  });

  it('builds form links', () => {
    expect(feedbackHref('bug', 'crop-image', '/crop-image')).toBe('/report?app=editor&feature=crop-image&from=%2Fcrop-image');
    expect(feedbackHref('feature')).toBe('/request?app=editor');
    expect(feedbackHref('support', 'general', 'https://x.example')).toBe('/support?app=editor');
  });
});
