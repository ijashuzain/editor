import { describe, expect, it } from 'vitest';
import { addChild, addSibling, branchColor, count, find, move, newMap, remove, setText, shift, toggleCollapsed, topic } from './model';
import type { Topic } from './model';
import { estimate, layout, neighbour } from './layout';
import { mapFromOutline, parseFile, parseOutline, toFile, toMarkdown, toText } from './file';
import { mapSvg } from './render';

function sample(): Topic {
  let root = topic('Trip');
  for (const name of ['Travel', 'Stay', 'Food', 'Budget', 'Packing']) root = addChild(root, root.id, topic(name)).root;
  const travel = root.children[0].id;
  for (const name of ['Train', 'Taxi', 'Flight']) root = addChild(root, travel, topic(name)).root;
  return root;
}

describe('mind map model', () => {
  it('adds, edits and removes topics without changing the old tree', () => {
    const root = sample();
    const before = JSON.stringify(root);
    const r = addSibling(root, root.children[0].children[0].id);
    expect(count(r.root)).toBe(count(root) + 1);
    expect(JSON.stringify(root)).toBe(before);
    const edited = setText(r.root, r.id, 'Bus');
    expect(find(edited, r.id)?.t.text).toBe('Bus');
    expect(count(remove(edited, edited.children[0].id))).toBe(count(edited) - 5);
  });

  it('gives main branches their own colour, inherited below', () => {
    const root = sample();
    const colors = root.children.map((c) => c.color);
    expect(new Set(colors).size).toBe(colors.length);
    expect(branchColor(root, root.children[0].children[1].id)).toBe(root.children[0].color);
  });

  it('refuses to move a topic inside itself', () => {
    const root = sample();
    const travel = root.children[0];
    expect(move(root, travel.id, travel.children[0].id)).toBe(root);
    expect(move(root, root.id, travel.id)).toBe(root);
    const moved = move(root, travel.children[0].id, root.children[1].id);
    expect(find(moved, travel.children[0].id)?.parent?.id).toBe(root.children[1].id);
    expect(find(moved, travel.children[0].id)?.parent?.children).toHaveLength(1);
  });

  it('reorders siblings and folds branches', () => {
    const root = sample();
    const s = shift(root, root.children[1].id, -1);
    expect(s.children[0].text).toBe('Stay');
    expect(shift(root, root.children[0].id, -1)).toBe(root);
    const folded = toggleCollapsed(root, root.children[0].id);
    expect(folded.children[0].collapsed).toBe(true);
  });
});

describe('mind map layout', () => {
  it('splits branches between both sides with no overlapping topics', () => {
    const root = sample();
    const l = layout(root, estimate);
    const sides = new Set(l.boxes.filter((b) => b.depth === 1).map((b) => b.side));
    expect(sides.size).toBe(2);
    for (const a of l.boxes)
      for (const b of l.boxes) {
        if (a === b) continue;
        const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        expect(overlap, `${a.lines} / ${b.lines}`).toBe(false);
      }
    expect(l.edges).toHaveLength(l.boxes.length - 1);
  });

  it('hides folded topics and counts them', () => {
    const r2 = sample();
    const folded = toggleCollapsed(r2, r2.children[0].id);
    const l = layout(folded, estimate);
    expect(l.boxes).toHaveLength(count(r2) - 3);
    expect(l.byId.get(r2.children[0].id)?.hidden).toBe(3);
  });

  it('moves the selection with the arrow keys', () => {
    const root = sample();
    const l = layout(root, estimate);
    const first = l.boxes.find((b) => b.depth === 1)!;
    const back = neighbour(l, first.id, first.side === 1 ? 'ArrowLeft' : 'ArrowRight');
    expect(back).toBe(root.id);
  });

  it('wraps long text', () => {
    const long = topic('word '.repeat(80));
    const l = layout(long, estimate);
    expect(l.boxes[0].lines.length).toBeGreaterThan(3);
  });

  it('draws an SVG that escapes text', () => {
    const r = sample();
    const svg = mapSvg(layout({ ...r, text: '<b>&</b>' }, estimate)).svg;
    expect(svg).toContain('&lt;b&gt;&amp;&lt;/b&gt;');
    expect(svg).not.toContain('<b>');
  });
});

describe('mind map files', () => {
  it('round-trips the mind map file', () => {
    const m = newMap('Plans', sample());
    const back = parseFile(toFile(m));
    expect(back.name).toBe('Plans');
    expect(toMarkdown(back.root)).toBe(toMarkdown(m.root));
  });

  it('rejects files that are not mind maps', () => {
    expect(() => parseFile('{"hello":1}')).toThrow();
    expect(() => parseFile('not json')).toThrow();
  });

  it('turns outlines into topics and back', () => {
    const md = toMarkdown(sample());
    expect(md.startsWith('# Trip')).toBe(true);
    const root = mapFromOutline(md)!;
    expect(toMarkdown(root)).toBe(md);
    const text = toText(sample());
    expect(toMarkdown(mapFromOutline(text)!)).toBe(md);
  });

  it('reads pasted lists', () => {
    const top = parseOutline('- One\n  - Two\n  - Three\n- Four\n1. Five\n* [ ] Six');
    expect(top.map((t) => t.text)).toEqual(['One', 'Four', 'Five', 'Six']);
    expect(top[0].children.map((t) => t.text)).toEqual(['Two', 'Three']);
    expect(mapFromOutline('A\nB')?.children).toHaveLength(2);
    expect(mapFromOutline('   ')).toBeNull();
  });
});
