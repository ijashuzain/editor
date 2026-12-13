// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { describe, expect, it, beforeAll } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { BoardView } from './Board';
import { useBoard } from './state';
import { newBoard, listBoards, loadBoard } from '../../whiteboard/storage';
import { svgBlob } from '../../whiteboard/export';
import { boardSvg } from '../../whiteboard/render';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  (SVGElement.prototype as any).setPointerCapture = () => {};
  Element.prototype.getBoundingClientRect = function () {
    return { left: 0, top: 0, width: 1000, height: 800, right: 1000, bottom: 800, x: 0, y: 0, toJSON() {} } as DOMRect;
  };
});

function ptr(el: Element, type: string, x: number, y: number, extra: Record<string, unknown> = {}) {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, ...extra });
  Object.assign(e, { pointerId: (extra.pointerId as number) ?? 1, pointerType: (extra.pointerType as string) ?? 'mouse', pressure: 0.5 });
  act(() => {
    el.dispatchEvent(e);
  });
}
const drag = (el: Element, pts: [number, number][], extra: Record<string, unknown> = {}) => {
  ptr(el, 'pointerdown', pts[0][0], pts[0][1], extra);
  for (const p of pts.slice(1)) ptr(el, 'pointermove', p[0], p[1], extra);
  const last = pts[pts.length - 1];
  ptr(el, 'pointerup', last[0], last[1], extra);
};
const key = (k: string, extra: KeyboardEventInit = {}) =>
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...extra }));
  });
const S = useBoard.getState;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('board smoke', () => {
  it('draws, selects, moves, attaches, edits, undoes and saves', async () => {
    const b = newBoard('Test');
    S().open(b);
    const div = document.createElement('div');
    document.body.appendChild(div);
    const root = createRoot(div);
    let closed = false;
    act(() => root.render(<BoardView onClose={() => (closed = true)} />));
    const svg = div.querySelector('svg.wb-canvas')!;
    expect(svg).toBeTruthy();
    expect(S().view).toMatchObject({ x: 500, y: 400, zoom: 1 });
    expect(div.textContent).toContain('Draw, type or drop an image');

    // Rectangle by dragging (screen 500,400 is board 0,0).
    act(() => S().setTool('rect'));
    drag(svg, [[500, 400], [600, 450], [700, 500]]);
    expect(S().elements).toHaveLength(1);
    expect(S().elements[0]).toMatchObject({ type: 'rect', x: 0, y: 0, w: 200, h: 100 });
    expect(S().tool).toBe('select');
    expect(S().selected).toEqual([S().elements[0].id]);

    // Ellipse by a click: standard size.
    act(() => S().setTool('ellipse'));
    drag(svg, [[1000 - 100, 400]]);
    expect(S().elements[1]).toMatchObject({ type: 'ellipse', w: 120, h: 120 });

    // Arrow from inside the rectangle to inside the ellipse attaches to both.
    act(() => S().setTool('arrow'));
    drag(svg, [[600, 450], [750, 420], [900, 400]]);
    const arrow = S().elements[2] as any;
    expect(arrow.type).toBe('arrow');
    expect(arrow.from).toBe(S().elements[0].id);
    expect(arrow.to).toBe(S().elements[1].id);
    expect(arrow.x1).toBeGreaterThan(200); // on the rectangle's right edge
    expect(div.querySelectorAll('.wb-sel circle.wb-handle')).toHaveLength(2);

    // Select the ellipse by its outline and move it down: the arrow follows.
    const ellipseId = S().elements[1].id;
    drag(svg, [[1000 - 100, 400 - 60], [900, 400], [900, 600]]);
    expect(S().selected).toEqual([ellipseId]);
    expect((S().elements[1] as any).y).toBeCloseTo(-60 + 260, 0);
    expect((S().elements[2] as any).y2).toBeGreaterThan(100);

    // Resize the ellipse from its bottom-right handle.
    const e0 = S().elements[1] as any;
    const hx = e0.x + e0.w + 500 + 4, hy = e0.y + e0.h + 400 + 4;
    drag(svg, [[hx, hy], [hx + 40, hy + 40]]);
    expect((S().elements[1] as any).w).toBeCloseTo(160, 0);

    // Pen stroke.
    act(() => S().setTool('pen'));
    drag(svg, [[100, 100], [120, 130], [150, 140], [200, 120]]);
    const pen = S().elements[3] as any;
    expect(pen.type).toBe('pen');
    expect(pen.points.length).toBe(12);
    expect(div.querySelectorAll('path').length).toBeGreaterThan(2);

    // Undo / redo.
    key('z', { ctrlKey: true });
    expect(S().elements).toHaveLength(3);
    key('z', { ctrlKey: true, shiftKey: true });
    expect(S().elements).toHaveLength(4);

    // Eraser removes the stroke.
    act(() => S().setTool('eraser'));
    drag(svg, [[118, 128], [121, 131]]);
    expect(S().elements).toHaveLength(3);

    // Double-click on an empty spot types new text.
    act(() => S().setTool('select'));
    ptr(svg, 'pointerdown', 300, 700);
    ptr(svg, 'pointerup', 300, 700);
    ptr(svg, 'pointerdown', 301, 700);
    ptr(svg, 'pointerup', 301, 700);
    const ta = div.querySelector('textarea.wb-text-edit') as HTMLTextAreaElement;
    expect(ta).toBeTruthy();
    // The browser's mousedown after the tap must not take focus away from the new box,
    // and a blur straight after it opens must not close it.
    const md = new MouseEvent('mousedown', { bubbles: true, cancelable: true, clientX: 301, clientY: 700 });
    act(() => {
      svg.dispatchEvent(md);
    });
    expect(md.defaultPrevented).toBe(true);
    act(() => ta.blur());
    expect(S().editing).toBeTruthy();
    expect(div.querySelector('textarea.wb-text-edit')).toBe(ta);
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
    act(() => {
      setter.call(ta, 'Hello board');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
      ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    const text = S().elements[3] as any;
    expect(text).toMatchObject({ type: 'text', text: 'Hello board' });
    expect(text.w).toBeGreaterThan(20);
    expect(div.querySelector('textarea')).toBeNull();
    expect(div.querySelector('svg')!.innerHTML).toContain('Hello board');

    // Sticky note.
    act(() => S().setTool('sticky'));
    ptr(svg, 'pointerdown', 200, 200);
    const ta2 = div.querySelector('textarea.wb-text-edit.sticky') as HTMLTextAreaElement;
    expect(ta2).toBeTruthy();
    act(() => {
      setter.call(ta2, 'Idea one');
      ta2.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
      ta2.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(S().elements[4]).toMatchObject({ type: 'sticky', text: 'Idea one' });

    // Empty text is dropped.
    act(() => S().setTool('text'));
    ptr(svg, 'pointerdown', 800, 700);
    const ta3 = div.querySelector('textarea.wb-text-edit') as HTMLTextAreaElement;
    act(() => {
      ta3.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(S().elements).toHaveLength(5);

    // Select all, duplicate, delete.
    key('a', { ctrlKey: true });
    expect(S().selected).toHaveLength(5);
    key('d', { ctrlKey: true });
    expect(S().elements).toHaveLength(10);
    const dupArrow = S().elements.find((e) => e.type === 'arrow' && e.id !== arrow.id) as any;
    expect(dupArrow.from).not.toBe(arrow.from);
    expect(dupArrow.from).toBeTruthy();
    key('Delete');
    expect(S().elements).toHaveLength(5);

    // Marquee selection with the mouse.
    drag(svg, [[480, 380], [600, 450], [720, 520]]);
    expect(S().selected).toEqual([S().elements[0].id]);

    // Style change on the selection: fill.
    const fillBtn = div.querySelector('[aria-label="#ddebf1"]') as HTMLButtonElement;
    act(() => fillBtn.click());
    expect((S().elements[0] as any).fill).toBe('#ddebf1');

    // Pinch zoom with two fingers.
    const z0 = S().view.zoom;
    ptr(svg, 'pointerdown', 400, 400, { pointerId: 11, pointerType: 'touch' });
    ptr(svg, 'pointerdown', 600, 400, { pointerId: 12, pointerType: 'touch' });
    ptr(svg, 'pointermove', 300, 400, { pointerId: 11, pointerType: 'touch' });
    ptr(svg, 'pointermove', 700, 400, { pointerId: 12, pointerType: 'touch' });
    expect(S().view.zoom).toBeCloseTo(z0 * 2);
    ptr(svg, 'pointerup', 300, 400, { pointerId: 11, pointerType: 'touch' });
    ptr(svg, 'pointerup', 700, 400, { pointerId: 12, pointerType: 'touch' });
    expect(S().elements).toHaveLength(5);

    // SVG export contains everything.
    expect(svgBlob(S().elements, S().files, { background: '#ffffff' }).type).toBe('image/svg+xml');
    const svgText = boardSvg(S().elements, S().files, { background: '#ffffff' }).svg;
    expect(svgText).toContain('Hello board');
    expect(svgText).toContain('Idea one');
    expect(svgText).toContain('<ellipse');

    // Autosave reaches IndexedDB.
    await act(async () => {
      await sleep(1800);
    });
    const saved = await loadBoard(b.id);
    expect(saved?.elements).toHaveLength(5);
    const list = await listBoards();
    expect(list[0].thumb).toContain('<svg');

    // Back button saves and closes.
    const back = div.querySelector('[aria-label="All boards"]') as HTMLButtonElement;
    await act(async () => {
      back.click();
      await sleep(50);
    });
    expect(closed).toBe(true);
    act(() => root.unmount());
  });
});
