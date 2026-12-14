// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { beforeAll, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MapView } from './MapView';
import { addChild, newMap, topic } from '../../../everyday/mindmap/model';
import { loadMap } from '../../../everyday/mindmap/storage';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  (SVGElement.prototype as any).setPointerCapture = () => {};
  Element.prototype.getBoundingClientRect = function () {
    return { left: 0, top: 0, width: 1000, height: 800, right: 1000, bottom: 800, x: 0, y: 0, toJSON() {} } as DOMRect;
  };
  HTMLCanvasElement.prototype.getContext = (() => null) as any;
});

const key = (k: string, extra: KeyboardEventInit = {}) =>
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...extra }));
  });
function type(div: HTMLElement, text: string) {
  const ta = div.querySelector('textarea.mm-edit') as HTMLTextAreaElement;
  expect(ta).toBeTruthy();
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
  act(() => {
    set.call(ta, text);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  });
  return ta;
}
const press = (el: Element, k: string, extra: KeyboardEventInit = {}) =>
  act(() => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra }));
  });
const topics = (div: HTMLElement) => [...div.querySelectorAll('.mm-topic > text')].map((t) => t.textContent?.trim()).filter(Boolean);
const selectedText = (div: HTMLElement) => div.querySelector('.mm-sel')?.parentElement?.querySelector(':scope > text')?.textContent?.trim();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('mind map editor', () => {
  it('adds topics from the keyboard, edits, undoes and saves', async () => {
    const m = newMap('Test');
    const div = document.createElement('div');
    document.body.appendChild(div);
    const root = createRoot(div);
    act(() => root.render(<MapView initial={m} onClose={() => {}} />));
    expect(topics(div)).toEqual(['Central idea']);
    expect(div.textContent).toContain('Press Tab to add a topic');

    // Tab adds a topic under the central idea and starts typing in it.
    key('Tab');
    press(type(div, 'Alpha'), 'Enter');
    expect(div.querySelector('textarea.mm-edit')).toBeNull();
    expect(topics(div)).toEqual(['Central idea', 'Alpha']);

    // Enter adds the next topic; Tab from inside it adds one under it.
    key('Enter');
    press(type(div, 'Beta'), 'Tab');
    press(type(div, 'Beta child'), 'Enter');
    expect(topics(div)).toEqual(['Central idea', 'Alpha', 'Beta', 'Beta child']);

    // A new topic left empty goes away again.
    key('Enter');
    press(type(div, '  '), 'Enter');
    expect(topics(div)).toHaveLength(4);

    // Typing a letter writes over the selected topic.
    key('X');
    const ta = div.querySelector('textarea.mm-edit') as HTMLTextAreaElement;
    expect(ta.value).toBe('X');
    press(type(div, 'Renamed'), 'Enter');
    expect(topics(div)).toContain('Renamed');
    expect(topics(div)).not.toContain('Beta child');

    // Escape drops changes to an existing topic.
    key('F2');
    press(type(div, 'Nope'), 'Escape');
    expect(topics(div)).toContain('Renamed');

    // Undo brings back the old text; redo puts the new one back.
    key('z', { ctrlKey: true });
    expect(topics(div)).toContain('Beta child');
    key('y', { ctrlKey: true });
    expect(topics(div)).toContain('Renamed');

    // Delete removes the selected topic; the central idea can't be deleted.
    key('Delete');
    expect(topics(div)).toEqual(['Central idea', 'Alpha', 'Beta']);

    // Space folds a branch and shows how many topics are hidden.
    key('Tab');
    press(type(div, 'Gamma'), 'Enter');
    expect(selectedText(div)).toBe('Gamma');
    // The arrow towards the central idea goes back to Gamma's parent, whichever side it is on.
    key('ArrowLeft');
    if (selectedText(div) === 'Gamma') key('ArrowRight');
    expect(selectedText(div)).toBe('Beta');
    key(' ');
    expect(topics(div)).toEqual(['Central idea', 'Alpha', 'Beta']);
    expect(div.querySelector('.mm-fold')?.textContent).toBe('1');

    await act(async () => {
      await sleep(600);
    });
    const saved = await loadMap(m.id);
    expect(saved?.root.children.map((c) => c.text)).toEqual(['Alpha', 'Beta']);
    expect(saved?.root.children[1].collapsed).toBe(true);
    act(() => root.unmount());
  });

  it('pastes an outline as topics', () => {
    const div = document.createElement('div');
    document.body.appendChild(div);
    const root = createRoot(div);
    act(() => root.render(<MapView initial={newMap('Paste')} onClose={() => {}} />));
    const e = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.assign(e, { clipboardData: { getData: () => '- One\n  - Two\n- Three' } });
    act(() => {
      window.dispatchEvent(e);
    });
    expect(topics(div)).toEqual(['Central idea', 'One', 'Two', 'Three']);
    act(() => root.unmount());
  });

  it('drags a topic onto another to move it there', () => {
    const m = newMap('Drag');
    m.root = addChild(addChild(m.root, m.root.id, topic('A')).root, m.root.id, topic('B')).root;
    let closedWith = '';
    const div = document.createElement('div');
    document.body.appendChild(div);
    const root = createRoot(div);
    act(() => root.render(<MapView initial={m} onClose={() => (closedWith = 'closed')} />));
    const svg = div.querySelector('svg.mm-canvas')!;
    const g = svg.querySelector('g')!;
    const [, tx, ty, k] = /translate\(([-\d.e]+) ([-\d.e]+)\) scale\(([-\d.e]+)\)/.exec(g.getAttribute('transform')!)!.map(Number);
    const centre = (name: string) => {
      const grp = [...svg.querySelectorAll('.mm-topic')].find((x) => x.querySelector(':scope > text')?.textContent?.trim() === name)!;
      const r = grp.querySelector('rect')!;
      const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((a) => Number(r.getAttribute(a)));
      return [(x + w / 2) * k + tx, (y + h / 2) * k + ty];
    };
    const ptr = (type: string, [x, y]: number[]) => {
      const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 });
      Object.assign(e, { pointerId: 1, pointerType: 'mouse' });
      act(() => {
        svg.dispatchEvent(e);
      });
    };
    const from = centre('B');
    const to = centre('A');
    ptr('pointerdown', from);
    ptr('pointermove', [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]);
    ptr('pointermove', to);
    expect(svg.querySelector('.mm-drop')).toBeTruthy();
    ptr('pointerup', to);
    // B now hangs off A, so it is drawn further out than A.
    const a = centre('A');
    const b = centre('B');
    expect(Math.abs(b[0] - tx)).toBeGreaterThan(Math.abs(a[0] - tx));
    // Undo puts it back.
    key('z', { ctrlKey: true });
    expect(Math.abs(centre('B')[0] - tx)).toBeLessThan(Math.abs(b[0] - tx));
    expect(closedWith).toBe('');
    act(() => root.unmount());
  });
});
