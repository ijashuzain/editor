// Contrast checker: text color over a background, scored against WCAG AA and AAA,
// with the nearest passing color when a pair falls short.

import { useState } from 'react';
import { ArrowUpDown } from 'lucide-react';
import { parseColor, toHex } from '../../dev/color';
import type { Rgba } from '../../dev/color';
import { LEVELS, flatten, nearestPassing, passes, ratio, showRatio } from '../../design/contrast';
import { ColorField } from './parts';

export default function ContrastTool() {
  const [fg, setFg] = useState<Rgba>(parseColor('#777777')!);
  const [bg, setBg] = useState<Rgba>(parseColor('#ffffff')!);
  const back = { ...bg, a: 1 };
  const r = ratio(fg, back);
  const shown = flatten(fg, back);

  const target = passes(r, 4.5) ? (passes(r, 7) ? null : 7) : 4.5;
  const textFix = target ? nearestPassing(shown, back, target) : null;
  const bgFix = target ? nearestPassing(back, shown, target) : null;

  return (
    <div className="dev design dz-contrast">
      <div className="dz-pair">
        <ColorField label="Text color" value={fg} onChange={setFg} />
        <button
          className="btn icon dz-swap"
          aria-label="Swap text and background"
          title="Swap text and background"
          onClick={() => {
            setFg(back);
            setBg(shown);
          }}
        >
          <ArrowUpDown size={16} strokeWidth={1.5} />
        </button>
        <ColorField label="Background" value={bg} onChange={(c) => setBg({ ...c, a: 1 })} />
      </div>

      <div className="dz-sample" style={{ background: toHex(back, false), color: toHex(shown, false) }}>
        <p className="dz-sample-big">Large heading text</p>
        <p className="dz-sample-body">Normal body text should be easy to read for everyone, in bright sun and on a dim screen.</p>
        <p className="dz-sample-small">Small print and captions</p>
      </div>

      <div className="dz-ratio">
        <output className={passes(r, 4.5) ? 'ok' : passes(r, 3) ? 'warn' : 'bad'} aria-label="Contrast ratio">
          {showRatio(r)}:1
        </output>
        <span className="muted">{passes(r, 7) ? 'Passes every level' : passes(r, 4.5) ? 'Good for all text' : passes(r, 3) ? 'Large text only' : 'Too low for text'}</span>
      </div>

      <ul className="dz-levels">
        {LEVELS.map((l) => {
          const ok = passes(r, l.min);
          return (
            <li key={l.id} className={ok ? 'ok' : 'bad'}>
              <b>{ok ? 'Pass' : 'Fail'}</b>
              <span>
                {l.label} · {l.what}
              </span>
              <span className="muted mono">{l.min}:1</span>
            </li>
          );
        })}
      </ul>

      {target && (textFix || bgFix) && (
        <div className="dev-card dz-fix">
          <h2 className="dev-h">{target === 7 ? 'To reach AAA (7:1)' : 'To reach AA (4.5:1)'}</h2>
          {textFix && (
            <div className="dz-fix-row">
              <span className="dz-chip" style={{ background: toHex(back, false), color: toHex(textFix, false) }}>
                Aa
              </span>
              <span>
                Text <code className="mono">{toHex(textFix, false)}</code> · {showRatio(ratio(textFix, back))}:1
              </span>
              <button className="btn" onClick={() => setFg(textFix)}>
                Use this text color
              </button>
            </div>
          )}
          {bgFix && (
            <div className="dz-fix-row">
              <span className="dz-chip" style={{ background: toHex(bgFix, false), color: toHex(shown, false) }}>
                Aa
              </span>
              <span>
                Background <code className="mono">{toHex(bgFix, false)}</code> · {showRatio(ratio(shown, bgFix))}:1
              </span>
              <button className="btn" onClick={() => setBg(bgFix)}>
                Use this background
              </button>
            </div>
          )}
          <p className="note">The closest color with the same hue, only lighter or darker.</p>
        </div>
      )}
    </div>
  );
}
