// Color palette generator: five colors from a base color by a color-wheel rule,
// with locks, a random button and the palette as HEX, RGB, HSL, CSS or Tailwind.

import { useEffect, useMemo, useState } from 'react';
import { Dices, Link as LinkIcon, Lock, LockOpen } from 'lucide-react';
import { parseColor, toHex } from '../../dev/color';
import type { Rgba } from '../../dev/color';
import { HARMONIES, PALETTE_SIZE, harmony, paletteFromHash, paletteHash, paletteText, randomBase, regenerate } from '../../design/palette';
import type { Harmony, PaletteFormat } from '../../design/palette';
import { CopyButton, Pane, Seg, copyText, toast } from '../dev/parts';
import { ColorField, inkOn } from './parts';

const START = parseColor('#2383e2')!;

export default function PaletteTool() {
  const [base, setBase] = useState<Rgba>(START);
  const [kind, setKind] = useState<Harmony>('analogous');
  const [colors, setColors] = useState<Rgba[]>(() => harmony(START, 'analogous'));
  const [locked, setLocked] = useState<boolean[]>(() => Array(PALETTE_SIZE).fill(false));
  const [format, setFormat] = useState<PaletteFormat>('hex');

  // A shared link (#2383e2-…) opens that palette.
  useEffect(() => {
    const shared = paletteFromHash(location.hash);
    if (shared) {
      setColors(shared);
      setBase(shared[2]);
    }
  }, []);

  const build = (b: Rgba, k: Harmony) => setColors((cur) => regenerate(b, k, cur, locked));
  const onBase = (c: Rgba) => {
    setBase(c);
    build(c, kind);
  };
  const onKind = (k: Harmony) => {
    setKind(k);
    build(base, k);
  };
  const random = () => {
    const b = randomBase();
    setBase(b);
    build(b, kind);
  };
  const toggle = (i: number) => setLocked((l) => l.map((v, j) => (j === i ? !v : v)));

  const out = useMemo(() => paletteText(colors, format), [colors, format]);
  const hint = HARMONIES.find((h) => h.id === kind)!.hint;

  return (
    <div className="dev design dz-palette">
      <div className="dz-row">
        <ColorField label="Base color" value={base} onChange={onBase} />
        <button className="btn primary" onClick={random} title="A new random base color; locked colors stay">
          <Dices size={15} strokeWidth={1.5} /> Random
        </button>
      </div>
      <div className="dz-scroll">
        <Seg label="Color rule" value={kind} onChange={onKind} options={HARMONIES.map((h) => ({ id: h.id, label: h.label }))} />
      </div>
      <p className="note dz-hint">{hint}</p>

      <ol className="dz-swatches" aria-label="Palette">
        {colors.map((c, i) => {
          const hex = toHex(c, false);
          const ink = inkOn(c);
          return (
            <li key={i} className="dz-swatch" style={{ background: hex, color: ink }}>
              <button
                className="dz-lock"
                aria-pressed={locked[i]}
                aria-label={locked[i] ? `Unlock ${hex}` : `Lock ${hex}`}
                title={locked[i] ? 'Locked: stays when the palette changes' : 'Lock this color'}
                onClick={() => toggle(i)}
              >
                {locked[i] ? <Lock size={15} strokeWidth={1.75} /> : <LockOpen size={15} strokeWidth={1.75} />}
              </button>
              <button
                className="dz-hex mono"
                title="Copy"
                onClick={async () => {
                  if (await copyText(hex)) toast(`Copied ${hex}`, 'ok');
                }}
              >
                {hex}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="dz-row">
        <Seg
          label="Copy as"
          value={format}
          onChange={setFormat}
          options={[
            { id: 'hex', label: 'HEX' },
            { id: 'rgb', label: 'RGB' },
            { id: 'hsl', label: 'HSL' },
            { id: 'css', label: 'CSS variables' },
            { id: 'tailwind', label: 'Tailwind' },
          ]}
        />
      </div>
      <Pane
        label="Palette"
        value={out}
        readOnly
        rows={Math.min(8, out.split('\n').length + 1)}
        actions={
          <>
            <button
              className="btn"
              onClick={async () => {
                const url = `${location.origin}${location.pathname}#${paletteHash(colors)}`;
                if (await copyText(url)) toast('Link copied. It opens this palette.', 'ok');
              }}
            >
              <LinkIcon size={15} strokeWidth={1.5} /> Copy link
            </button>
            <CopyButton text={out} className="btn" />
          </>
        }
      />
    </div>
  );
}
