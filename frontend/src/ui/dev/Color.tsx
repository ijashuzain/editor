import { useMemo, useState } from 'react';
import { Pipette } from 'lucide-react';
import { contrast, exactName, formats, grade, nearestName, parseColor, scale, toHex } from '../../dev/color';
import type { Rgba } from '../../dev/color';
import { CopyButton, toast } from './parts';

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };

interface EyeDropperLike {
  open(): Promise<{ sRGBHex: string }>;
}
const eyeDropper = () => (window as unknown as { EyeDropper?: new () => EyeDropperLike }).EyeDropper;

export function ColorTool() {
  const [text, setText] = useState('#2383e2');
  const [color, setColor] = useState<Rgba>(parseColor('#2383e2')!);
  const parsedNow = useMemo(() => parseColor(text), [text]);

  const set = (c: Rgba, label?: string) => {
    setColor(c);
    setText(label ?? toHex(c));
  };
  const onText = (v: string) => {
    setText(v);
    const c = parseColor(v);
    if (c) setColor(c);
  };
  const pickScreen = async () => {
    const ED = eyeDropper();
    if (!ED) return;
    try {
      const r = await new ED().open();
      set(parseColor(r.sRGBHex)!);
    } catch {
      // Closed with Escape: nothing to do.
    }
  };

  const opaque = { ...color, a: 1 };
  const list = formats(color);
  const name = exactName(color);
  const near = name ? null : nearestName(color);
  const onWhite = contrast(opaque, WHITE);
  const onBlack = contrast(opaque, BLACK);
  const shades = scale(color);

  return (
    <div className="dev">
      <div className="clr-top">
        <div className="clr-swatch checker" aria-hidden="true">
          <span style={{ background: list[1].value }} />
        </div>
        <div className="clr-input">
          <label htmlFor="clr-text" className="dev-label">
            Any color: HEX, rgb(), hsl(), oklch(), cmyk() or a name
          </label>
          <div className="clr-row">
            <input
              id="clr-text"
              className={`dev-field mono${text.trim() && !parsedNow ? ' invalid' : ''}`}
              value={text}
              onChange={(e) => onText(e.target.value)}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
            />
            <input type="color" aria-label="Pick a color" value={toHex(opaque, false)} onChange={(e) => set({ ...parseColor(e.target.value)!, a: color.a })} />
            {eyeDropper() && (
              <button className="btn outline" onClick={pickScreen} title="Pick a color from anywhere on your screen">
                <Pipette size={15} strokeWidth={1.5} /> From screen
              </button>
            )}
          </div>
          {text.trim() && !parsedNow ? (
            <p className="dev-status"><span className="bad">Not a color this tool knows. Try #2383e2, rgb(35 131 226) or teal.</span></p>
          ) : (
            <p className="note">{name ? `CSS name: ${name}` : `Closest CSS name: ${near}`}</p>
          )}
          <label className="clr-alpha">
            <span className="dev-label">Opacity</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(color.a * 100)}
              onChange={(e) => set({ ...color, a: Number(e.target.value) / 100 })}
            />
            <span className="mono muted">{Math.round(color.a * 100)}%</span>
          </label>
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

      <div className="dev-card">
        <h2 className="dev-h">Text contrast</h2>
        <div className="clr-contrast">
          {[
            { bg: WHITE, ratio: onWhite, label: 'On white' },
            { bg: BLACK, ratio: onBlack, label: 'On black' },
          ].map((s) => (
            <div key={s.label} className="clr-sample" style={{ background: toHex(s.bg, false), color: toHex(opaque, false) }}>
              <span className="clr-aa">Aa</span>
              <span className="clr-meta" style={{ color: s.bg === WHITE ? '#37352f' : '#e9e9e7' }}>
                {s.label} · <b>{s.ratio.toFixed(2)}:1</b> · {grade(s.ratio)}
              </span>
            </div>
          ))}
        </div>
        <p className="note">Normal text needs 4.5:1 for AA and 7:1 for AAA; large text needs 3:1.</p>
      </div>

      <div className="dev-card">
        <h2 className="dev-h">Shades</h2>
        <div className="clr-shades">
          {shades.map((s, i) => {
            const hex = toHex(s, false);
            return (
              <button
                key={i}
                className="clr-shade"
                style={{ background: hex, color: contrast(s, WHITE) > contrast(s, BLACK) ? '#fff' : '#000' }}
                title={`Use ${hex}`}
                onClick={() => {
                  set(s);
                  toast(`Now showing ${hex}`, 'info');
                }}
              >
                <span className="mono">{hex}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
