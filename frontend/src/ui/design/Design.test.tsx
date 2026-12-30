// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import DesignToolView from './index';
import { pageList } from '../../seo/pages';
import { TOOLS } from '../../platform/tools';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function type(el: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

/** Renders a page's tool and waits for its lazily loaded code. */
async function mount(slug: string) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const root = createRoot(el);
  await act(async () => root.render(<DesignToolView page={pageList.find((p) => p.slug === slug)!} />));
  for (let i = 0; i < 20 && !el.querySelector('.design'); i++) await act(() => new Promise((r) => setTimeout(r, 20)));
  return { el, unmount: () => act(() => root.unmount()) };
}

const button = (el: Element, text: string) => [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;
const click = (b: Element) => act(async () => (b as HTMLElement).click());

describe('design and color tools', () => {
  it('have seven pages, each on the home page and opening its tool', async () => {
    const design = pageList.filter((p) => p.kind === 'design');
    expect(design.map((p) => p.slug).sort()).toEqual(['border-radius-generator', 'box-shadow-generator', 'color-palette-generator', 'contrast-checker', 'css-gradient-generator', 'font-pairing', 'html-color-picker']);
    const listed = TOOLS.filter((t) => t.category === 'design').map((t) => t.href!.slice(1));
    expect(listed.sort()).toEqual(design.map((p) => p.slug).sort());
    for (const p of design) {
      expect(p.group).toBe('design');
      const { el, unmount } = await mount(p.slug);
      expect(el.querySelector('.design'), p.slug).toBeTruthy();
      unmount();
    }
  });

  it('palette generator follows the base color and keeps locked colors', async () => {
    const { el, unmount } = await mount('color-palette-generator');
    const hexes = () => [...el.querySelectorAll('.dz-hex')].map((b) => b.textContent);
    expect(hexes()).toHaveLength(5);
    expect(hexes()).toContain('#2383e2');
    await click(el.querySelector('.dz-lock')!);
    const first = hexes()[0];
    await act(async () => type(el.querySelector<HTMLInputElement>('.dz-field input.dev-field')!, '#e03e3e'));
    expect(hexes()[0]).toBe(first);
    expect(hexes()).toContain('#e03e3e');
    await click(button(el, 'CSS variables'));
    expect(el.querySelector('textarea')!.value).toMatch(/^:root \{\n {2}--color-1: /);
    unmount();
  });

  it('color picker shows the codes of a typed color', async () => {
    const { el, unmount } = await mount('html-color-picker');
    await act(async () => type(el.querySelector<HTMLInputElement>('.dz-field input.dev-field')!, 'rgb(255 0 0)'));
    const codes = [...el.querySelectorAll('.clr-formats code')].map((c) => c.textContent);
    expect(codes).toContain('#ff0000');
    expect(codes).toContain('hsl(0 100% 50%)');
    expect(codes.some((c) => c?.startsWith('oklch('))).toBe(true);
    expect(el.querySelectorAll('.clr-shade')).toHaveLength(18);
    unmount();
  });

  it('gradient generator writes CSS and changes type', async () => {
    const { el, unmount } = await mount('css-gradient-generator');
    const css = () => el.querySelector('textarea')!.value;
    expect(css()).toContain('linear-gradient(90deg, #2383e2 0%, #9b51e0 100%)');
    await click(button(el, 'Conic'));
    expect(css()).toContain('conic-gradient(from 90deg at 50% 50%');
    expect(el.querySelectorAll('.dz-handle')).toHaveLength(2);
    await act(async () => el.querySelector('.dz-handle')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
    expect(css()).toContain('#2383e2 1%');
    unmount();
  });

  it('contrast checker scores a pair and offers a passing fix', async () => {
    const { el, unmount } = await mount('contrast-checker');
    expect(el.querySelector('.dz-ratio output')!.textContent).toBe('4.47:1');
    expect(el.querySelector('.dz-levels li')!.textContent).toContain('Fail');
    await click(button(el, 'Use this text color'));
    const ratio = parseFloat(el.querySelector('.dz-ratio output')!.textContent!);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
    expect(ratio).toBeLessThan(5);
    unmount();
  });

  it('font pair finder previews pairs and gives the code to paste', async () => {
    const { el, unmount } = await mount('font-pairing');
    expect(el.querySelectorAll('.dz-pair-card').length).toBe(24);
    await click(button(el, 'Tech'));
    const cards = el.querySelectorAll('.dz-pair-card');
    expect(cards.length).toBe(4);
    await click(cards[0]);
    const code = el.querySelector('textarea')!.value;
    expect(code).toContain('Space+Grotesk');
    expect(code).toContain("font-family: 'IBM Plex Sans', sans-serif;");
    expect(document.head.querySelector('link[data-font-pair="space-grotesk-ibm-plex-sans"]')).toBeTruthy();
    unmount();
  });
});

describe('box shadow and border radius', () => {
  it('box shadow generator edits layers, presets and pasted shadows', async () => {
    const { el, unmount } = await mount('box-shadow-generator');
    const css = () => el.querySelector('textarea')!.value;
    expect(css()).toBe('.box {\n  box-shadow: 0 8px 24px -4px rgba(0, 0, 0, 0.18);\n}');
    await act(async () => type(el.querySelector<HTMLInputElement>('input[aria-label="Blur"]')!, '10'));
    expect(css()).toContain('0 8px 10px -4px');
    await click(button(el, 'Add layer'));
    expect(el.querySelectorAll('.dz-layer')).toHaveLength(2);
    expect(css()).toContain(',\n    0 2px 6px rgba(0, 0, 0, 0.12);');
    await click(el.querySelector('input[type="checkbox"]')!);
    expect(css()).toContain('inset 0 2px 6px');
    await click(button(el, 'Card'));
    expect(el.querySelectorAll('.dz-layer')).toHaveLength(3);
    const paste = el.querySelector<HTMLInputElement>('#shadow-paste')!;
    await act(async () => type(paste, 'nonsense'));
    expect(el.textContent).toContain('That isn’t a box-shadow');
    await act(async () => type(paste, 'box-shadow: 4px 4px 0 #e03e3e;'));
    await click(button(el, 'Load'));
    expect(css()).toBe('.box {\n  box-shadow: 4px 4px 0 #e03e3e;\n}');
    expect((el.querySelector('[data-testid="shadow-preview"]') as HTMLElement).style.boxShadow).toContain('4px 4px 0');
    unmount();
  });

  it('border radius generator links, splits and stretches corners', async () => {
    const { el, unmount } = await mount('border-radius-generator');
    const css = () => el.querySelector('textarea')!.value;
    expect(css()).toBe('.box {\n  border-radius: 16px;\n}');
    await act(async () => type(el.querySelector<HTMLInputElement>('input[aria-label="All corners"]')!, '30'));
    expect(css()).toContain('border-radius: 30px;');
    await click(el.querySelectorAll('input[type="checkbox"]')[0]);
    // Corners are laid out as they sit on the box.
    expect([...el.querySelectorAll('.dz-corner input[type="range"]')].map((i) => i.getAttribute('aria-label'))).toEqual(['Top left', 'Top right', 'Bottom left', 'Bottom right']);
    await act(async () => type(el.querySelector<HTMLInputElement>('input[aria-label="Top right"]')!, '0'));
    expect(css()).toContain('border-radius: 30px 0 30px 30px;');
    await click(button(el, '%'));
    expect(css()).toMatch(/border-radius: 9% 0 9% 9%;/);
    await click(el.querySelectorAll('input[type="checkbox"]')[1]);
    await act(async () => type(el.querySelector<HTMLInputElement>('input[aria-label="Top left down"]')!, '40'));
    expect(css()).toContain('border-radius: 9% 0 9% 9% / 40% 0 9% 9%;');
    await click(button(el, 'Circle'));
    expect(css()).toContain('border-radius: 50%;');
    unmount();
  });
});
