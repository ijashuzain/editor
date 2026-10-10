import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Bold, BringToFront, ChevronDown, ChevronUp, Copy, Italic, SendToBack, TextAlignCenter, TextAlignEnd, TextAlignStart, Trash } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import type { Align, EditObj, FontFamily, ObjType } from '../model/types';
import { useEditor } from '../store';
import type { Style, TextStyle } from '../store';
import { familyInfo, loadCatalog, snapWeight } from '../pdf/fonts';
import { useNarrow } from '../mobile';
import type { Family } from '../pdf/fonts';

const INK = ['#111111', '#787774', '#9F6B53', '#D9730D', '#CB912F', '#448361', '#2383E2', '#9065B0', '#C14C8A', '#E03E3E'];
const MARK = ['#FFE066', '#B4F0A8', '#A8D8FF', '#FFC2D4', '#FFCF99', '#DCC6FF'];

const LABEL: Record<ObjType, string> = {
  text: 'Text',
  rect: 'Rectangle',
  ellipse: 'Ellipse',
  highlight: 'Highlight',
  whiteout: 'White-out',
  line: 'Line',
  arrow: 'Arrow',
  ink: 'Drawing',
  image: 'Image',
};

type Patch = Record<string, unknown>;

// Text fields that may be absent on an object but can be set from the inspector.
const OPTIONAL_TEXT = new Set(['family', 'weight']);

const WEIGHT_NAMES: Record<number, string> = {
  100: 'Thin', 200: 'Extra light', 300: 'Light', 400: 'Regular', 500: 'Medium',
  600: 'Semibold', 700: 'Bold', 800: 'Extra bold', 900: 'Black',
}; // prettier-ignore

export function Inspector() {
  const selected = useEditor(useShallow((s) => s.doc.objects.filter((o) => s.selection.includes(o.id))));
  const tool = useEditor((s) => s.tool);
  const style = useEditor((s) => s.style);
  const sheetOpen = useEditor((s) => s.sheetOpen);
  const narrow = useNarrow();
  const collapsed = narrow && !sheetOpen;
  const s = useEditor.getState();

  // Without a selection the inspector edits the defaults for the active tool.
  const kind: ObjType | 'mixed' = selected.length
    ? selected.every((o) => o.type === selected[0].type)
      ? selected[0].type
      : 'mixed'
    : (tool as ObjType);
  const first = selected[0] as (EditObj & Record<string, unknown>) | undefined;

  const val = <T,>(key: string, fallback: T): T => (first && key in first ? (first[key] as T) : fallback);

  const apply = (patch: Patch, defaults?: (st: Style) => Style) => {
    if (defaults) s.setStyle(defaults);
    if (!selected.length) return;
    s.patchObjects(
      selected.map((o) => o.id),
      (o) => {
        const next = { ...o } as Record<string, unknown>;
        for (const [k, v] of Object.entries(patch)) if (k in o || (o.type === 'text' && OPTIONAL_TEXT.has(k))) next[k] = v;
        return next as unknown as EditObj;
      },
    );
  };

  const title = kind === 'mixed' ? `${selected.length} objects` : `${LABEL[kind]}${selected.length > 1 ? ` · ${selected.length}` : ''}`;

  return (
    <aside
      className={`inspector${collapsed ? ' collapsed' : ''}`}
      aria-label="Inspector"
      // Keep focus (and the caret) in the text being edited when clicking controls.
      onMouseDown={(e) => {
        if (!(e.target as HTMLElement).closest('input, select')) e.preventDefault();
      }}
    >
      {narrow && <div className="sheet-grip" aria-hidden="true" />}
      <div
        className="insp-head"
        onClick={narrow ? () => useEditor.setState({ sheetOpen: !sheetOpen }) : undefined}
        role={narrow ? 'button' : undefined}
        aria-expanded={narrow ? !collapsed : undefined}
      >
        <h2>{selected.length ? title : `${title} defaults`}</h2>
        {narrow && (collapsed ? <ChevronUp size={18} strokeWidth={1.75} /> : <ChevronDown size={18} strokeWidth={1.75} />)}
      </div>

      {kind === 'text' && (
        <>
          <Group label="Font">
            <div className="row">
              <FontPicker
                font={val<FontFamily>('font', style.text.font)}
                family={val<string | undefined>('family', style.text.family)}
                onPick={(p) => apply(p, (st) => ({ ...st, text: { ...st.text, ...p } as TextStyle }))}
                weight={val<number | undefined>('weight', style.text.weight) ?? (val('bold', style.text.bold) ? 700 : 400)}
                italic={val('italic', style.text.italic)}
              />
              <input
                className="input num mono"
                type="number"
                min={4}
                max={200}
                step={0.5}
                aria-label="Font size"
                value={val<number>('size', style.text.size)}
                onChange={(e) => {
                  const v = Math.max(4, Math.min(200, Number(e.target.value) || 4));
                  apply({ size: v }, (st) => ({ ...st, text: { ...st.text, size: v } }));
                }}
              />
            </div>
            {val<string | undefined>('family', style.text.family) && (
              <WeightSelect
                family={val<string>('family', '')}
                italic={val('italic', style.text.italic)}
                weight={val<number | undefined>('weight', style.text.weight) ?? 400}
                onPick={(w) => apply({ weight: w, bold: w >= 600 }, (st) => ({ ...st, text: { ...st.text, weight: w, bold: w >= 600 } }))}
              />
            )}
            <div className="row">
              <div className="seg">
                <button
                  className="btn icon"
                  aria-label="Bold"
                  aria-pressed={val('bold', style.text.bold)}
                  onClick={() => {
                    const v = !val('bold', style.text.bold);
                    const fam = val<string | undefined>('family', style.text.family);
                    const p = fam ? { bold: v, weight: snapWeight(fam, v ? 700 : 400, val('italic', style.text.italic)) } : { bold: v };
                    apply(p, (st) => ({ ...st, text: { ...st.text, ...p } }));
                  }}
                >
                  <Bold size={14} strokeWidth={2} />
                </button>
                <button
                  className="btn icon"
                  aria-label="Italic"
                  aria-pressed={val('italic', style.text.italic)}
                  onClick={() => {
                    const v = !val('italic', style.text.italic);
                    apply({ italic: v }, (st) => ({ ...st, text: { ...st.text, italic: v } }));
                  }}
                >
                  <Italic size={14} strokeWidth={2} />
                </button>
              </div>
              <div className="seg">
                {(
                  [
                    ['left', TextAlignStart],
                    ['center', TextAlignCenter],
                    ['right', TextAlignEnd],
                  ] as const
                ).map(([a, Icon]) => (
                  <button
                    key={a}
                    className="btn icon"
                    aria-label={`Align ${a}`}
                    aria-pressed={val<Align>('align', style.text.align) === a}
                    onClick={() => apply({ align: a }, (st) => ({ ...st, text: { ...st.text, align: a } }))}
                  >
                    <Icon size={14} strokeWidth={1.75} />
                  </button>
                ))}
              </div>
            </div>
          </Group>
          <Group label="Colour">
            <Swatches
              colors={INK}
              value={val('color', style.text.color)}
              onPick={(c) => c && apply({ color: c }, (st) => ({ ...st, text: { ...st.text, color: c } }))}
            />
          </Group>
        </>
      )}

      {(kind === 'rect' || kind === 'ellipse') && (
        <>
          <Group label="Stroke">
            <Swatches colors={INK} none value={val<string | null>('stroke', style.stroke)} onPick={(c) => apply({ stroke: c }, (st) => ({ ...st, stroke: c ?? st.stroke }))} />
          </Group>
          <Group label="Fill">
            <Swatches colors={['#FFFFFF', ...INK.slice(0, 9)]} none value={val<string | null>('fill', style.fill)} onPick={(c) => apply({ fill: c }, (st) => ({ ...st, fill: c }))} />
          </Group>
          <Width value={val('strokeWidth', style.strokeWidth)} onChange={(v) => apply({ strokeWidth: v }, (st) => ({ ...st, strokeWidth: v }))} />
        </>
      )}

      {(kind === 'line' || kind === 'arrow') && (
        <>
          <Group label="Colour">
            <Swatches colors={INK} value={val('stroke', style.stroke)} onPick={(c) => c && apply({ stroke: c }, (st) => ({ ...st, stroke: c }))} />
          </Group>
          <Width value={val('strokeWidth', style.strokeWidth)} onChange={(v) => apply({ strokeWidth: v }, (st) => ({ ...st, strokeWidth: v }))} />
          {selected.length > 0 && (
            <Group label="Style">
              <div className="seg">
                <button className="btn" aria-pressed={!val('dashed', false)} onClick={() => apply({ dashed: false })}>
                  Solid
                </button>
                <button className="btn" aria-pressed={val('dashed', false)} onClick={() => apply({ dashed: true })}>
                  Dashed
                </button>
              </div>
            </Group>
          )}
        </>
      )}

      {kind === 'ink' && (
        <>
          <Group label="Colour">
            <Swatches colors={INK} value={val('stroke', style.ink)} onPick={(c) => c && apply({ stroke: c }, (st) => ({ ...st, ink: c }))} />
          </Group>
          <Width value={val('strokeWidth', style.inkWidth)} onChange={(v) => apply({ strokeWidth: v }, (st) => ({ ...st, inkWidth: v }))} />
        </>
      )}

      {kind === 'highlight' && (
        <Group label="Colour">
          <Swatches colors={MARK} value={val('fill', style.highlight)} onPick={(c) => c && apply({ fill: c }, (st) => ({ ...st, highlight: c }))} />
        </Group>
      )}

      {kind === 'whiteout' && (
        <Group label="Fill">
          <Swatches colors={['#FFFFFF', '#F7F7F5', '#111111']} value={val('fill', '#FFFFFF')} onPick={(c) => c && apply({ fill: c })} />
          <p className="note">Covers what is underneath. The original content stays in the file; true removal comes with server editing.</p>
        </Group>
      )}

      {kind === 'image' && first?.signature === true && <p className="note">Drag to place your signature. Drag a corner to resize.</p>}

      {selected.length > 0 && (
        <Group label={`Opacity · ${Math.round(val('opacity', 1) * 100)}%`}>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={val('opacity', 1)}
            aria-label="Opacity"
            onPointerDown={() => s.checkpoint()}
            onKeyDown={() => s.checkpoint()}
            onChange={(e) => s.patchObjects(selected.map((o) => o.id), (o) => ({ ...o, opacity: Number(e.target.value) }), false)}
            onPointerUp={() => s.endGesture()}
            onKeyUp={() => s.endGesture()}
          />
        </Group>
      )}

      {selected.length > 0 && (
        <div className="insp-actions">
          <button className="btn" onClick={() => s.duplicateSelection()}>
            <Copy size={14} strokeWidth={1.5} /> Duplicate
          </button>
          <button className="btn danger" onClick={() => s.deleteSelection()}>
            <Trash size={14} strokeWidth={1.5} /> Delete
          </button>
          <button className="btn" onClick={() => s.bringTo('front')}>
            <BringToFront size={14} strokeWidth={1.5} /> To front
          </button>
          <button className="btn" onClick={() => s.bringTo('back')}>
            <SendToBack size={14} strokeWidth={1.5} /> To back
          </button>
        </div>
      )}
    </aside>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="group">
      <span className="lab">{label}</span>
      {children}
    </div>
  );
}

function Width({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <Group label={`Width · ${value}pt`}>
      <input type="range" min={0.5} max={16} step={0.5} value={value} aria-label="Stroke width" onChange={(e) => onChange(Number(e.target.value))} />
    </Group>
  );
}

function Swatches({ colors, value, onPick, none }: { colors: string[]; value: string | null; onPick: (c: string | null) => void; none?: boolean }) {
  const v = value?.toLowerCase() ?? null;
  const custom = v !== null && !colors.some((c) => c.toLowerCase() === v);
  return (
    <div className="swatches">
      {none && <button className="swatch none" aria-label="None" aria-pressed={v === null} onClick={() => onPick(null)} />}
      {colors.map((c) => (
        <button key={c} className="swatch" style={{ background: c }} aria-label={c} aria-pressed={v === c.toLowerCase()} onClick={() => onPick(c)} />
      ))}
      <label className="swatch custom" title="Custom colour" aria-pressed={custom} style={custom ? { background: value! } : undefined}>
        <input type="color" value={value ?? '#000000'} onChange={(e) => onPick(e.target.value)} aria-label="Custom colour" />
      </label>
    </div>
  );
}

const STANDARD: { font: FontFamily; label: string }[] = [
  { font: 'helvetica', label: 'Sans (Helvetica)' },
  { font: 'times', label: 'Serif (Times)' },
  { font: 'courier', label: 'Mono (Courier)' },
];

const genericFor = (category: string): FontFamily => (category === 'Serif' ? 'times' : category === 'Monospace' ? 'courier' : 'helvetica');

/** Searchable font menu: the three standard PDF fonts, then Google Fonts. */
function FontPicker({
  font,
  family,
  weight,
  italic,
  onPick,
}: {
  font: FontFamily;
  family?: string;
  weight: number;
  italic: boolean;
  onPick: (p: Record<string, unknown>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [families, setFamilies] = useState<Family[]>([]);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) loadCatalog().then(setFamilies);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [open]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? families.filter((f) => f.name.toLowerCase().includes(q)) : families;
    return list.slice(0, q ? 80 : 40);
  }, [families, query]);

  const label = family ?? STANDARD.find((x) => x.font === font)?.label ?? 'Font';
  const pickGoogle = (f: Family) => {
    const w = snapWeight(f.name, weight, italic);
    onPick({ family: f.name, weight: w, bold: w >= 600, font: genericFor(f.category) });
    setOpen(false);
    setQuery('');
  };

  return (
    <div className="font-picker" ref={box}>
      <button className="select font-btn" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span>{label}</span>
        <ChevronDown size={14} strokeWidth={1.5} />
      </button>
      {open && (
        <div className="menu font-menu" role="listbox">
          <input
            className="input"
            autoFocus
            placeholder="Search Google Fonts"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false);
              if (e.key === 'Enter' && shown[0]) pickGoogle(shown[0]);
              e.stopPropagation();
            }}
          />
          {!query && <div className="menu-head">Standard</div>}
          {!query &&
            STANDARD.map((x) => (
              <button
                key={x.font}
                className="btn"
                role="option"
                aria-selected={!family && font === x.font}
                onClick={() => {
                  onPick({ font: x.font, family: undefined, weight: undefined });
                  setOpen(false);
                }}
              >
                {x.label}
              </button>
            ))}
          <div className="menu-head">{query ? `${shown.length} matches` : 'Google Fonts'}</div>
          {shown.map((f) => (
            <button key={f.name} className="btn" role="option" aria-selected={family === f.name} onClick={() => pickGoogle(f)}>
              {f.name}
              <span className="muted menu-meta">{f.category}</span>
            </button>
          ))}
          {!shown.length && <p className="note" style={{ padding: '6px 10px' }}>No fonts found.</p>}
        </div>
      )}
    </div>
  );
}

function WeightSelect({ family, weight, italic, onPick }: { family: string; weight: number; italic: boolean; onPick: (w: number) => void }) {
  const [, ready] = useState(false);
  useEffect(() => {
    loadCatalog().then(() => ready(true));
  }, []);
  const info = familyInfo(family);
  const options = (italic && info?.italics.length ? info.italics : info?.weights) ?? [400, 700];
  return (
    <select className="select" aria-label="Weight" value={weight} onChange={(e) => onPick(Number(e.target.value))}>
      {(options.includes(weight) ? options : [...options, weight].sort()).map((w) => (
        <option key={w} value={w}>
          {WEIGHT_NAMES[w] ?? w} · {w}
        </option>
      ))}
    </select>
  );
}
