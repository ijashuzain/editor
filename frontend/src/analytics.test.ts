// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Sent = Record<string, string>;

async function load(nav: Record<string, unknown> = {}) {
  vi.resetModules();
  const sent: Sent[] = [];
  const beacon = vi.fn((_url: string, body: string) => {
    sent.push(JSON.parse(body));
    return true;
  });
  Object.defineProperty(navigator, 'sendBeacon', { value: beacon, configurable: true });
  for (const [k, v] of Object.entries({ doNotTrack: null, globalPrivacyControl: undefined, webdriver: false, ...nav })) {
    Object.defineProperty(navigator, k, { value: v, configurable: true });
  }
  const mod = await import('./analytics');
  const flush = async () => sent;
  return { mod, beacon, flush };
}

describe('analytics', () => {
  beforeEach(() => {
    history.replaceState(null, '', '/resize-image');
  });
  afterEach(() => vi.restoreAllMocks());

  it('sends a page view with the tool and other-site referrer only', async () => {
    Object.defineProperty(document, 'referrer', { value: 'https://www.google.com/search?q=secret', configurable: true });
    const { mod, beacon, flush } = await load();
    mod.startAnalytics('resize-image');
    expect(beacon).toHaveBeenCalledWith('/api/e', expect.any(String));
    expect(await flush()).toEqual([{ k: 'view', p: '/resize-image', t: 'resize-image', r: 'www.google.com' }]);
  });

  it('counts actions against the current tool and caps errors', async () => {
    const { mod, flush } = await load();
    mod.track('export'); // before start: ignored
    mod.startAnalytics('');
    mod.setTool('pdf');
    mod.track('file');
    mod.track('export');
    for (let i = 0; i < 9; i++) mod.track('error');
    const sent = await flush();
    expect(sent.filter((s) => s.k === 'action').map((s) => s.a)).toEqual(['file', 'export', 'error', 'error', 'error', 'error', 'error']);
    expect(sent.every((s) => s.k === 'view' || s.t === 'pdf')).toBe(true);
  });

  it('counts files dropped anywhere', async () => {
    const { mod, flush } = await load();
    mod.startAnalytics('merge-pdf');
    const drop = new Event('drop', { bubbles: true }) as Event & { dataTransfer: unknown };
    drop.dataTransfer = { files: [new File(['x'], 'private-name.pdf')] };
    document.body.dispatchEvent(drop);
    const sent = await flush();
    expect(sent.at(-1)).toEqual({ k: 'action', p: '/resize-image', t: 'merge-pdf', a: 'file' });
    expect(JSON.stringify(sent)).not.toContain('private-name');
  });

  it('sends nothing with Do Not Track or Global Privacy Control', async () => {
    for (const nav of [{ doNotTrack: '1' }, { globalPrivacyControl: true }]) {
      const { mod, beacon } = await load(nav);
      mod.startAnalytics('pdf');
      mod.track('export');
      expect(beacon).not.toHaveBeenCalled();
    }
  });
});
