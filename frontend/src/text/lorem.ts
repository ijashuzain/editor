// Placeholder text. The words are the classic Lorem ipsum vocabulary (from Cicero's
// De finibus, long in the public domain); sentences and paragraphs are put together
// at random, with a seed so the same settings can give the same text again.

export const LOREM_START = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit';

const WORDS = (
  'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam ' +
  'quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum ' +
  'eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum curabitur ' +
  'pretium tincidunt lacus nunc pulvinar sapien ligula viverra mauris vitae ultricies leo integer malesuada aenean euismod elementum nisi ' +
  'quisque egestas diam arcu cursus vitae congue mauris rhoncus aenean vel elit scelerisque mauris pellentesque pulvinar habitant morbi ' +
  'tristique senectus netus fames turpis faucibus scelerisque eleifend donec pretium vulputate sapien nec sagittis aliquam purus semper ' +
  'risus feugiat nibh tellus molestie nunc blandit massa porttitor rhoncus dolor purus gravida quis urna fermentum odio facilisis mauris ' +
  'volutpat consequat ac felis donec etiam dignissim accumsan sodales neque varius vel pharetra'
).split(' ');

export type LoremUnit = 'paragraphs' | 'sentences' | 'words' | 'list';

export interface LoremOptions {
  unit: LoremUnit;
  count: number;
  /** Begin with "Lorem ipsum dolor sit amet …". */
  classicStart: boolean;
  /** Wrap in <p> or <li> tags. */
  html: boolean;
  seed?: number;
}

export const LOREM_MAX: Record<LoremUnit, number> = { paragraphs: 100, sentences: 500, words: 10000, list: 200 };

/** Small, fast seeded random numbers (mulberry32). */
function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function lorem(opts: LoremOptions): string {
  const rnd = random(opts.seed ?? Math.floor(Math.random() * 2 ** 32));
  const between = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
  const word = () => WORDS[Math.floor(rnd() * WORDS.length)];
  let classic = opts.classicStart;
  const count = Math.max(1, Math.min(LOREM_MAX[opts.unit], Math.floor(opts.count) || 1));

  const sentence = (min = 6, max = 16) => {
    const n = between(min, max);
    let words: string[];
    if (classic) {
      words = LOREM_START.toLowerCase().replace(',', '').split(' ');
      classic = false;
      while (words.length < n) words.push(word());
      words[4] += ',';
    } else {
      words = Array.from({ length: n }, word);
      if (n > 8 && rnd() < 0.5) words[between(2, n - 4)] += ',';
    }
    const s = words.join(' ');
    return s[0].toUpperCase() + s.slice(1) + '.';
  };
  const paragraph = () => Array.from({ length: between(4, 7) }, () => sentence()).join(' ');

  switch (opts.unit) {
    case 'words': {
      const words: string[] = classic ? LOREM_START.toLowerCase().replace(',', '').split(' ').slice(0, count) : [];
      while (words.length < count) words.push(word());
      const s = words.join(' ');
      return s[0].toUpperCase() + s.slice(1) + '.';
    }
    case 'sentences': {
      const s = Array.from({ length: count }, () => sentence()).join(' ');
      return opts.html ? `<p>${s}</p>` : s;
    }
    case 'list': {
      const items = Array.from({ length: count }, () => sentence(3, 8).replace(/[.,]/g, ''));
      return opts.html ? `<ul>\n${items.map((i) => `  <li>${i}</li>`).join('\n')}\n</ul>` : items.map((i) => `- ${i}`).join('\n');
    }
    default: {
      const ps = Array.from({ length: count }, paragraph);
      return opts.html ? ps.map((p) => `<p>${p}</p>`).join('\n\n') : ps.join('\n\n');
    }
  }
}
