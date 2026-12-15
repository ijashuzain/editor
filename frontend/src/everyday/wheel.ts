// Wheel spinner logic: the entries, a fair random pick and the angle that makes the
// wheel stop on it. The winner is chosen first with the browser's secure random
// source, then the wheel is turned to land on it, so every entry has the same chance.

export const MAX_ENTRIES = 200;

export const COLORS = ['#2383e2', '#e03e3e', '#0f7b6c', '#d9730d', '#9065b0', '#cb912f', '#ad1a72', '#448361', '#64473a', '#337ea9'];

/** One entry per non-empty line, trimmed, at most MAX_ENTRIES. */
export function parseEntries(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, MAX_ENTRIES);
}

/** A whole number from 0 to n - 1 with no modulo bias. */
export function randomIndex(n: number, rand: (buf: Uint32Array) => Uint32Array = (b) => crypto.getRandomValues(b)): number {
  if (n <= 1) return 0;
  const limit = Math.floor(0x100000000 / n) * n;
  const buf = new Uint32Array(1);
  for (;;) {
    const v = rand(buf)[0];
    if (v < limit) return v % n;
  }
}

/** A number from 0 (inclusive) to 1 (exclusive) from the secure source. */
export const random01 = (rand: (buf: Uint32Array) => Uint32Array = (b) => crypto.getRandomValues(b)) => rand(new Uint32Array(1))[0] / 0x100000000;

/**
 * The wheel draws entry i clockwise from the top, from i*seg to (i+1)*seg degrees,
 * and the pointer is at the top. Turned clockwise by `rotation` degrees, the point
 * under the pointer is (360 - rotation) mod 360 on the wheel.
 */
export function entryAt(rotation: number, n: number): number {
  const seg = 360 / n;
  const a = (((360 - rotation) % 360) + 360) % 360;
  return Math.min(n - 1, Math.floor(a / seg));
}

/**
 * The rotation to turn to from `current` so that `index` stops under the pointer:
 * at least `turns` full turns forward, landing at `along` (0 to 1) inside the
 * entry, kept away from its edges.
 */
export function targetRotation(current: number, index: number, n: number, turns = 6, along = 0.5): number {
  const seg = 360 / n;
  const a = index * seg + seg * (0.12 + 0.76 * Math.min(1, Math.max(0, along)));
  const want = (((360 - a) % 360) + 360) % 360;
  const now = ((current % 360) + 360) % 360;
  const delta = (((want - now) % 360) + 360) % 360;
  return current + turns * 360 + delta;
}

/** Fisher-Yates with the secure source. */
export function shuffle<T>(list: T[], rand?: (buf: Uint32Array) => Uint32Array): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1, rand);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The path of one slice of a wheel of radius r centred at (c, c), from angle a0 to a1 (degrees, clockwise from the top). */
export function slicePath(c: number, r: number, a0: number, a1: number): string {
  if (a1 - a0 >= 359.999) return `M ${c} ${c - r} A ${r} ${r} 0 1 1 ${c - 0.001} ${c - r} Z`;
  const pt = (a: number) => {
    const rad = ((a - 90) * Math.PI) / 180;
    return `${(c + r * Math.cos(rad)).toFixed(3)} ${(c + r * Math.sin(rad)).toFixed(3)}`;
  };
  return `M ${c} ${c} L ${pt(a0)} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${pt(a1)} Z`;
}

export const yesNo = 'Yes\nNo';
export const numbers = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1)).join('\n');
