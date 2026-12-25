// HTML color picker: a saturation and brightness square with a hue slider, the
// screen eyedropper where the browser has one, every color code, and tints and shades.

import { useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { Pipette } from 'lucide-react';
import { formats, fromHsv, parseColor, toHex, toHsv } from '../../dev/color';
import type { Rgba } from '../../dev/color';
import { shades, tints } from '../../design/palette';
import { CopyButton, copyText, toast } from '../dev/parts';
import { ColorField, inkOn } from './parts';

interface EyeDropperLike {
  open(): Promise<{ sRGBHex: string }>;
}
const eyeDropper = () => (typeof window === 'undefined' ? undefined : (window as unknown as { EyeDropper?: new () => EyeDropperLike }).EyeDropper);

interface Hsv {
  h: number;
  s: number;
  v: number;
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));

function Strip({ title, items }: { title: string; items: Rgba[] }) {
  return (
    <div className="dev-card">
      <h2 className="dev-h">{title}</h2>
      <div className="clr-shades">
        {items.map((s, i) => {
          const hex = toHex(s, false);
          return (
            <button
              key={i}
              className="clr-shade"
              style={{ background: hex, color: inkOn(s) }}
              title={`Copy ${hex}`}
              onClick={async () => {
                if (await copyText(hex)) toast(`Copied ${hex}`, 'ok');
              }}
            >
              <span className="mono">{hex}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function PickerTool() {
  const [hsv, setHsv] = useState<Hsv>(() => toHsv(parseColor('#2383e2')!));
  const [alpha, setAlpha] = useState(1);
  const square = useRef<HTMLDivElement>(null);
  const color: Rgba = fromHsv(hsv.h, hsv.s, hsv.v, alpha);
  const opaque = { ...color, a: 1 };

  const setRgba = (c: Rgba) => {
    const n = toHsv(c);
    // Grey has no hue of its own: keep the slider where it was.
    setHsv((cur) => ({ h: n.s === 0 ? cur.h : n.h, s: n.s, v: n.v }));
    setAlpha(c.a);
  };

  const fromPoint = (e: PointerEvent<HTMLDivElement>) => {
    const r = square.current!.getBoundingClientRect();
    setHsv((cur) => ({ ...cur, s: clamp((e.clientX - r.left) / r.width), v: clamp(1 - (e.clientY - r.top) / r.height) }));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 0.1 : 0.01;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    setHsv((cur) => ({ ...cur, s: clamp(cur.s + m[0]), v: clamp(cur.v + m[1]) }));
  };

  const pickScreen = async () => {
    const ED = eyeDropper();
    if (!ED) return;
    try {
      const r = await new ED().open();
      setRgba(parseColor(r.sRGBHex)!);
    } catch {
      // Closed with Escape.
    }
  };

  const wanted = new Set(['hex', 'rgb', 'hsl', 'oklch', 'hsv', 'cmyk']);
  const list = formats(color).filter((f) => wanted.has(f.id));
  const hue = toHex(fromHsv(hsv.h, 1, 1), false);

  return (
    <div className="dev design dz-picker">
      <div className="dz-pick">
        <div
          ref={square}
          className="dz-sv"
          role="slider"
          tabIndex={0}
          aria-label="Saturation and brightness"
          aria-valuetext={`Saturation ${Math.round(hsv.s * 100)}%, brightness ${Math.round(hsv.v * 100)}%`}
          style={{ background: hue }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            fromPoint(e);
          }}
          onPointerMove={(e) => {
            if (e.buttons & 1) fromPoint(e);
          }}
          onKeyDown={onKey}
        >
          <span className="dz-sv-dot" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: toHex(opaque, false) }} />
        </div>
        <div className="dz-pick-side">
          <div className="clr-swatch checker dz-big" aria-hidden="true">
            <span style={{ background: list.find((f) => f.id === 'rgb')!.value }} />
          </div>
          <label className="dz-slider">
            <span className="dev-label">Hue</span>
            <input className="dz-hue" type="range" min={0} max={359} value={Math.round(hsv.h)} onChange={(e) => setHsv((cur) => ({ ...cur, h: Number(e.target.value) }))} />
          </label>
          <label className="dz-slider">
            <span className="dev-label">Opacity {Math.round(alpha * 100)}%</span>
            <input type="range" min={0} max={100} value={Math.round(alpha * 100)} onChange={(e) => setAlpha(Number(e.target.value) / 100)} />
          </label>
          <ColorField label="Color code" value={color} onChange={setRgba} />
          {eyeDropper() && (
            <button className="btn outline" onClick={pickScreen} title="Pick a color from anywhere on your screen">
              <Pipette size={15} strokeWidth={1.5} /> Pick from screen
            </button>
          )}
        </div>
      </div>

      <ul className="clr-formats">
        {list.map((f) => (
          <li key={f.id}>
            <span className="dev-label">{f.label}</span>
            <code className="mono">{f.value}</code>
            <CopyButton text={f.value} className="btn" label="Copy" />
          </li>
        ))}
      </ul>

      <Strip title="Tints (mixed with white)" items={tints(opaque)} />
      <Strip title="Shades (mixed with black)" items={shades(opaque)} />
    </div>
  );
}
