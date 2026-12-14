// Password generator. Everything here runs in the browser with the Web Crypto
// random source (crypto.getRandomValues); nothing is sent anywhere or kept.

export const SETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?/~',
} as const;

export type SetId = keyof typeof SETS;

/** Characters that are easy to mix up when read or typed. */
export const AMBIGUOUS = 'Il1O0o|`\'"';

export interface PasswordOptions {
  length: number;
  sets: SetId[];
  /** Leave out characters that look alike (I, l, 1, O, 0 …). */
  noAmbiguous: boolean;
}

export interface SayableOptions {
  /** Number of syllable groups, each 3 syllables long. */
  words: number;
  separator: string;
  capital: boolean;
  digit: boolean;
}

type Random = (out: Uint32Array) => Uint32Array;
const cryptoRandom: Random = (out) => crypto.getRandomValues(out);

/** A uniformly random whole number in [0, n), with no modulo bias. */
export function randomBelow(n: number, random: Random = cryptoRandom): number {
  if (!Number.isInteger(n) || n < 1 || n > 2 ** 32) throw new Error('randomBelow: n out of range');
  const limit = 2 ** 32 - (2 ** 32 % n);
  const buf = new Uint32Array(1);
  for (;;) {
    const x = random(buf)[0];
    if (x < limit) return x % n;
  }
}

const pick = (s: string, random?: Random) => s[randomBelow(s.length, random)];

export function charsFor(sets: SetId[], noAmbiguous: boolean): string[] {
  return sets.map((id) => [...SETS[id]].filter((c) => !noAmbiguous || !AMBIGUOUS.includes(c)).join('')).filter(Boolean);
}

/**
 * A random password. When it is long enough, it has at least one character from
 * every chosen set; the positions of those are random too.
 */
export function generatePassword(o: PasswordOptions, random?: Random): string {
  const groups = charsFor(o.sets, o.noAmbiguous);
  if (!groups.length) return '';
  const all = groups.join('');
  const length = Math.max(1, Math.min(256, Math.floor(o.length)));
  const out: string[] = [];
  if (length >= groups.length) for (const g of groups) out.push(pick(g, random));
  while (out.length < length) out.push(pick(all, random));
  // Fisher–Yates shuffle so the required characters aren't always at the start.
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1, random);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.join('');
}

const CONSONANTS = 'bdfghjklmnprstvz';
const VOWELS = 'aeiou';

/** Easy-to-say passwords made of random syllables, like "bako-rimu-tefa7". */
export function generateSayable(o: SayableOptions, random?: Random): string {
  const words: string[] = [];
  for (let w = 0; w < Math.max(1, o.words); w++) {
    let word = '';
    for (let s = 0; s < 3; s++) word += pick(CONSONANTS, random) + pick(VOWELS, random);
    words.push(word);
  }
  if (o.capital) {
    const i = randomBelow(words.length, random);
    words[i] = words[i][0].toUpperCase() + words[i].slice(1);
  }
  let out = words.join(o.separator);
  if (o.digit) out += pick(SETS.digits, random);
  return out;
}

/** How many bits of randomness a generated password has. */
export function entropyBits(o: PasswordOptions): number {
  const size = charsFor(o.sets, o.noAmbiguous).join('').length;
  return size > 1 ? o.length * Math.log2(size) : 0;
}

export function sayableBits(o: SayableOptions): number {
  const perWord = 3 * Math.log2(CONSONANTS.length * VOWELS.length);
  return o.words * perWord + (o.capital ? Math.log2(o.words) : 0) + (o.digit ? Math.log2(10) : 0);
}

export type Strength = { label: string; level: 0 | 1 | 2 | 3 | 4 };

export function strength(bits: number): Strength {
  if (bits < 36) return { label: 'Very weak', level: 0 };
  if (bits < 50) return { label: 'Weak', level: 1 };
  if (bits < 70) return { label: 'Good', level: 2 };
  if (bits < 100) return { label: 'Strong', level: 3 };
  return { label: 'Very strong', level: 4 };
}

/**
 * Roughly how long a guessing attack would take at 10 billion guesses a second,
 * on average (half the possibilities), in plain words.
 */
export function crackTime(bits: number): string {
  const seconds = 2 ** (bits - 1) / 1e10;
  const units: [number, string][] = [
    [60, 'second'],
    [60, 'minute'],
    [24, 'hour'],
    [365, 'day'],
    [1000, 'year'],
    [1000, 'thousand years'],
    [1000, 'million years'],
    [1000, 'billion years'],
  ];
  if (seconds < 1) return 'less than a second';
  let v = seconds;
  for (let i = 0; i < units.length; i++) {
    const [size, name] = units[i];
    if (v < size || i === units.length - 1) {
      if (i === units.length - 1 && v >= size) return 'longer than the age of the universe';
      const n = Math.floor(v);
      return i < 5 ? `${n} ${name}${n === 1 ? '' : 's'}` : `${n} ${name}`;
    }
    v /= size;
  }
  return 'centuries';
}
