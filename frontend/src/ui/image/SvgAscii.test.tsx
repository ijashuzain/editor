// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import ImageToolView from './index';
import { toolPages } from '../../seo/pages';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let el: HTMLDivElement;

beforeAll(() => {
  // jsdom has no object URLs; the previews only need a string.
  URL.createObjectURL ??= () => 'blob:test';
  URL.revokeObjectURL ??= () => {};
});

async function show(slug: string) {
  el = document.createElement('div');
  document.body.append(el);
  root = createRoot(el);
  await act(async () => root!.render(<ImageToolView page={toolPages[slug]} />));
}

afterEach(() => {
  act(() => root?.unmount());
  el.remove();
});

async function type(field: HTMLTextAreaElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field, value);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const settle = () => act(async () => new Promise((r) => setTimeout(r, 400)));

const SVG = `<?xml version="1.0"?>
<!-- made by hand -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">
  <circle cx="12.000000" cy="12.000000" r="10.123456" fill="#ff0000" />
</svg>`;

describe('SVG optimizer page', () => {
  it('optimizes pasted code and shows the size, pictures and new code', async () => {
    await show('svg-optimizer');
    expect(el.textContent).toContain('Drop SVG files to optimize');
    await type(el.querySelector('textarea')!, SVG);
    await settle();
    expect(el.textContent).toMatch(/% smaller/);
    expect(el.querySelectorAll('.svg-compare img')).toHaveLength(2);
    const code = el.querySelector('.svg-code')!.textContent!;
    expect(code).toContain('viewBox="0 0 24 24"');
    expect(code).not.toContain('<!--');
    expect(code).not.toContain('10.123456');
  });

  it('explains when the pasted text is not SVG', async () => {
    await show('svg-optimizer');
    await type(el.querySelector('textarea')!, 'just some words');
    await settle();
    expect(el.textContent).toContain('This is not SVG code');
    expect(el.querySelector('.svg-compare')).toBeNull();
  });
});

describe('image to ASCII page', () => {
  it('asks for an image first', async () => {
    await show('image-to-ascii');
    expect(el.textContent).toContain('Drop an image to turn into ASCII art');
  });
});
