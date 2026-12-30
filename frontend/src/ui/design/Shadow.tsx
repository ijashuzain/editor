// Box shadow generator: one or more shadow layers with offsets, blur, spread,
// color and inset, a live preview on a box you can recolor, and the CSS to copy.

import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { parseColor } from '../../dev/color';
import type { Rgba } from '../../dev/color';
import { DEFAULT_LAYER, PRESETS, nextId, parseShadow, shadowCss, shadowRule } from '../../design/shadow';
import type { ShadowLayer } from '../../design/shadow';
import { Check, CopyButton, Pane } from '../dev/parts';
import { ColorField } from './parts';

const SLIDERS: { key: 'x' | 'y' | 'blur' | 'spread'; label: string; min: number; max: number }[] = [
  { key: 'x', label: 'Across', min: -100, max: 100 },
  { key: 'y', label: 'Down', min: -100, max: 100 },
  { key: 'blur', label: 'Blur', min: 0, max: 150 },
  { key: 'spread', label: 'Spread', min: -60, max: 60 },
];

export default function ShadowTool() {
  const [layers, setLayers] = useState<ShadowLayer[]>([{ id: 1, ...DEFAULT_LAYER }]);
  const [sel, setSel] = useState(1);
  const [box, setBox] = useState<Rgba>(parseColor('#ffffff')!);
  const [bg, setBg] = useState<Rgba>(parseColor('#f1f1ef')!);
  const [round, setRound] = useState(12);
  const [paste, setPaste] = useState('');

  const css = useMemo(() => shadowCss(layers), [layers]);
  const rule = useMemo(() => shadowRule(layers), [layers]);
  const layer = layers.find((l) => l.id === sel) ?? layers[0];
  const edit = (patch: Partial<ShadowLayer>) => setLayers((cur) => cur.map((l) => (l.id === layer.id ? { ...l, ...patch } : l)));
  const pasted = paste.trim() ? parseShadow(paste) : undefined;

  const load = (next: ShadowLayer[]) => {
    setLayers(next);
    setSel(next[0]?.id ?? 0);
  };
  const add = () => {
    const id = nextId(layers);
    setLayers([...layers, { ...DEFAULT_LAYER, id, y: 2, blur: 6, spread: 0, color: { ...DEFAULT_LAYER.color, a: 0.12 } }]);
    setSel(id);
  };
  const remove = () => {
    const next = layers.filter((l) => l.id !== layer.id);
    setLayers(next);
    setSel(next[0]?.id ?? 0);
  };

  return (
    <div className="dev design dz-shadow">
      <div className="dz-stage" style={{ background: `rgb(${bg.r} ${bg.g} ${bg.b})` }}>
        <div className="dz-box" data-testid="shadow-preview" style={{ boxShadow: css, background: `rgba(${box.r}, ${box.g}, ${box.b}, ${box.a})`, borderRadius: round }} />
      </div>

      <div className="dz-presets" aria-label="Starting points">
        {PRESETS.map((p) => (
          <button key={p.name} className="dz-preset dz-shadow-preset" onClick={() => load(p.layers.map((l) => ({ ...l, color: { ...l.color } })))}>
            <span style={{ boxShadow: shadowCss(p.layers) }} />
            {p.name}
          </button>
        ))}
      </div>

      <div className="dz-row dz-center dz-layers" role="tablist" aria-label="Shadow layers">
        {layers.map((l, i) => (
          <button key={l.id} role="tab" aria-selected={l.id === layer?.id} className="dz-layer" onClick={() => setSel(l.id)}>
            Layer {i + 1}
            {l.inset ? ' (inset)' : ''}
          </button>
        ))}
        <button className="btn" onClick={add} disabled={layers.length >= 8} title="Add a shadow layer">
          <Plus size={15} strokeWidth={1.5} /> Add layer
        </button>
        {layer && (
          <button className="btn" onClick={remove} title="Remove this layer">
            <Trash2 size={15} strokeWidth={1.5} /> Remove
          </button>
        )}
      </div>

      {layer ? (
        <div className="dz-card">
          <div className="dz-row">
            {SLIDERS.map((s) => (
              <label key={s.key} className="dz-slider">
                <span className="dev-label">
                  {s.label} {layer[s.key]}px
                </span>
                <input type="range" min={s.min} max={s.max} value={layer[s.key]} aria-label={s.label} onChange={(e) => edit({ [s.key]: Number(e.target.value) })} />
              </label>
            ))}
          </div>
          <div className="dz-row">
            <ColorField label="Shadow color" value={layer.color} onChange={(c) => edit({ color: c })} />
            <label className="dz-slider">
              <span className="dev-label">Opacity {Math.round(layer.color.a * 100)}%</span>
              <input type="range" min={0} max={100} value={Math.round(layer.color.a * 100)} aria-label="Opacity" onChange={(e) => edit({ color: { ...layer.color, a: Number(e.target.value) / 100 } })} />
            </label>
            <Check checked={layer.inset} onChange={(v) => edit({ inset: v })}>
              Inset (inside the box)
            </Check>
          </div>
        </div>
      ) : (
        <p className="muted dev-note">No shadow. Select Add layer or a starting point.</p>
      )}

      <div className="dz-row">
        <ColorField label="Box color" value={box} onChange={setBox} />
        <ColorField label="Background" value={bg} onChange={setBg} />
        <label className="dz-slider">
          <span className="dev-label">Box corners {round}px</span>
          <input type="range" min={0} max={100} value={round} aria-label="Box corners" onChange={(e) => setRound(Number(e.target.value))} />
        </label>
      </div>

      <div className="dz-field dz-paste">
        <label className="dev-label" htmlFor="shadow-paste">
          Edit a shadow you have: paste its CSS
        </label>
        <div className="clr-row">
          <input
            id="shadow-paste"
            className={`dev-field mono${pasted === null ? ' invalid' : ''}`}
            value={paste}
            spellCheck={false}
            autoComplete="off"
            placeholder="box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);"
            onChange={(e) => setPaste(e.target.value)}
          />
          <button
            className="btn outline"
            disabled={!pasted}
            onClick={() => {
              load(pasted!);
              setPaste('');
            }}
          >
            Load
          </button>
        </div>
        {pasted === null && (
          <p className="dev-status inline">
            <span className="bad">That isn’t a box-shadow this tool can read. Use px, rem or em lengths and one color per layer.</span>
          </p>
        )}
      </div>

      <Pane label="CSS" value={rule} readOnly rows={Math.min(10, layers.length + 3)} actions={<CopyButton text={rule} className="btn" label="Copy CSS" />} />
    </div>
  );
}
