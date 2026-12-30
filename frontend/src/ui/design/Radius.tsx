// Border radius generator: one value for every corner, a value per corner, or a
// separate width and height per corner, in px or %, with a live preview.

import { useMemo, useState } from 'react';
import { CORNERS, DEFAULT_RADIUS, PRESETS, convertUnit, maxFor, radiusCss, radiusRule, setCorner, setElliptical } from '../../design/radius';
import type { Corner, Radius, RadiusUnit } from '../../design/radius';
import { Check, CopyButton, Pane, Seg } from '../dev/parts';

/** The preview box; % values are worked out against this size. */
export const BOX = { w: 320, h: 200 };

/** Corners in the order they sit on screen, two to a row: top left, top right, bottom left, bottom right. */
const ON_SCREEN = ['tl', 'tr', 'bl', 'br'].map((id) => CORNERS.find((c) => c.id === id)!);

export default function RadiusTool() {
  const [r, setR] = useState<Radius>(DEFAULT_RADIUS);
  const [linked, setLinked] = useState(true);
  const css = useMemo(() => radiusCss(r), [r]);
  const rule = useMemo(() => radiusRule(r), [r]);
  const max = maxFor(r.unit);

  const slider = (corner: Corner, axis: 'h' | 'v', label: string) => {
    const value = (axis === 'h' ? r.h : r.v)[corner];
    return (
      <label key={`${corner}-${axis}`} className="dz-slider">
        <span className="dev-label">
          {label} {value}
          {r.unit}
        </span>
        <span className="dz-slider-pair">
          <input type="range" min={0} max={max} value={Math.min(value, max)} aria-label={label} onChange={(e) => setR(setCorner(r, corner, Number(e.target.value), axis, linked))} />
          <input
            type="number"
            className="dev-field mono dz-num"
            min={0}
            value={value}
            aria-label={`${label} value`}
            onChange={(e) => setR(setCorner(r, corner, Number(e.target.value) || 0, axis, linked))}
          />
        </span>
      </label>
    );
  };

  return (
    <div className="dev design dz-radius">
      <div className="dz-stage">
        <div className="dz-box dz-radius-box" data-testid="radius-preview" style={{ borderRadius: css, aspectRatio: `${BOX.w} / ${BOX.h}`, width: BOX.w }} />
      </div>

      <div className="dz-presets" aria-label="Starting points">
        {PRESETS.map((p) => (
          <button
            key={p.name}
            className="dz-preset dz-radius-preset"
            onClick={() => {
              setR(p.radius);
              setLinked(!p.radius.elliptical && CORNERS.every(({ id }) => p.radius.h[id] === p.radius.h.tl));
            }}
          >
            <span style={{ borderRadius: radiusCss(p.radius) }} />
            {p.name}
          </button>
        ))}
      </div>

      <div className="dz-row dz-center">
        <Seg<RadiusUnit> label="Unit" value={r.unit} onChange={(u) => setR(convertUnit(r, u, BOX.w, BOX.h))} options={[{ id: 'px', label: 'px' }, { id: '%', label: '%' }]} />
        <Check
          checked={linked}
          onChange={(v) => {
            setLinked(v);
            if (v) setR(setCorner(r, 'tl', r.h.tl, 'h', true));
          }}
        >
          Same for all corners
        </Check>
        <Check
          checked={r.elliptical}
          onChange={(v) => {
            setR(setElliptical(r, v));
            if (v) setLinked(false);
          }}
        >
          Different width and height
        </Check>
      </div>

      <div className="dz-card">
        {linked && !r.elliptical ? (
          <div className="dz-row">{slider('tl', 'h', 'All corners')}</div>
        ) : (
          <div className="dz-corners">
            {ON_SCREEN.map((c) => (
              <div key={c.id} className="dz-corner">
                {r.elliptical ? (
                  <>
                    {slider(c.id, 'h', `${c.label} across`)}
                    {slider(c.id, 'v', `${c.label} down`)}
                  </>
                ) : (
                  slider(c.id, 'h', c.label)
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <Pane label="CSS" value={rule} readOnly rows={3} actions={<CopyButton text={rule} className="btn" label="Copy CSS" />} />
    </div>
  );
}
