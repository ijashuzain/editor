// Color conversion: reads HEX, rgb(), hsl(), hwb(), hsv(), cmyk(), oklch() and the
// 148 CSS color names, and writes every format back. All math is in sRGB with
// alpha 0–1; contrast follows WCAG 2.

export interface Rgba {
  r: number; // 0–255
  g: number;
  b: number;
  a: number; // 0–1
}

const NAMES: Record<string, string> = {
  aliceblue: 'f0f8ff', antiquewhite: 'faebd7', aqua: '00ffff', aquamarine: '7fffd4', azure: 'f0ffff', beige: 'f5f5dc', bisque: 'ffe4c4',
  black: '000000', blanchedalmond: 'ffebcd', blue: '0000ff', blueviolet: '8a2be2', brown: 'a52a2a', burlywood: 'deb887', cadetblue: '5f9ea0',
  chartreuse: '7fff00', chocolate: 'd2691e', coral: 'ff7f50', cornflowerblue: '6495ed', cornsilk: 'fff8dc', crimson: 'dc143c', cyan: '00ffff',
  darkblue: '00008b', darkcyan: '008b8b', darkgoldenrod: 'b8860b', darkgray: 'a9a9a9', darkgreen: '006400', darkgrey: 'a9a9a9', darkkhaki: 'bdb76b',
  darkmagenta: '8b008b', darkolivegreen: '556b2f', darkorange: 'ff8c00', darkorchid: '9932cc', darkred: '8b0000', darksalmon: 'e9967a',
  darkseagreen: '8fbc8f', darkslateblue: '483d8b', darkslategray: '2f4f4f', darkslategrey: '2f4f4f', darkturquoise: '00ced1', darkviolet: '9400d3',
  deeppink: 'ff1493', deepskyblue: '00bfff', dimgray: '696969', dimgrey: '696969', dodgerblue: '1e90ff', firebrick: 'b22222', floralwhite: 'fffaf0',
  forestgreen: '228b22', fuchsia: 'ff00ff', gainsboro: 'dcdcdc', ghostwhite: 'f8f8ff', gold: 'ffd700', goldenrod: 'daa520', gray: '808080',
  green: '008000', greenyellow: 'adff2f', grey: '808080', honeydew: 'f0fff0', hotpink: 'ff69b4', indianred: 'cd5c5c', indigo: '4b0082',
  ivory: 'fffff0', khaki: 'f0e68c', lavender: 'e6e6fa', lavenderblush: 'fff0f5', lawngreen: '7cfc00', lemonchiffon: 'fffacd', lightblue: 'add8e6',
  lightcoral: 'f08080', lightcyan: 'e0ffff', lightgoldenrodyellow: 'fafad2', lightgray: 'd3d3d3', lightgreen: '90ee90', lightgrey: 'd3d3d3',
  lightpink: 'ffb6c1', lightsalmon: 'ffa07a', lightseagreen: '20b2aa', lightskyblue: '87cefa', lightslategray: '778899', lightslategrey: '778899',
  lightsteelblue: 'b0c4de', lightyellow: 'ffffe0', lime: '00ff00', limegreen: '32cd32', linen: 'faf0e6', magenta: 'ff00ff', maroon: '800000',
  mediumaquamarine: '66cdaa', mediumblue: '0000cd', mediumorchid: 'ba55d3', mediumpurple: '9370db', mediumseagreen: '3cb371',
  mediumslateblue: '7b68ee', mediumspringgreen: '00fa9a', mediumturquoise: '48d1cc', mediumvioletred: 'c71585', midnightblue: '191970',
  mintcream: 'f5fffa', mistyrose: 'ffe4e1', moccasin: 'ffe4b5', navajowhite: 'ffdead', navy: '000080', oldlace: 'fdf5e6', olive: '808000',
  olivedrab: '6b8e23', orange: 'ffa500', orangered: 'ff4500', orchid: 'da70d6', palegoldenrod: 'eee8aa', palegreen: '98fb98', paleturquoise: 'afeeee',
  palevioletred: 'db7093', papayawhip: 'ffefd5', peachpuff: 'ffdab9', peru: 'cd853f', pink: 'ffc0cb', plum: 'dda0dd', powderblue: 'b0e0e6',
  purple: '800080', rebeccapurple: '663399', red: 'ff0000', rosybrown: 'bc8f8f', royalblue: '4169e1', saddlebrown: '8b4513', salmon: 'fa8072',
  sandybrown: 'f4a460', seagreen: '2e8b57', seashell: 'fff5ee', sienna: 'a0522d', silver: 'c0c0c0', skyblue: '87ceeb', slateblue: '6a5acd',
  slategray: '708090', slategrey: '708090', snow: 'fffafa', springgreen: '00ff7f', steelblue: '4682b4', tan: 'd2b48c', teal: '008080',
  thistle: 'd8bfd8', tomato: 'ff6347', turquoise: '40e0d0', violet: 'ee82ee', wheat: 'f5deb3', white: 'ffffff', whitesmoke: 'f5f5f5',
  yellow: 'ffff00', yellowgreen: '9acd32',
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round = (v: number, d = 0) => {
  const f = 10 ** d;
  return Math.round(v * f) / f;
};

function fromHex(h: string): Rgba | null {
  if (!/^[0-9a-f]+$/i.test(h) || ![3, 4, 6, 8].includes(h.length)) return null;
  const full = h.length <= 4 ? [...h].map((c) => c + c).join('') : h;
  const n = (i: number) => parseInt(full.slice(i, i + 2), 16);
  return { r: n(0), g: n(2), b: n(4), a: full.length === 8 ? round(n(6) / 255, 3) : 1 };
}

/** One number from a CSS argument: "50%", "0.5", "120deg", "1.2turn". `pct` is what 100% means. */
function num(s: string, pct: number): number {
  const t = s.trim().toLowerCase();
  const v = parseFloat(t);
  if (!Number.isFinite(v)) return NaN;
  if (t.endsWith('%')) return (v / 100) * pct;
  if (t.endsWith('turn')) return v * 360;
  if (t.endsWith('rad')) return (v * 180) / Math.PI;
  if (t.endsWith('grad')) return v * 0.9;
  return v;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const l = v * (1 - s / 2);
  const sl = l === 0 || l === 1 ? 0 : (v - l) / Math.min(l, 1 - l);
  return hslToRgb(h, sl, l);
}

function hwbToRgb(h: number, w: number, b: number): [number, number, number] {
  if (w + b >= 1) {
    const g = (w / (w + b)) * 255;
    return [g, g, g];
  }
  return hslToRgb(h, 1, 0.5).map((c) => c * (1 - w - b) + w * 255) as [number, number, number];
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

function oklabToRgb(L: number, a: number, b: number): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => clamp(fromLinear(c), 0, 1) * 255) as [number, number, number];
}

export function toOklch({ r, g, b }: Rgba): { l: number; c: number; h: number } {
  const [lr, lg, lb] = [r, g, b].map((v) => toLinear(v / 255));
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const c = Math.sqrt(A * A + B * B);
  const h = c < 1e-4 ? 0 : ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
  return { l: L, c, h };
}

/** Reads any supported color. Null when the text is not a color. */
export function parseColor(input: string): Rgba | null {
  const s = input.trim().toLowerCase().replace(/;$/, '');
  if (!s) return null;
  if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  if (NAMES[s]) return fromHex(NAMES[s]);
  const hexed = /^#?([0-9a-f]{3,8})$/.exec(s);
  if (hexed) return fromHex(hexed[1]);
  const fn = /^([a-z]+)\(\s*([^)]*)\)$/.exec(s);
  if (!fn) {
    // Plain numbers like "255, 0, 0" or "255 0 0" read as RGB.
    const parts = s.split(/[\s,]+/).filter(Boolean);
    if ((parts.length === 3 || parts.length === 4) && parts.every((p) => /^-?[\d.]+%?$/.test(p))) return parseColor(`rgb(${parts.join(' ')})`);
    return null;
  }
  const name = fn[1];
  const args = fn[2].replace(/\s*\/\s*/, ' / ').split(/\s*,\s*|\s+/).filter((x) => x && x !== '/');
  const alphaArg = name === 'cmyk' ? args[4] : args[3];
  const a = alphaArg === undefined ? 1 : clamp(num(alphaArg, 1), 0, 1);
  const n = (i: number, pct: number) => num(args[i] ?? '', pct);
  let rgb: [number, number, number] | null = null;
  if (name === 'rgb' || name === 'rgba') rgb = [n(0, 255), n(1, 255), n(2, 255)];
  else if (name === 'hsl' || name === 'hsla') rgb = hslToRgb(n(0, 360), n(1, 100) / 100, n(2, 100) / 100);
  else if (name === 'hsv' || name === 'hsb') rgb = hsvToRgb(n(0, 360), n(1, 100) / 100, n(2, 100) / 100);
  else if (name === 'hwb') rgb = hwbToRgb(n(0, 360), n(1, 100) / 100, n(2, 100) / 100);
  else if (name === 'cmyk') {
    const [c, m, y, k] = [0, 1, 2, 3].map((i) => {
      const v = n(i, 1);
      return args[i]?.endsWith('%') ? v : v > 1 ? v / 100 : v;
    });
    rgb = [255 * (1 - c) * (1 - k), 255 * (1 - m) * (1 - k), 255 * (1 - y) * (1 - k)];
  } else if (name === 'oklch') rgb = (() => {
    const L = n(0, 1);
    const C = n(1, 0.4);
    const H = (n(2, 360) * Math.PI) / 180;
    return oklabToRgb(L, C * Math.cos(H), C * Math.sin(H));
  })();
  if (!rgb || rgb.some((v) => !Number.isFinite(v)) || !Number.isFinite(a)) return null;
  const [r, g, b] = rgb.map((v) => clamp(Math.round(v), 0, 255));
  return { r, g, b, a: round(a, 3) };
}

export function toHsl({ r, g, b }: Rgba): { h: number; s: number; l: number } {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

export function toHsv(c: Rgba): { h: number; s: number; v: number } {
  const { h } = toHsl(c);
  const max = Math.max(c.r, c.g, c.b) / 255;
  const min = Math.min(c.r, c.g, c.b) / 255;
  return { h, s: max === 0 ? 0 : (max - min) / max, v: max };
}

export function toCmyk({ r, g, b }: Rgba): { c: number; m: number; y: number; k: number } {
  const k = 1 - Math.max(r, g, b) / 255;
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 1 };
  return { c: (1 - r / 255 - k) / (1 - k), m: (1 - g / 255 - k) / (1 - k), y: (1 - b / 255 - k) / (1 - k), k };
}

const h2 = (v: number) => v.toString(16).padStart(2, '0');
const pc = (v: number) => `${round(v * 100)}%`;
const alpha = (a: number, comma = false) => (a < 1 ? (comma ? `, ${round(a, 2)}` : ` / ${round(a, 2)}`) : '');

export function toHex(c: Rgba, withAlpha = c.a < 1): string {
  return `#${h2(c.r)}${h2(c.g)}${h2(c.b)}${withAlpha ? h2(Math.round(c.a * 255)) : ''}`;
}

/** Every format, as CSS-style text ready to copy. */
export function formats(c: Rgba): { id: string; label: string; value: string }[] {
  const hsl = toHsl(c);
  const hsv = toHsv(c);
  const cmyk = toCmyk(c);
  const ok = toOklch(c);
  const hwbW = Math.min(c.r, c.g, c.b) / 255;
  const hwbB = 1 - Math.max(c.r, c.g, c.b) / 255;
  return [
    { id: 'hex', label: 'HEX', value: toHex(c) },
    { id: 'rgb', label: 'RGB', value: `rgb(${c.r} ${c.g} ${c.b}${alpha(c.a)})` },
    { id: 'hsl', label: 'HSL', value: `hsl(${round(hsl.h)} ${pc(hsl.s)} ${pc(hsl.l)}${alpha(c.a)})` },
    { id: 'hwb', label: 'HWB', value: `hwb(${round(hsl.h)} ${pc(hwbW)} ${pc(hwbB)}${alpha(c.a)})` },
    { id: 'oklch', label: 'OKLCH', value: `oklch(${round(ok.l * 100, 1)}% ${round(ok.c, 3)} ${round(ok.h, 1)}${alpha(c.a)})` },
    { id: 'hsv', label: 'HSV', value: `hsv(${round(hsv.h)} ${pc(hsv.s)} ${pc(hsv.v)})` },
    { id: 'cmyk', label: 'CMYK', value: `cmyk(${pc(cmyk.c)} ${pc(cmyk.m)} ${pc(cmyk.y)} ${pc(cmyk.k)})` },
    { id: 'rgb-legacy', label: 'RGB (old)', value: c.a < 1 ? `rgba(${c.r}, ${c.g}, ${c.b}${alpha(c.a, true)})` : `rgb(${c.r}, ${c.g}, ${c.b})` },
  ];
}

/** The CSS color name with the same value, if there is one. */
export function exactName(c: Rgba): string | undefined {
  if (c.a < 1) return undefined;
  const hex = toHex(c, false).slice(1);
  return Object.keys(NAMES).find((k) => NAMES[k] === hex && !k.includes('grey'));
}

/** The nearest CSS color name, measured in OKLab. */
export function nearestName(c: Rgba): string {
  const a = toOklch(c);
  const lab = (o: { l: number; c: number; h: number }) => [o.l, o.c * Math.cos((o.h * Math.PI) / 180), o.c * Math.sin((o.h * Math.PI) / 180)];
  const [l1, a1, b1] = lab(a);
  let best = 'black';
  let bestD = Infinity;
  for (const [name, hex] of Object.entries(NAMES)) {
    if (name.includes('grey')) continue;
    const [l2, a2, b2] = lab(toOklch(fromHex(hex)!));
    const d = (l1 - l2) ** 2 + (a1 - a2) ** 2 + (b1 - b2) ** 2;
    if (d < bestD) {
      bestD = d;
      best = name;
    }
  }
  return best;
}

export function luminance({ r, g, b }: Rgba): number {
  const [R, G, B] = [r, g, b].map((v) => toLinear(v / 255));
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

/** WCAG 2 contrast ratio between two opaque colors, 1–21. */
export function contrast(a: Rgba, b: Rgba): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

export function grade(ratio: number): string {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA large';
  return 'Fail';
}

/** A color from HSL: hue in degrees, saturation and lightness 0–1. */
export function fromHsl(h: number, s: number, l: number, a = 1): Rgba {
  const [r, g, b] = hslToRgb(h, clamp(s, 0, 1), clamp(l, 0, 1)).map((v) => clamp(Math.round(v), 0, 255));
  return { r, g, b, a };
}

/** A color from HSV: hue in degrees, saturation and value 0–1. */
export function fromHsv(h: number, s: number, v: number, a = 1): Rgba {
  const [r, g, b] = hsvToRgb(h, clamp(s, 0, 1), clamp(v, 0, 1)).map((x) => clamp(Math.round(x), 0, 255));
  return { r, g, b, a };
}

/** Lighter and darker steps of the same hue, for building a palette. */
export function scale(c: Rgba, steps = 9): Rgba[] {
  const { h, s } = toHsl(c);
  return Array.from({ length: steps }, (_, i) => {
    const l = 0.95 - (i * 0.85) / (steps - 1);
    const [r, g, b] = hslToRgb(h, s, l).map((v) => Math.round(v));
    return { r, g, b, a: 1 };
  });
}
