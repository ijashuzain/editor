import { describe, expect, it } from 'vitest';
import { BLACK, PRESETS as SHADOWS, colorCss, layerCss, parseShadow, shadowCss, shadowRule } from './shadow';
import type { ShadowLayer } from './shadow';
import { DEFAULT_RADIUS, PRESETS as RADII, convertUnit, radiusCss, radiusRule, setCorner, setElliptical, shorthand } from './radius';

const layer = (o: Partial<ShadowLayer> = {}): ShadowLayer => ({ id: 1, x: 0, y: 8, blur: 24, spread: -4, color: BLACK(0.18), inset: false, ...o });

describe('box shadow', () => {
  it('writes each layer the way people write it', () => {
    expect(layerCss(layer())).toBe('0 8px 24px -4px rgba(0, 0, 0, 0.18)');
    expect(layerCss(layer({ spread: 0, color: BLACK(1) }))).toBe('0 8px 24px #000000');
    expect(layerCss(layer({ inset: true, x: 2, y: 0, blur: 0, spread: 0 }))).toBe('inset 2px 0 0 rgba(0, 0, 0, 0.18)');
    expect(layerCss(layer({ blur: -5, spread: 0 }))).toBe('0 8px 0 rgba(0, 0, 0, 0.18)');
    expect(colorCss({ r: 35, g: 131, b: 226, a: 0.5 })).toBe('rgba(35, 131, 226, 0.5)');
  });

  it('joins layers, and puts one per line in the rule when there are several', () => {
    const two = [layer(), layer({ id: 2, y: 1, blur: 2, spread: 0, color: BLACK(0.1) })];
    expect(shadowCss(two)).toBe('0 8px 24px -4px rgba(0, 0, 0, 0.18), 0 1px 2px rgba(0, 0, 0, 0.1)');
    expect(shadowCss([])).toBe('none');
    expect(shadowRule([layer()])).toBe('.box {\n  box-shadow: 0 8px 24px -4px rgba(0, 0, 0, 0.18);\n}');
    expect(shadowRule(two)).toBe('.box {\n  box-shadow:\n    0 8px 24px -4px rgba(0, 0, 0, 0.18),\n    0 1px 2px rgba(0, 0, 0, 0.1);\n}');
  });

  it('reads a shadow you already have, in any order and with any color', () => {
    const read = parseShadow('box-shadow: 0 8px 24px -4px rgba(0, 0, 0, 0.18), inset 0 1px 0 #fff;');
    expect(read).toHaveLength(2);
    expect(read![0]).toMatchObject({ x: 0, y: 8, blur: 24, spread: -4, inset: false, color: { r: 0, g: 0, b: 0, a: 0.18 } });
    expect(read![1]).toMatchObject({ x: 0, y: 1, blur: 0, spread: 0, inset: true, color: { r: 255, g: 255, b: 255, a: 1 } });
    expect(parseShadow('red 2px 2px')![0]).toMatchObject({ x: 2, y: 2, color: { r: 255, g: 0, b: 0 } });
    expect(parseShadow('0 0.5rem 1rem rgb(0 0 0 / 15%)')![0]).toMatchObject({ y: 8, blur: 16, color: { a: 0.15 } });
    expect(parseShadow('.card { box-shadow: 1px 1px 2px black !important; }')![0]).toMatchObject({ x: 1, blur: 2 });
    expect(parseShadow('none')).toEqual([]);
  });

  it('turns down text that is not a shadow', () => {
    for (const bad of ['', 'hello', '2px', '1 2', '1px 2px 3px 4px 5px', '1px 2px -3px red', '1px 2px red blue']) expect(parseShadow(bad), bad).toBeNull();
  });

  it('round-trips every preset', () => {
    for (const p of SHADOWS) expect(shadowCss(parseShadow(shadowCss(p.layers))!), p.name).toBe(shadowCss(p.layers));
  });
});

describe('border radius', () => {
  it('writes the shortest form', () => {
    expect(shorthand({ tl: 8, tr: 8, br: 8, bl: 8 }, 'px')).toBe('8px');
    expect(shorthand({ tl: 8, tr: 0, br: 8, bl: 0 }, 'px')).toBe('8px 0');
    expect(shorthand({ tl: 8, tr: 4, br: 2, bl: 4 }, 'px')).toBe('8px 4px 2px');
    expect(shorthand({ tl: 1, tr: 2, br: 3, bl: 4 }, '%')).toBe('1% 2% 3% 4%');
    expect(radiusRule(DEFAULT_RADIUS)).toBe('.box {\n  border-radius: 16px;\n}');
  });

  it('adds the down radii after a slash only when they differ', () => {
    const egg = RADII.find((p) => p.name === 'Egg')!.radius;
    expect(radiusCss(egg)).toBe('50% / 60% 60% 40% 40%');
    expect(radiusCss(setElliptical(DEFAULT_RADIUS, true))).toBe('16px');
    expect(radiusCss(setElliptical(egg, false))).toBe('50%');
  });

  it('changes one corner, or all of them when linked', () => {
    const one = setCorner(DEFAULT_RADIUS, 'tr', 40);
    expect(radiusCss(one)).toBe('16px 40px 16px 16px');
    expect(radiusCss(setCorner(one, 'tl', 4, 'h', true))).toBe('4px');
    expect(setCorner(DEFAULT_RADIUS, 'bl', -3).h.bl).toBe(0);
    const ell = setCorner(setElliptical(DEFAULT_RADIUS, true), 'tl', 30, 'v');
    expect(radiusCss(ell)).toBe('16px / 30px 16px 16px');
  });

  it('converts between pixels and percent for the preview box', () => {
    const pct = convertUnit(DEFAULT_RADIUS, '%', 320, 200);
    expect(pct.h.tl).toBe(5);
    expect(pct.v.tl).toBe(5);
    expect(convertUnit(setElliptical(DEFAULT_RADIUS, true), '%', 320, 200).v.tl).toBe(8);
    expect(convertUnit(pct, 'px', 320, 200).h.tl).toBe(16);
    expect(convertUnit(RADII.find((p) => p.name === 'Pill')!.radius, '%', 320, 200).h.tl).toBe(50);
  });
});
