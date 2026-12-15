// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import WebToolView from './index';
import { pageList } from '../../seo/pages';
import { TOOLS } from '../../platform/tools';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function type(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

/** Renders a page's tool and waits for its lazily loaded code. */
async function mount(slug: string) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  await act(async () => root.render(<WebToolView page={pageList.find((p) => p.slug === slug)!} />));
  for (let i = 0; i < 20 && !el.querySelector('.web'); i++) await act(() => new Promise((r) => setTimeout(r, 20)));
  return { el, unmount: () => act(() => root.unmount()) };
}

describe('web and SEO tools', () => {
  it('have four pages, each on the home page and opening its tool', async () => {
    const web = pageList.filter((p) => p.kind === 'web');
    expect(web.map((p) => p.slug).sort()).toEqual(['meta-tag-generator', 'slug-generator', 'social-media-character-counter', 'text-to-favicon']);
    const listed = TOOLS.filter((t) => t.category === 'web').map((t) => t.href!.slice(1));
    expect(listed.sort()).toEqual(web.map((p) => p.slug).sort());
    for (const p of web) {
      expect(p.group).toBe('web');
      const { el, unmount } = await mount(p.slug);
      expect(el.querySelector('.web'), p.slug).toBeTruthy();
      unmount();
    }
  });

  it('meta tag generator writes tags as you type', async () => {
    const { el, unmount } = await mount('meta-tag-generator');
    const title = el.querySelector<HTMLInputElement>('input.dev-field')!;
    await act(async () => type(title, 'My <Page>'));
    const out = [...el.querySelectorAll('textarea')].at(-1)!;
    expect(out.value).toContain('<title>My &lt;Page&gt;</title>');
    expect(el.querySelector('.serp-title')?.textContent).toBe('My <Page>');
    unmount();
  });

  it('slug generator makes one slug or a list', async () => {
    const { el, unmount } = await mount('slug-generator');
    const input = el.querySelector('textarea')!;
    await act(async () => type(input, 'Hello, Wörld!'));
    expect(el.querySelector('.web-slug output')?.textContent).toBe('hello-world');
    await act(async () => type(input, 'One\nTwo Three'));
    expect([...el.querySelectorAll('.web-slugs td')].map((td) => td.textContent)).toEqual(['one', 'two-three']);
    unmount();
  });

  it('character counter shows what runs over', async () => {
    const { el, unmount } = await mount('social-media-character-counter');
    await act(async () => type(el.querySelector('textarea')!, 'x'.repeat(290)));
    const xRow = el.querySelector('.sc-row[aria-pressed="true"]')!;
    expect(xRow.textContent).toContain('290 / 280');
    expect(xRow.textContent).toContain('10 over');
    expect(el.querySelector('.sc-cut mark')?.textContent).toBe('x'.repeat(10));
    unmount();
  });
});
