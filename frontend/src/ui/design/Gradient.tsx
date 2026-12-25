// CSS gradient generator: linear, radial and conic gradients with stops you drag
// along a bar, a live preview and the CSS to copy.

import { useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { ArrowLeftRight, Trash2 } from 'lucide-react';
import { parseColor, toHex } from '../../dev/color';
import { DEFAULT_GRADIENT, PRESETS, addStop, fromPreset, gradientCss, gradientRule, moveStop, removeStop, reverseStops, sortStops } from '../../design/gradient';
import type { Gradient, GradientType } from '../../design/gradient';
import { Check, CopyButton, Pane, Seg } from '../dev/parts';
import { ColorField } from './parts';

export default function GradientTool() {
  const [g, setG] = useState<Gradient>(DEFAULT_GRADIENT);
  const [sel, setSel] = useState(g.stops[0].id);
  const bar = useRef<HTMLDivElement>(null);
  const set = <K extends keyof Gradient>(k: K, v: Gradient[K]) => setG((cur) => ({ ...cur, [k]: v }));

  const css = useMemo(() => gradientCss(g), [g]);
  const rule = useMemo(() => gradientRule(g), [g]);
  const barCss = useMemo(() => gradientCss({ ...g, type: 'linear', angle: 90, repeating: false }), [g]);
  const stop = g.stops.find((s) => s.id === sel) ?? g.stops[0];

  const posFrom = (clientX: number) => {
    const r = bar.current!.getBoundingClientRect();
    return r.width ? ((clientX - r.left) / r.width) * 100 : 0;
  };
  const onBarDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const { stops, id } = addStop(g.stops, posFrom(e.clientX));
    set('stops', stops);
    setSel(id);
  };
  const onHandleDown = (id: number) => (e: PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setSel(id);
  };
  const onHandleMove = (id: number) => (e: PointerEvent<HTMLButtonElement>) => {
    if (e.buttons & 1) setG((cur) => ({ ...cur, stops: moveStop(cur.stops, id, posFrom(e.clientX)) }));
  };
  const onHandleKey = (id: number, pos: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = e.shiftKey ? 10 : 1;
    const d = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -step : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? step : 0;
    if (d) {
      e.preventDefault();
      setG((cur) => ({ ...cur, stops: moveStop(cur.stops, id, pos + d) }));
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && g.stops.length > 2) {
      e.preventDefault();
      deleteStop(id);
    }
  };
  const deleteStop = (id: number) => {
    const next = removeStop(g.stops, id);
    set('stops', next);
    if (id === sel) setSel(sortStops(next)[0].id);
  };

  return (
    <div className="dev design dz-gradient">
      <div className="dz-preview checker">
        <span style={{ background: css }} data-testid="gradient-preview" />
      </div>

      <div className="dz-row dz-center">
        <Seg<GradientType>
          label="Gradient type"
          value={g.type}
          onChange={(v) => set('type', v)}
          options={[
            { id: 'linear', label: 'Linear' },
            { id: 'radial', label: 'Radial' },
            { id: 'conic', label: 'Conic' },
          ]}
        />
        <Check checked={g.repeating} onChange={(v) => set('repeating', v)}>
          Repeating
        </Check>
        <button className="btn" onClick={() => set('stops', reverseStops(g.stops))} title="Reverse the colors">
          <ArrowLeftRight size={15} strokeWidth={1.5} /> Reverse
        </button>
      </div>

      <div className="dz-stopbar-wrap">
        <span className="dev-label">Color stops: click the bar to add one, drag to move</span>
        <div ref={bar} className="dz-stopbar checker" onPointerDown={onBarDown}>
          <span className="dz-stopbar-fill" style={{ background: barCss }} />
          {g.stops.map((s) => (
            <button
              key={s.id}
              className="dz-handle"
              role="slider"
              aria-label={`Stop ${toHex(parseColor(s.color) ?? { r: 0, g: 0, b: 0, a: 1 })}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={s.pos}
              aria-current={s.id === sel}
              style={{ left: `${s.pos}%`, background: s.color }}
              onPointerDown={onHandleDown(s.id)}
              onPointerMove={onHandleMove(s.id)}
              onKeyDown={onHandleKey(s.id, s.pos)}
              onFocus={() => setSel(s.id)}
            />
          ))}
        </div>
      </div>

      <div className="dz-row dz-stop-edit">
        <ColorField label="Stop color" value={parseColor(stop.color) ?? { r: 0, g: 0, b: 0, a: 1 }} onChange={(c) => set('stops', g.stops.map((s) => (s.id === stop.id ? { ...s, color: toHex(c) } : s)))} />
        <label className="dev-num">
          Position
          <input type="number" min={0} max={100} value={stop.pos} aria-label="Stop position" onChange={(e) => set('stops', moveStop(g.stops, stop.id, Number(e.target.value) || 0))} />%
        </label>
        <button className="btn" disabled={g.stops.length <= 2} onClick={() => deleteStop(stop.id)} title="Remove this stop">
          <Trash2 size={15} strokeWidth={1.5} /> Remove
        </button>
      </div>

      <div className="dz-row">
        {g.type !== 'radial' && (
          <label className="dz-slider dz-angle">
            <span className="dev-label">{g.type === 'linear' ? 'Angle' : 'Start angle'} {g.angle}°</span>
            <input type="range" min={0} max={360} value={g.angle} onChange={(e) => set('angle', Number(e.target.value))} />
          </label>
        )}
        {g.type === 'radial' && (
          <Seg
            label="Shape"
            value={g.shape}
            onChange={(v) => set('shape', v)}
            options={[
              { id: 'circle', label: 'Circle' },
              { id: 'ellipse', label: 'Ellipse' },
            ]}
          />
        )}
        {g.type !== 'linear' && (
          <>
            <label className="dz-slider">
              <span className="dev-label">Centre across {g.x}%</span>
              <input type="range" min={0} max={100} value={g.x} onChange={(e) => set('x', Number(e.target.value))} />
            </label>
            <label className="dz-slider">
              <span className="dev-label">Centre down {g.y}%</span>
              <input type="range" min={0} max={100} value={g.y} onChange={(e) => set('y', Number(e.target.value))} />
            </label>
          </>
        )}
      </div>

      <div className="dz-presets" aria-label="Starting points">
        {PRESETS.map((p) => {
          const pg = fromPreset(p, { ...DEFAULT_GRADIENT });
          return (
            <button
              key={p.name}
              className="dz-preset"
              title={p.name}
              onClick={() => {
                const next = fromPreset(p, g);
                setG(next);
                setSel(next.stops[0].id);
              }}
            >
              <span style={{ background: gradientCss(pg) }} />
              {p.name}
            </button>
          );
        })}
      </div>

      <Pane label="CSS" value={rule} readOnly rows={4} actions={<CopyButton text={rule} className="btn" label="Copy CSS" />} />
    </div>
  );
}
