import { describe, expect, it } from 'vitest';
import { contrast, parseColor, toHex, toHsl } from '../dev/color';
import type { Rgba } from '../dev/color';
import { HARMONIES, PALETTE_SIZE, harmony, mix, paletteFromHash, paletteHash, paletteText, randomBase, regenerate, shades, tints } from './palette';
import { DEFAULT_GRADIENT, addStop, colorAt, gradientCss, gradientRule, moveStop, removeStop, reverseStops } from './gradient';
import { LEVELS, flatten, nearestPassing, passes, ratio, showRatio } from './contrast';
import { PAIRS, fontsUrl, linkHtml, pairCss, pairsFor } from './fonts';

const c = (s: string) => parseColor(s)!;
const hue = (x: Rgba) => toHsl(x).h;
const hueGap = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
};

describe('palettes', () => {
  const base = c('#2383e2');

  it('give five colors with the base among them, for every rule', () => {
    for (const h of HARMONIES) {
      const p = harmony(base, h.id);
      expect(p, h.id).toHaveLength(PALETTE_SIZE);
      expect(p.map((x) => toHex(x)), h.id).toContain('#2383e2');
      expect(new Set(p.map((x) => toHex(x))).size, h.id).toBe(PALETTE_SIZE);
    }
  });

  it('follow the color wheel', () => {
    const b = hue(base);
    const comp = harmony(base, 'complementary');
    expect(hueGap(hue(comp[3]), b)).toBeGreaterThan(178);
    const tri = harmony(base, 'triadic');
    expect(hueGap(hue(tri[2]), b)).toBeCloseTo(120, -1);
    expect(hueGap(hue(tri[3]), b)).toBeCloseTo(120, -1);
    const ana = harmony(base, 'analogous');
    expect(hueGap(hue(ana[0]), b)).toBeCloseTo(60, -1);
    const sh = harmony(base, 'shades').map((x) => toHsl(x).l);
    expect([...sh].sort((x, y) => y - x)).toEqual(sh);
  });

  it('keep locked colors when the palette changes', () => {
    const now = harmony(base, 'analogous');
    const next = regenerate(c('#e03e3e'), 'triadic', now, [true, false, false, false, true]);
    expect(next[0]).toEqual(now[0]);
    expect(next[4]).toEqual(now[4]);
    expect(toHex(next[1])).not.toBe(toHex(now[1]));
  });

  it('make random bases that are neither grey nor too dark or pale', () => {
    let i = 0;
    const seq = [0.1, 0.5, 0.9, 0.3, 0.7, 0.2];
    for (let n = 0; n < 20; n++) {
      const { s, l } = toHsl(randomBase(() => seq[i++ % seq.length]));
      expect(s).toBeGreaterThan(0.4);
      expect(l).toBeGreaterThan(0.3);
      expect(l).toBeLessThan(0.7);
    }
  });

  it('copy as HEX, RGB, HSL, CSS variables and Tailwind', () => {
    const p = [c('#ff0000'), c('#00ff00'), c('#0000ff'), c('#000000'), c('#ffffff')];
    expect(paletteText(p, 'hex').split('\n')).toEqual(['#ff0000', '#00ff00', '#0000ff', '#000000', '#ffffff']);
    expect(paletteText(p, 'rgb').split('\n')[0]).toBe('rgb(255 0 0)');
    expect(paletteText(p, 'hsl').split('\n')[2]).toBe('hsl(240 100% 50%)');
    expect(paletteText(p, 'css')).toBe(':root {\n  --color-1: #ff0000;\n  --color-2: #00ff00;\n  --color-3: #0000ff;\n  --color-4: #000000;\n  --color-5: #ffffff;\n}');
    expect(paletteText(p, 'tailwind')).toContain("  500: '#ffffff',");
  });

  it('round-trip through a share link and refuse broken ones', () => {
    const p = harmony(base, 'triadic');
    expect(paletteFromHash('#' + paletteHash(p))!.map((x) => toHex(x))).toEqual(p.map((x) => toHex(x)));
    expect(paletteFromHash('#ff0000-00ff00')).toBeNull();
    expect(paletteFromHash('#zzzzzz-00ff00-0000ff-000000-ffffff')).toBeNull();
  });

  it('mix tints toward white and shades toward black', () => {
    expect(toHex(mix(c('#000000'), c('#ffffff'), 0.5))).toBe('#808080');
    const t = tints(base);
    const s = shades(base);
    expect(t).toHaveLength(9);
    expect(toHsl(t[8]).l).toBeGreaterThan(toHsl(t[0]).l);
    expect(toHsl(s[8]).l).toBeLessThan(toHsl(s[0]).l);
  });
});

describe('gradients', () => {
  it('write linear, radial and conic CSS with sorted stops', () => {
    const g = { ...DEFAULT_GRADIENT, stops: [{ id: 2, color: '#0000ff', pos: 100 }, { id: 1, color: 'red', pos: 0 }] };
    expect(gradientCss(g)).toBe('linear-gradient(90deg, #ff0000 0%, #0000ff 100%)');
    expect(gradientCss({ ...g, type: 'radial', shape: 'ellipse', x: 30, y: 70 })).toBe('radial-gradient(ellipse at 30% 70%, #ff0000 0%, #0000ff 100%)');
    expect(gradientCss({ ...g, type: 'conic', angle: 45 })).toBe('conic-gradient(from 45deg at 50% 50%, #ff0000 0%, #0000ff 100%)');
    expect(gradientCss({ ...g, repeating: true })).toMatch(/^repeating-linear-gradient\(/);
    expect(gradientCss({ ...g, stops: [{ id: 1, color: 'rgb(0 0 0 / 50%)', pos: 0 }, g.stops[0]] })).toContain('#00000080 0%');
  });

  it('give a rule with a solid fallback first', () => {
    expect(gradientRule(DEFAULT_GRADIENT)).toBe('.gradient {\n  background: #2383e2;\n  background: linear-gradient(90deg, #2383e2 0%, #9b51e0 100%);\n}');
  });

  it('add stops in the color already there, move, reverse and keep at least two', () => {
    const stops = [{ id: 1, color: '#000000', pos: 0 }, { id: 2, color: '#ffffff', pos: 100 }];
    expect(toHex(colorAt(stops, 50))).toBe('#808080');
    const { stops: three, id } = addStop(stops, 25);
    expect(id).toBe(3);
    expect(three.find((s) => s.id === 3)).toEqual({ id: 3, color: '#404040', pos: 25 });
    expect(moveStop(three, 3, 140).find((s) => s.id === 3)!.pos).toBe(100);
    expect(reverseStops(three).map((s) => s.pos)).toEqual([100, 0, 75]);
    expect(removeStop(three, 3)).toHaveLength(2);
    expect(removeStop(stops, 1)).toHaveLength(2);
  });
});

describe('contrast', () => {
  it('match known WCAG ratios', () => {
    expect(ratio(c('#000'), c('#fff'))).toBeCloseTo(21, 5);
    expect(showRatio(ratio(c('#777777'), c('#ffffff')))).toBe('4.47');
    expect(passes(ratio(c('#767676'), c('#ffffff')), 4.5)).toBe(true);
    expect(passes(ratio(c('#777777'), c('#ffffff')), 4.5)).toBe(false);
    expect(LEVELS.map((l) => l.min)).toEqual([4.5, 3, 7, 4.5, 3]);
  });

  it('never round a failing ratio up to a pass', () => {
    expect(showRatio(4.499)).toBe('4.49');
  });

  it('mix see-through text over the background first', () => {
    expect(toHex(flatten(c('rgb(0 0 0 / 50%)'), c('#ffffff')))).toBe('#808080');
    expect(ratio(c('rgb(0 0 0 / 50%)'), c('#ffffff'))).toBeCloseTo(contrast(c('#808080'), c('#ffffff')), 5);
  });

  it('suggest the nearest passing color with the same hue', () => {
    const fix = nearestPassing(c('#777777'), c('#ffffff'), 4.5)!;
    expect(contrast(fix, c('#ffffff'))).toBeGreaterThanOrEqual(4.5);
    expect(toHsl(fix).l).toBeLessThan(toHsl(c('#777777')).l);
    expect(toHsl(fix).l).toBeGreaterThan(0.4);
    const blue = nearestPassing(c('#5fa8f0'), c('#ffffff'), 4.5)!;
    expect(hueGap(hue(blue), hue(c('#5fa8f0')))).toBeLessThan(3);
    // Light text on a dark background gets lighter, not darker.
    const onDark = nearestPassing(c('#555555'), c('#222222'), 4.5)!;
    expect(toHsl(onDark).l).toBeGreaterThan(toHsl(c('#555555')).l);
    // A pair that already passes is left alone.
    expect(toHex(nearestPassing(c('#000000'), c('#ffffff'), 7)!)).toBe('#000000');
  });
});

describe('font pairs', () => {
  it('are unique, cover every style and use the weights they load', () => {
    expect(PAIRS).toHaveLength(24);
    expect(new Set(PAIRS.map((p) => p.id)).size).toBe(PAIRS.length);
    for (const m of ['modern', 'classic', 'editorial', 'friendly', 'tech', 'bold'] as const) expect(pairsFor(m).length).toBeGreaterThanOrEqual(3);
    expect(pairsFor('all')).toBe(PAIRS);
  });

  it('build one Google Fonts address per pair', () => {
    const p = PAIRS.find((x) => x.id === 'playfair-source')!;
    expect(fontsUrl(p)).toBe('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=Source+Sans+3:wght@400;700&display=swap');
    const one = PAIRS.find((x) => x.id === 'inter-inter')!;
    expect(fontsUrl(one)).toBe('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;800&display=swap');
    expect(linkHtml(p)).toContain('&amp;family=Source+Sans+3');
    expect(pairCss(p)).toContain("font-family: 'Playfair Display', serif;\n  font-weight: 700;");
    expect(pairCss(p)).toContain("font-family: 'Source Sans 3', sans-serif;");
  });
});
