// CSS border radius: one value for every corner, a value per corner, or a
// separate width and height per corner for egg and blob shapes. The shortest
// correct CSS is written out, the way people write it by hand.

export type Corner = 'tl' | 'tr' | 'br' | 'bl';
export const CORNERS: { id: Corner; label: string }[] = [
  { id: 'tl', label: 'Top left' },
  { id: 'tr', label: 'Top right' },
  { id: 'br', label: 'Bottom right' },
  { id: 'bl', label: 'Bottom left' },
];

export type RadiusUnit = 'px' | '%';

export interface Radius {
  unit: RadiusUnit;
  /** Across (horizontal) radius of each corner. */
  h: Record<Corner, number>;
  /** Down (vertical) radius of each corner; used only when `elliptical`. */
  v: Record<Corner, number>;
  elliptical: boolean;
}

const all = (n: number): Record<Corner, number> => ({ tl: n, tr: n, br: n, bl: n });
const four = (tl: number, tr: number, br: number, bl: number): Record<Corner, number> => ({ tl, tr, br, bl });

export const DEFAULT_RADIUS: Radius = { unit: 'px', h: all(16), v: all(16), elliptical: false };

export const PRESETS: { name: string; radius: Radius }[] = [
  { name: 'Rounded', radius: DEFAULT_RADIUS },
  { name: 'Pill', radius: { unit: 'px', h: all(9999), v: all(9999), elliptical: false } },
  { name: 'Circle', radius: { unit: '%', h: all(50), v: all(50), elliptical: false } },
  { name: 'Leaf', radius: { unit: 'px', h: four(0, 48, 0, 48), v: four(0, 48, 0, 48), elliptical: false } },
  { name: 'Speech', radius: { unit: 'px', h: four(24, 24, 24, 4), v: four(24, 24, 24, 4), elliptical: false } },
  { name: 'Tab', radius: { unit: 'px', h: four(16, 16, 0, 0), v: four(16, 16, 0, 0), elliptical: false } },
  { name: 'Egg', radius: { unit: '%', h: all(50), v: four(60, 60, 40, 40), elliptical: true } },
  { name: 'Blob', radius: { unit: '%', h: four(30, 70, 70, 30), v: four(30, 30, 70, 70), elliptical: true } },
];

const r2 = (v: number) => Math.round(v * 100) / 100;
const len = (n: number, unit: RadiusUnit) => (n <= 0 ? '0' : `${r2(n)}${unit}`);

/** The shortest of the 1 to 4 value forms that means the same corners. */
export function shorthand(c: Record<Corner, number>, unit: RadiusUnit): string {
  const [tl, tr, br, bl] = [c.tl, c.tr, c.br, c.bl].map((n) => len(n, unit));
  if (tl === tr && tr === br && br === bl) return tl;
  if (tl === br && tr === bl) return `${tl} ${tr}`;
  if (tr === bl) return `${tl} ${tr} ${br}`;
  return `${tl} ${tr} ${br} ${bl}`;
}

export function radiusCss(r: Radius): string {
  const h = shorthand(r.h, r.unit);
  if (!r.elliptical) return h;
  const v = shorthand(r.v, r.unit);
  return v === h && CORNERS.every(({ id }) => r.h[id] === r.v[id]) ? h : `${h} / ${v}`;
}

export function radiusRule(r: Radius, selector = '.box'): string {
  return `${selector} {\n  border-radius: ${radiusCss(r)};\n}`;
}

/** Sets one corner, or every corner when `linked`. In plain mode the down radius follows. */
export function setCorner(r: Radius, corner: Corner, value: number, axis: 'h' | 'v' = 'h', linked = false): Radius {
  const v = Math.max(0, value);
  const update = (cur: Record<Corner, number>) => (linked ? all(v) : { ...cur, [corner]: v });
  if (axis === 'v') return { ...r, v: update(r.v) };
  return { ...r, h: update(r.h), v: r.elliptical ? r.v : update(r.v) };
}

/** Switches between px and %, keeping the shape on a box of the given size. */
export function convertUnit(r: Radius, unit: RadiusUnit, width: number, height: number): Radius {
  if (r.unit === unit) return r;
  const conv = (c: Record<Corner, number>, side: number) =>
    Object.fromEntries(
      Object.entries(c).map(([k, n]) => [k, unit === '%' ? Math.min(50, Math.round((n / side) * 100)) : Math.round((n * side) / 100)]),
    ) as Record<Corner, number>;
  const h = conv(r.h, width);
  // Round corners stay round: in % the down radius would differ on a box that isn't square.
  return { ...r, unit, h, v: r.elliptical ? conv(r.v, height) : { ...h } };
}

/** Turns separate widths and heights on or off; off makes each corner round again. */
export function setElliptical(r: Radius, on: boolean): Radius {
  return { ...r, elliptical: on, v: on ? r.v : { ...r.h } };
}

/** The largest value the sliders offer in each unit. */
export const maxFor = (unit: RadiusUnit) => (unit === '%' ? 100 : 200);
