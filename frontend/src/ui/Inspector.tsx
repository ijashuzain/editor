import type { ReactNode } from 'react';
import { Bold, BringToFront, Copy, Italic, SendToBack, TextAlignCenter, TextAlignEnd, TextAlignStart, Trash } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import type { Align, EditObj, FontFamily, ObjType } from '../model/types';
import { useEditor } from '../store';
import type { Style } from '../store';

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

export function Inspector() {
  const selected = useEditor(useShallow((s) => s.doc.objects.filter((o) => s.selection.includes(o.id))));
  const tool = useEditor((s) => s.tool);
  const style = useEditor((s) => s.style);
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
        for (const [k, v] of Object.entries(patch)) if (k in o) next[k] = v;
        return next as unknown as EditObj;
      },
    );
  };

  const title = kind === 'mixed' ? `${selected.length} objects` : `${LABEL[kind]}${selected.length > 1 ? ` · ${selected.length}` : ''}`;

  return (
    <aside
      className="inspector"
      aria-label="Inspector"
      // Keep focus (and the caret) in the text being edited when clicking controls.
      onMouseDown={(e) => {
        if (!(e.target as HTMLElement).closest('input, select')) e.preventDefault();
      }}
    >
      <div className="insp-head">
        <h2>{selected.length ? title : `${title} defaults`}</h2>
      </div>

      {kind === 'text' && (
        <>
          <Group label="Font">
            <div className="row">
              <select
                className="select"
                aria-label="Font"
                value={val<FontFamily>('font', style.text.font)}
                onChange={(e) => apply({ font: e.target.value }, (st) => ({ ...st, text: { ...st.text, font: e.target.value as FontFamily } }))}
              >
                <option value="helvetica">Sans (Helvetica)</option>
                <option value="times">Serif (Times)</option>
                <option value="courier">Mono (Courier)</option>
              </select>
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
            <div className="row">
              <div className="seg">
                <button
                  className="btn icon"
                  aria-label="Bold"
                  aria-pressed={val('bold', style.text.bold)}
                  onClick={() => {
                    const v = !val('bold', style.text.bold);
                    apply({ bold: v }, (st) => ({ ...st, text: { ...st.text, bold: v } }));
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
