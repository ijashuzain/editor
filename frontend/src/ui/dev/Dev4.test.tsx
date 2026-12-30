// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import DevToolView from './index';
import { pageList } from '../../seo/pages';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function type(el: HTMLTextAreaElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

async function mount(slug: string) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  await act(async () => root.render(<DevToolView page={pageList.find((p) => p.slug === slug)!} />));
  return { el, unmount: () => act(() => root.unmount()) };
}

/** Waits for the library behind a tool to load and the result to show. */
async function settle(done: () => boolean) {
  for (let i = 0; i < 80 && !done(); i++) await act(() => new Promise((r) => setTimeout(r, 25)));
}
const button = (el: HTMLElement, text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;
const click = (b: Element) => act(async () => (b as HTMLElement).click());

describe('code beautifier and minifiers', () => {
  it('beautifier reads the language and formats it', async () => {
    const { el, unmount } = await mount('code-beautifier');
    const [input, output] = el.querySelectorAll('textarea');
    await act(async () => type(input, '.a{color:red;margin:0}'));
    await settle(() => !!output.value);
    expect(output.value).toBe('.a {\n  color: red;\n  margin: 0\n}');
    expect(el.textContent).toContain('Reading it as CSS');
    await click(button(el, '4 spaces'));
    await settle(() => output.value.includes('    color'));
    expect(output.value).toContain('\n    color: red;');
    await click(el.querySelector('button[aria-label="Clear"]')!);
    await click(button(el, 'JS sample'));
    await settle(() => output.value.startsWith('function greet'));
    expect(output.value.split('\n')[1]).toBe('    if (!n) {');
    expect(button(el, 'JavaScript').getAttribute('aria-checked')).toBe('true');
    unmount();
  });

  it('CSS minifier shows the saving, and the spot of an error', async () => {
    const { el, unmount } = await mount('css-minifier');
    const [input, output] = el.querySelectorAll('textarea');
    await click(button(el, 'Try a sample'));
    await settle(() => !!output.value);
    expect(output.value).toContain('/*! theme v1.2 | MIT */');
    expect(el.querySelector('.code-saved')!.textContent).toMatch(/\d+% smaller/);
    await act(async () => type(input, '.a {\n  color red;\n}'));
    await settle(() => !output.value);
    expect(el.querySelector('.dev-status .bad')!.textContent).toContain('a colon (:) is missing (line 2, column 9)');
    await click(button(el, 'Go to error'));
    expect(input.selectionStart).toBe('.a {\n  color red;'.indexOf(' red') + 1);
    unmount();
  });

  it('JavaScript minifier follows its switches', async () => {
    const { el, unmount } = await mount('javascript-minifier');
    const [input, output] = el.querySelectorAll('textarea');
    await act(async () => type(input, 'function add(first, second) {\n  return first + second;\n}\nconsole.log(add(1, 2));'));
    await settle(() => !!output.value);
    expect(output.value).toMatch(/^function add\((\w),(\w)\)\{return \1\+\2\}console\.log\(add\(1,2\)\);$/);
    await click([...el.querySelectorAll('label.dev-check')].find((l) => l.textContent?.includes('Shorten names'))!.querySelector('input')!);
    await settle(() => output.value.includes('first'));
    expect(output.value).toBe('function add(first,second){return first+second}console.log(add(1,2));');
    await act(async () => type(input, 'const = 1;'));
    await settle(() => !output.value);
    expect(el.querySelector('.dev-status .bad')!.textContent).toMatch(/line 1, column 7/);
    unmount();
  });
});
