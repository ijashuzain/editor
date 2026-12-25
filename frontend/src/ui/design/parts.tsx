// Bits the design tools share: a color field that takes any CSS color and a
// picker, and the text color that reads on a given swatch.

import { useEffect, useId, useState } from 'react';
import { contrast, parseColor, toHex } from '../../dev/color';
import type { Rgba } from '../../dev/color';

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };

/** Black or white, whichever reads better on the color. */
export const inkOn = (c: Rgba) => (contrast({ ...c, a: 1 }, WHITE) >= contrast({ ...c, a: 1 }, BLACK) ? '#ffffff' : '#000000');

/** A text box for any CSS color, with the browser's color picker beside it. */
export function ColorField({ label, value, onChange, className = '' }: { label: string; value: Rgba; onChange: (c: Rgba) => void; className?: string }) {
  const id = useId();
  const [text, setText] = useState(toHex(value));
  // Follow changes made elsewhere (swap, a suggested fix) unless the text already means this color.
  useEffect(() => {
    const now = parseColor(text);
    if (!now || toHex(now) !== toHex(value)) setText(toHex(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  const bad = !!text.trim() && !parseColor(text);
  return (
    <div className={`dz-field ${className}`}>
      <label htmlFor={id} className="dev-label">
        {label}
      </label>
      <div className="clr-row">
        <input
          id={id}
          className={`dev-field mono${bad ? ' invalid' : ''}`}
          value={text}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          onChange={(e) => {
            setText(e.target.value);
            const c = parseColor(e.target.value);
            if (c) onChange(c);
          }}
        />
        <input type="color" aria-label={`Pick ${label.toLowerCase()}`} value={toHex(value, false)} onChange={(e) => onChange({ ...parseColor(e.target.value)!, a: value.a })} />
      </div>
    </div>
  );
}
