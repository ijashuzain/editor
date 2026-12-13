// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import TextToolView from './index';
import { toolPages } from '../../seo/pages';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let el: HTMLDivElement;

async function show(slug: string) {
  el = document.createElement('div');
  document.body.append(el);
  root = createRoot(el);
  await act(async () => root!.render(<TextToolView page={toolPages[slug]} />));
}

afterEach(() => {
  act(() => root?.unmount());
  el.remove();
  sessionStorage.clear();
});

/** Type into a React-controlled field. */
async function type(field: HTMLTextAreaElement | HTMLInputElement, value: string) {
  const proto = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(field, value);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const button = (label: string) => [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!;
const click = async (b: HTMLElement) => act(async () => b.click());

describe('text tools', () => {
  it('count words as you type', async () => {
    await show('word-counter');
    await type(el.querySelector('textarea')!, 'One two three. Four five!');
    const cells = Object.fromEntries([...el.querySelectorAll('.txt-stats div')].map((d) => [d.querySelector('dt')!.textContent, d.querySelector('dd')!.textContent]));
    expect(cells).toMatchObject({ Words: '5', Sentences: '2', Paragraphs: '1' });
    expect(el.textContent).toContain('Most used words');
  });

  it('change case and undo', async () => {
    await show('case-converter');
    const box = el.querySelector('textarea')!;
    await type(box, 'hello world');
    await click(button('UPPER CASE'));
    expect(box.value).toBe('HELLO WORLD');
    await click(button('Undo'));
    expect(box.value).toBe('hello world');
  });

  it('compare two texts', async () => {
    await show('text-compare');
    const [a, b] = el.querySelectorAll('textarea');
    await type(a, 'alpha\nbeta\n');
    await type(b, 'alpha\nbeta two\n');
    await click(button('Compare'));
    expect(el.querySelectorAll('.txt-line.del')).toHaveLength(1);
    expect(el.querySelectorAll('.txt-line.add')).toHaveLength(1);
    expect(el.querySelector('.txt-line.add mark')?.textContent).toContain('two');
  });

  it('make placeholder text', async () => {
    await show('lorem-ipsum-generator');
    expect(el.querySelector('textarea')!.value.startsWith('Lorem ipsum dolor sit amet')).toBe(true);
    await click(button('HTML'));
    expect(el.querySelector('textarea')!.value.startsWith('<p>Lorem ipsum')).toBe(true);
  });

  it('find and replace everywhere', async () => {
    await show('find-and-replace');
    const box = el.querySelector('textarea')!;
    await type(box, 'cat and Cat and concat');
    const [find, repl] = el.querySelectorAll<HTMLInputElement>('.txt-input input');
    await type(find, 'cat');
    expect(el.querySelector('.txt-status')!.textContent).toBe('3 matches');
    await click(el.querySelectorAll<HTMLInputElement>('.txt-check input')[1]);
    expect(el.querySelector('.txt-status')!.textContent).toBe('2 matches');
    await type(repl, 'dog');
    await click(button('Replace all'));
    expect(box.value).toBe('dog and dog and concat');
  });
});
