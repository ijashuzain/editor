// The tool bar and the style panel (colour, fill, size, line style, text size, and
// actions on the selection).

import {
  ArrowUpToLine,
  ArrowDownToLine,
  Circle,
  Copy,
  Eraser,
  Hand,
  Highlighter,
  ImagePlus,
  MousePointer2,
  MoveUpRight,
  Pencil,
  Slash,
  Square,
  StickyNote,
  Trash2,
  Type,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useMemo } from 'react';
import { withText } from '../../whiteboard/text';
import { FILLS, FONT_SIZES, INK, MARKERS, MARKER_SIZES, PALETTE, PEN_SIZES, STICKY_FILLS, STROKE_SIZES } from '../../whiteboard/types';
import type { El } from '../../whiteboard/types';
import { useBoard } from './state';
import type { Style, Tool } from './state';

const TOOLS: { id: Tool; name: string; key: string; icon: LucideIcon }[] = [
  { id: 'select', name: 'Select', key: 'V', icon: MousePointer2 },
  { id: 'hand', name: 'Move the board', key: 'H', icon: Hand },
  { id: 'pen', name: 'Pen', key: 'P', icon: Pencil },
  { id: 'marker', name: 'Highlighter', key: 'M', icon: Highlighter },
  { id: 'rect', name: 'Rectangle', key: 'R', icon: Square },
  { id: 'ellipse', name: 'Ellipse', key: 'O', icon: Circle },
  { id: 'line', name: 'Line', key: 'L', icon: Slash },
  { id: 'arrow', name: 'Arrow', key: 'A', icon: MoveUpRight },
  { id: 'text', name: 'Text', key: 'T', icon: Type },
  { id: 'sticky', name: 'Sticky note', key: 'S', icon: StickyNote },
  { id: 'eraser', name: 'Eraser', key: 'E', icon: Eraser },
];

export function Toolbar({ onImage }: { onImage: () => void }) {
  const tool = useBoard((s) => s.tool);
  const setTool = useBoard((s) => s.setTool);
  return (
    <nav className="wb-tools" aria-label="Tools">
      {TOOLS.map((t) => (
        <button
          key={t.id}
          className="btn icon"
          aria-label={t.name}
          aria-pressed={tool === t.id}
          data-tip={`${t.name} (${t.key})`}
          onClick={() => setTool(t.id)}
        >
          <t.icon size={17} strokeWidth={1.5} />
        </button>
      ))}
      <span className="wb-sep" />
      <button className="btn icon" aria-label="Add image" data-tip="Image (I)" onClick={onImage}>
        <ImagePlus size={17} strokeWidth={1.5} />
      </button>
    </nav>
  );
}

/* ---------- style panel ---------- */

const swatch = (c: string) => (c === INK ? 'var(--text)' : c === 'none' ? 'transparent' : c);
const colorName = (c: string) => (c === INK ? 'Ink' : c === 'none' ? 'No fill' : c);

function Swatches({ colors, value, onPick, custom }: { colors: string[]; value: string; onPick: (c: string) => void; custom?: boolean }) {
  return (
    <div className="wb-swatches">
      {colors.map((c) => (
        <button
          key={c}
          className={`wb-swatch${c === 'none' ? ' none' : ''}`}
          style={{ background: swatch(c) }}
          aria-label={colorName(c)}
          aria-pressed={value === c}
          title={colorName(c)}
          onClick={() => onPick(c)}
        />
      ))}
      {custom && (
        <label className="wb-swatch custom" title="Any colour" aria-pressed={!colors.includes(value)}>
          <input type="color" aria-label="Any colour" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'} onChange={(e) => onPick(e.target.value)} />
        </label>
      )}
    </div>
  );
}

function Sizes({ value, onPick, labels = ['S', 'M', 'L'] }: { value: number; onPick: (i: number) => void; labels?: string[] }) {
  return (
    <div className="wb-seg">
      {labels.map((l, i) => (
        <button key={l} className="btn" aria-pressed={value === i} onClick={() => onPick(i)}>
          {l}
        </button>
      ))}
    </div>
  );
}

const STROKED = new Set(['rect', 'ellipse', 'line', 'arrow']);

function sizeIndex(el: El | undefined, fallback: number) {
  if (!el || !('size' in el)) return fallback;
  const list = el.type === 'pen' ? (el.highlight ? MARKER_SIZES : PEN_SIZES) : STROKE_SIZES;
  return list.indexOf(el.size);
}

export function StylePanel({ onDelete, onDuplicate, onReorder }: { onDelete: () => void; onDuplicate: () => void; onReorder: (front: boolean) => void }) {
  const tool = useBoard((s) => s.tool);
  const style = useBoard((s) => s.style);
  const editing = useBoard((s) => s.editing);
  const elements = useBoard((s) => s.elements);
  const selected = useBoard((s) => s.selected);
  const sel = useMemo(() => {
    const ids = new Set(selected);
    return elements.filter((e) => ids.has(e.id));
  }, [elements, selected]);

  // What the panel is about: the selection, or the tool about to draw.
  const kinds = new Set<string>(
    sel.length
      ? sel.map((e) => (e.type === 'pen' && e.highlight ? 'marker' : e.type))
      : tool === 'select' || tool === 'hand' || tool === 'eraser'
        ? []
        : [tool],
  );
  if (!kinds.size) return null;

  const first = (pred: (e: El) => boolean) => sel.find(pred);
  const update = (pred: (e: El) => boolean, fn: (e: El) => El) => {
    if (!sel.length) return;
    const ids = new Set(sel.filter(pred).map((e) => e.id));
    if (!ids.size) return;
    useBoard.getState().apply((els) => els.map((e) => (ids.has(e.id) ? fn(e) : e)));
  };
  const set = (s: Partial<Style>) => useBoard.getState().setStyle(s);

  const showInk = ['rect', 'ellipse', 'line', 'arrow', 'pen', 'text'].some((k) => kinds.has(k));
  const showMarker = kinds.has('marker') && !showInk;
  const showFill = kinds.has('rect') || kinds.has('ellipse');
  const showSticky = kinds.has('sticky');
  const showSize = [...STROKED, 'pen', 'marker'].some((k) => kinds.has(k));
  const showDash = [...STROKED].some((k) => kinds.has(k));
  const showFont = kinds.has('text');
  const lines = sel.filter((e) => e.type === 'line' || e.type === 'arrow');

  const inkEl = first((e) => e.type !== 'image' && e.type !== 'sticky' && !(e.type === 'pen' && e.highlight));
  const inkValue = inkEl?.color ?? style.color;
  const markerEl = first((e) => e.type === 'pen' && !!e.highlight);
  const fillEl = first((e) => e.type === 'rect' || e.type === 'ellipse') as { fill: string } | undefined;
  const stickyEl = first((e) => e.type === 'sticky') as { fill: string } | undefined;
  const sizeEl = first((e) => 'size' in e);
  const dashEl = first((e) => STROKED.has(e.type)) as { dash?: boolean } | undefined;
  const textEl = first((e) => e.type === 'text') as { fontSize: number } | undefined;

  return (
    <aside className={`wb-panel${editing ? ' faded' : ''}`} aria-label="Style">
      {showInk && (
        <section>
          <h3>Colour</h3>
          <Swatches
            colors={PALETTE}
            value={inkValue}
            custom
            onPick={(color) => {
              set({ color });
              update((e) => e.type !== 'image' && e.type !== 'sticky' && !(e.type === 'pen' && e.highlight), (e) => ({ ...e, color }));
            }}
          />
        </section>
      )}
      {(showMarker || (kinds.has('marker') && showInk)) && (
        <section>
          <h3>Highlighter</h3>
          <Swatches
            colors={MARKERS}
            value={markerEl?.color ?? style.marker}
            custom
            onPick={(marker) => {
              set({ marker });
              update((e) => e.type === 'pen' && !!e.highlight, (e) => ({ ...e, color: marker }));
            }}
          />
        </section>
      )}
      {showFill && (
        <section>
          <h3>Fill</h3>
          <Swatches
            colors={FILLS}
            value={fillEl?.fill ?? style.fill}
            onPick={(fill) => {
              set({ fill });
              update((e) => e.type === 'rect' || e.type === 'ellipse', (e) => ({ ...e, fill }));
            }}
          />
        </section>
      )}
      {showSticky && (
        <section>
          <h3>Note colour</h3>
          <Swatches
            colors={STICKY_FILLS}
            value={stickyEl?.fill ?? style.sticky}
            onPick={(sticky) => {
              set({ sticky });
              update((e) => e.type === 'sticky', (e) => ({ ...e, fill: sticky }));
            }}
          />
        </section>
      )}
      {showSize && (
        <section>
          <h3>Size</h3>
          <Sizes
            value={sizeIndex(sizeEl, style.size)}
            onPick={(size) => {
              set({ size });
              update(
                (e) => 'size' in e,
                (e) => {
                  if (e.type === 'pen') return { ...e, size: (e.highlight ? MARKER_SIZES : PEN_SIZES)[size] };
                  return 'size' in e ? { ...e, size: STROKE_SIZES[size] } : e;
                },
              );
            }}
          />
        </section>
      )}
      {showDash && (
        <section>
          <h3>Line</h3>
          <div className="wb-seg">
            {[false, true].map((dash) => (
              <button
                key={String(dash)}
                className="btn"
                aria-pressed={(dashEl ? !!dashEl.dash : style.dash) === dash}
                onClick={() => {
                  set({ dash });
                  update((e) => STROKED.has(e.type), (e) => ({ ...e, dash: dash || undefined }));
                }}
              >
                {dash ? 'Dashed' : 'Solid'}
              </button>
            ))}
          </div>
        </section>
      )}
      {lines.length > 0 && (
        <section>
          <h3>End</h3>
          <div className="wb-seg">
            {(['line', 'arrow'] as const).map((type) => (
              <button
                key={type}
                className="btn"
                aria-pressed={lines.every((l) => l.type === type)}
                onClick={() => update((e) => e.type === 'line' || e.type === 'arrow', (e) => ({ ...e, type }) as El)}
              >
                {type === 'line' ? 'Plain' : 'Arrow'}
              </button>
            ))}
          </div>
        </section>
      )}
      {showFont && (
        <section>
          <h3>Text size</h3>
          <Sizes
            labels={['S', 'M', 'L', 'XL']}
            value={FONT_SIZES.indexOf(textEl?.fontSize ?? style.fontSize)}
            onPick={(i) => {
              const fontSize = FONT_SIZES[i];
              set({ fontSize });
              update((e) => e.type === 'text', (e) => (e.type === 'text' ? withText(e, e.text, fontSize) : e));
            }}
          />
        </section>
      )}
      {sel.length > 0 && (
        <section className="wb-actions">
          <button className="btn icon" aria-label="Duplicate" data-tip="Duplicate (Ctrl+D)" onClick={onDuplicate}>
            <Copy size={15} strokeWidth={1.5} />
          </button>
          <button className="btn icon" aria-label="Bring to front" data-tip="To front (Ctrl+])" onClick={() => onReorder(true)}>
            <ArrowUpToLine size={15} strokeWidth={1.5} />
          </button>
          <button className="btn icon" aria-label="Send to back" data-tip="To back (Ctrl+[)" onClick={() => onReorder(false)}>
            <ArrowDownToLine size={15} strokeWidth={1.5} />
          </button>
          <button className="btn icon danger" aria-label="Delete" data-tip="Delete" onClick={onDelete}>
            <Trash2 size={15} strokeWidth={1.5} />
          </button>
        </section>
      )}
    </aside>
  );
}

