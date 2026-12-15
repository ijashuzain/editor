// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import DevToolView from './index';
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
  await act(async () => root.render(<DevToolView page={pageList.find((p) => p.slug === slug)!} />));
  return { el, unmount: () => act(() => root.unmount()) };
}

const wait = (ms = 50) => act(() => new Promise((r) => setTimeout(r, ms)));
const button = (el: HTMLElement, text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent?.includes(text))!;

describe('developer tools, second set', () => {
  it('JWT decoder reads the sample token', async () => {
    const { el, unmount } = await mount('jwt-decoder');
    await act(async () => button(el, 'Try a sample').click());
    const panes = [...el.querySelectorAll('textarea')];
    expect(panes[1].value).toContain('"alg": "HS256"');
    expect(panes[2].value).toContain('"name": "Asha Menon"');
    expect(el.textContent).toContain('signature not checked');
    await act(async () => type(panes[0], 'not a token'));
    expect(el.querySelector('.dev-status .bad')?.textContent).toContain('three parts');
    unmount();
  });

  it('hash generator hashes text', async () => {
    const { el, unmount } = await mount('hash-generator');
    await act(async () => type(el.querySelector('textarea')!, 'abc'));
    await wait();
    const codes = [...el.querySelectorAll('.hash-list code')].map((c) => c.textContent);
    expect(codes).toContain('900150983cd24fb0d6963f7d28e17f72');
    expect(codes).toContain('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    await act(async () => type(el.querySelector('input[aria-label="Hash to compare"]')!, 'BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD'));
    expect(el.textContent).toContain('It matches the SHA-256 hash.');
    unmount();
  });

  it('timestamp converter reads seconds', async () => {
    const { el, unmount } = await mount('timestamp-converter');
    await act(async () => type(el.querySelector('#ts-input')!, '1734259200'));
    expect(el.textContent).toContain('2024-12-15T10:40:00.000Z');
    expect(el.textContent).toContain('Read as seconds');
    unmount();
  });

  it('cron builder explains and lists runs', async () => {
    const { el, unmount } = await mount('cron-expression-builder');
    await act(async () => type(el.querySelector('#cron-expr')!, '*/15 * * * *'));
    expect(el.querySelector('.cron-say')?.textContent).toBe('Every 15 minutes.');
    expect(el.querySelectorAll('.cron-runs li').length).toBe(8);
    await act(async () => type(el.querySelector('input[aria-label="Hour"]')!, '9'));
    expect((el.querySelector('#cron-expr') as HTMLInputElement).value).toBe('*/15 9 * * *');
    unmount();
  });

  it('CSV to JSON converts the sample', async () => {
    const { el, unmount } = await mount('csv-to-json');
    await act(async () => button(el, 'Try a sample').click());
    await wait();
    const out = JSON.parse(el.querySelectorAll('textarea')[1].value);
    expect(out[1]).toEqual({ name: 'Rahul, Jr.', city: 'Bengaluru', age: 27, member: false });
    expect(el.textContent).toContain('3 rows');
    unmount();
  });

  it('SQL formatter formats the sample', async () => {
    const { el, unmount } = await mount('sql-formatter');
    await act(async () => button(el, 'Try a sample').click());
    await wait(500);
    const out = el.querySelectorAll('textarea')[1].value;
    expect(out.startsWith('SELECT\n  u.id,')).toBe(true);
    expect(out).toContain("o.status = 'paid'");
    unmount();
  });
});
