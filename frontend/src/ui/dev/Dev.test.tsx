// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import DevToolView from './index';
import { pageList } from '../../seo/pages';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Sets a React-controlled field's value the way typing does. */
function type(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

async function mount(slug: string) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  await act(async () => root.render(<DevToolView page={pageList.find((p) => p.slug === slug)!} />));
  // Some tools (the YAML converter) load their code on first use.
  for (let i = 0; i < 40 && !el.querySelector('.dev'); i++) await act(() => new Promise((r) => setTimeout(r, 25)));
  return { el, unmount: () => act(() => root.unmount()) };
}

describe('developer tools', () => {
  it('every page opens its tool', async () => {
    const dev = pageList.filter((p) => p.kind === 'dev');
    expect(dev.length).toBe(15);
    for (const p of dev) {
      const { el, unmount } = await mount(p.slug);
      expect(el.querySelector('.dev'), p.slug).toBeTruthy();
      unmount();
    }
  });

  it('JSON formatter formats and reports errors', async () => {
    const { el, unmount } = await mount('json-formatter');
    const [input, output] = el.querySelectorAll('textarea');
    await act(async () => type(input, '{"a":1}'));
    expect(output.value).toBe('{\n  "a": 1\n}');
    expect(el.textContent).toContain('Valid JSON');
    await act(async () => type(input, '{"a":1,}'));
    expect(el.querySelector('.dev-status .bad')?.textContent).toContain('line 1');
    unmount();
  });

  it('Base64 encodes text', async () => {
    const { el, unmount } = await mount('base64');
    const [input, output] = el.querySelectorAll('textarea');
    await act(async () => type(input, 'Hello'));
    expect(output.value).toBe('SGVsbG8=');
    unmount();
  });

  it('regex tester highlights matches', async () => {
    const { el, unmount } = await mount('regex-tester');
    await act(async () => type(el.querySelector('#rx-pattern')!, '\\d+'));
    await act(async () => type(el.querySelector('textarea')!, 'a1 b22'));
    await act(() => new Promise((r) => setTimeout(r, 200)));
    expect([...el.querySelectorAll('.rx-hl mark')].map((m) => m.textContent)).toEqual(['1', '22']);
    expect(el.textContent).toContain('2 matches');
    unmount();
  });

  it('color converter reads a name', async () => {
    const { el, unmount } = await mount('color-converter');
    await act(async () => type(el.querySelector('#clr-text')!, 'teal'));
    expect(el.textContent).toContain('rgb(0 128 128)');
    expect(el.textContent).toContain('CSS name: teal');
    unmount();
  });

  it('UUID generator shows one id', async () => {
    const { el, unmount } = await mount('uuid-generator');
    expect(el.querySelector('.dev-one output')?.textContent).toMatch(/^[0-9a-f-]{36}$/);
    unmount();
  });
});
