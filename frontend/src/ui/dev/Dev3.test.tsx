// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import DevToolView from './index';
import EverydayToolView from '../everyday/index';
import { pageList } from '../../seo/pages';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function type(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

async function mount(slug: string) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  const page = pageList.find((p) => p.slug === slug)!;
  await act(async () => root.render(page.kind === 'dev' ? <DevToolView page={page} /> : <EverydayToolView page={page} />));
  // Some tools (the YAML converter) load their code on first use.
  for (let i = 0; i < 40 && !el.querySelector('.dev'); i++) await act(() => new Promise((r) => setTimeout(r, 25)));
  return { el, unmount: () => act(() => root.unmount()) };
}

const wait = (ms = 50) => act(() => new Promise((r) => setTimeout(r, ms)));
const button = (el: HTMLElement, text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent?.includes(text))!;

describe('converter tools', () => {
  it('YAML to JSON converts, swaps and shows errors', async () => {
    const { el, unmount } = await mount('yaml-to-json');
    const [input, output] = el.querySelectorAll('textarea');
    await act(async () => type(input, 'name: editor\ntools:\n  - YAML\n'));
    await wait();
    expect(JSON.parse(output.value)).toEqual({ name: 'editor', tools: ['YAML'] });
    expect(el.textContent).toContain('Valid YAML');
    await act(async () => button(el, 'Swap').click());
    await wait();
    expect(el.querySelectorAll('textarea')[1].value).toContain('name: editor');
    expect(el.textContent).toContain('Valid JSON');
    await act(async () => button(el, 'YAML to JSON').click());
    await act(async () => type(el.querySelector('textarea')!, 'a: 1\n  b: 2\n'));
    await wait();
    expect(el.querySelector('.dev-status .bad')?.textContent).toContain('line 2');
    unmount();
  });

  it('YAML sample converts', async () => {
    const { el, unmount } = await mount('yaml-to-json');
    await act(async () => button(el, 'Try a sample').click());
    await wait();
    const out = JSON.parse(el.querySelectorAll('textarea')[1].value);
    expect(out.owner).toEqual({ theme: 'light', language: 'en', company: 'Vexel Lab', city: 'Kochi' });
    unmount();
  });

  it('number base converter updates every row from any row', async () => {
    const { el, unmount } = await mount('number-base-converter');
    await act(async () => type(el.querySelector<HTMLInputElement>('#nb-10')!, '255'));
    expect(el.querySelector<HTMLInputElement>('#nb-2')!.value).toBe('11111111');
    expect(el.querySelector<HTMLInputElement>('#nb-8')!.value).toBe('377');
    expect(el.querySelector<HTMLInputElement>('#nb-16')!.value).toBe('FF');
    expect(el.querySelector<HTMLInputElement>('#nb-custom')!.value).toBe('73');
    expect(el.textContent).toContain('8 bits');
    await act(async () => type(el.querySelector<HTMLInputElement>('#nb-16')!, '0x1F'));
    expect(el.querySelector<HTMLInputElement>('#nb-10')!.value).toBe('31');
    await act(async () => type(el.querySelector<HTMLInputElement>('#nb-2')!, '102'));
    expect(el.querySelector('.dev-status .bad')?.textContent).toContain('not a digit in base 2');
    unmount();
  });

  it('text to binary goes both ways', async () => {
    const { el, unmount } = await mount('text-to-binary');
    await act(async () => type(el.querySelector('textarea')!, 'Hi'));
    expect(el.querySelectorAll('textarea')[1].value).toBe('01001000 01101001');
    await act(async () => button(el, 'Swap').click());
    expect(el.querySelectorAll('textarea')[1].value).toBe('Hi');
    await act(async () => button(el, 'Hex').click());
    await act(async () => type(el.querySelector('textarea')!, 'zz'));
    expect(el.querySelector('.dev-status .bad')?.textContent).toContain('not a hex number');
    unmount();
  });

  it('Roman numeral converter goes both ways and explains mistakes', async () => {
    const { el, unmount } = await mount('roman-numeral-converter');
    await wait();
    const input = () => el.querySelector<HTMLInputElement>('#rn-input')!;
    await act(async () => type(input(), '2026'));
    expect(el.querySelector('.rn-answer')?.textContent).toBe('MMXXVI');
    await act(async () => type(input(), 'mcmxc'));
    expect(el.querySelector('.rn-answer')?.textContent).toBe('1,990');
    expect(el.querySelectorAll('.rn-part').length).toBe(3);
    await act(async () => type(input(), 'IIII'));
    expect(el.querySelector('.dev-status .bad')?.textContent).toContain('IV');
    unmount();
  });
});
