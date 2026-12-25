// Font pairs: a heading font and a body font that work together. Every family here
// is published under the SIL Open Font License and served by Google Fonts, so the
// pairs are free to use on websites, in apps and in print.

export type Mood = 'classic' | 'modern' | 'editorial' | 'friendly' | 'tech' | 'bold';

export const MOODS: { id: Mood | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'modern', label: 'Modern' },
  { id: 'classic', label: 'Classic' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'friendly', label: 'Friendly' },
  { id: 'tech', label: 'Tech' },
  { id: 'bold', label: 'Bold' },
];

export interface Face {
  family: string;
  /** CSS generic family for the fallback. */
  generic: 'serif' | 'sans-serif' | 'monospace' | 'cursive';
  /** Weight used: one for headings; body text loads 400 and 700. */
  weight: number;
}

export interface FontPair {
  id: string;
  heading: Face;
  body: Face;
  mood: Mood;
  /** Why it works, in a few words. */
  note: string;
}

const f = (family: string, generic: Face['generic'], weight = 400): Face => ({ family, generic, weight });

export const PAIRS: FontPair[] = [
  { id: 'playfair-source', heading: f('Playfair Display', 'serif', 700), body: f('Source Sans 3', 'sans-serif'), mood: 'classic', note: 'High-contrast serif over a clear, neutral sans.' },
  { id: 'montserrat-merriweather', heading: f('Montserrat', 'sans-serif', 700), body: f('Merriweather', 'serif'), mood: 'classic', note: 'Geometric headings with a serif built for screen reading.' },
  { id: 'libre-baskerville-lato', heading: f('Libre Baskerville', 'serif', 700), body: f('Lato', 'sans-serif'), mood: 'classic', note: 'Bookish headings, warm and simple body text.' },
  { id: 'eb-garamond-inter', heading: f('EB Garamond', 'serif', 600), body: f('Inter', 'sans-serif'), mood: 'classic', note: 'An old-style serif against a crisp interface sans.' },
  { id: 'inter-inter', heading: f('Inter', 'sans-serif', 800), body: f('Inter', 'sans-serif'), mood: 'modern', note: 'One family in two weights. Clean and safe.' },
  { id: 'poppins-lora', heading: f('Poppins', 'sans-serif', 600), body: f('Lora', 'serif'), mood: 'modern', note: 'Round geometric headings with a soft serif.' },
  { id: 'manrope-dm-sans', heading: f('Manrope', 'sans-serif', 800), body: f('DM Sans', 'sans-serif'), mood: 'modern', note: 'Two modern sans faces with similar shapes.' },
  { id: 'outfit-work-sans', heading: f('Outfit', 'sans-serif', 700), body: f('Work Sans', 'sans-serif'), mood: 'modern', note: 'Tidy, wide headings and an easy-going body.' },
  { id: 'dm-serif-dm-sans', heading: f('DM Serif Display', 'serif'), body: f('DM Sans', 'sans-serif'), mood: 'editorial', note: 'Designed as a pair: display serif and sans.' },
  { id: 'fraunces-manrope', heading: f('Fraunces', 'serif', 700), body: f('Manrope', 'sans-serif'), mood: 'editorial', note: 'A characterful serif with a quiet modern sans.' },
  { id: 'cormorant-montserrat', heading: f('Cormorant Garamond', 'serif', 600), body: f('Montserrat', 'sans-serif'), mood: 'editorial', note: 'Elegant, fashion-magazine headings.' },
  { id: 'spectral-karla', heading: f('Spectral', 'serif', 700), body: f('Karla', 'sans-serif'), mood: 'editorial', note: 'A literary serif with a slightly quirky sans.' },
  { id: 'nunito-nunito', heading: f('Nunito', 'sans-serif', 800), body: f('Nunito', 'sans-serif'), mood: 'friendly', note: 'Rounded ends make it warm and approachable.' },
  { id: 'quicksand-cabin', heading: f('Quicksand', 'sans-serif', 700), body: f('Cabin', 'sans-serif'), mood: 'friendly', note: 'Soft, light headings with a sturdy body.' },
  { id: 'rubik-karla', heading: f('Rubik', 'sans-serif', 700), body: f('Karla', 'sans-serif'), mood: 'friendly', note: 'Slightly rounded and relaxed, good for apps.' },
  { id: 'bitter-libre-franklin', heading: f('Bitter', 'serif', 700), body: f('Libre Franklin', 'sans-serif'), mood: 'friendly', note: 'A sturdy slab serif with a classic grotesque.' },
  { id: 'space-grotesk-ibm-plex-sans', heading: f('Space Grotesk', 'sans-serif', 700), body: f('IBM Plex Sans', 'sans-serif'), mood: 'tech', note: 'Techy headings, engineered body text.' },
  { id: 'jetbrains-mono-inter', heading: f('JetBrains Mono', 'monospace', 700), body: f('Inter', 'sans-serif'), mood: 'tech', note: 'Code-style headings for developer products.' },
  { id: 'ibm-plex-serif-ibm-plex-sans', heading: f('IBM Plex Serif', 'serif', 600), body: f('IBM Plex Sans', 'sans-serif'), mood: 'tech', note: 'One superfamily, serif and sans.' },
  { id: 'sora-source-serif', heading: f('Sora', 'sans-serif', 700), body: f('Source Serif 4', 'serif'), mood: 'tech', note: 'A modern sans head over a readable serif.' },
  { id: 'bebas-neue-lato', heading: f('Bebas Neue', 'sans-serif'), body: f('Lato', 'sans-serif'), mood: 'bold', note: 'Tall, all-caps headings for posters and sports.' },
  { id: 'oswald-source-sans', heading: f('Oswald', 'sans-serif', 600), body: f('Source Sans 3', 'sans-serif'), mood: 'bold', note: 'Condensed headings that fit long titles.' },
  { id: 'abril-fatface-poppins', heading: f('Abril Fatface', 'serif'), body: f('Poppins', 'sans-serif'), mood: 'bold', note: 'Heavy display serif with a clean geometric body.' },
  { id: 'archivo-crimson-pro', heading: f('Archivo', 'sans-serif', 800), body: f('Crimson Pro', 'serif'), mood: 'bold', note: 'Strong, wide headings over a bookish serif.' },
];

const fam = (name: string) => encodeURIComponent(name).replace(/%20/g, '+');

/** One Google Fonts stylesheet address for a pair's fonts. */
export function fontsUrl(p: FontPair): string {
  const parts =
    p.heading.family === p.body.family
      ? [`family=${fam(p.body.family)}:wght@${[...new Set([400, 700, p.heading.weight])].sort((a, b) => a - b).join(';')}`]
      : [`family=${fam(p.heading.family)}:wght@${p.heading.weight}`, `family=${fam(p.body.family)}:wght@400;700`];
  return `https://fonts.googleapis.com/css2?${parts.join('&')}&display=swap`;
}

export const stack = (face: Face) => `'${face.family}', ${face.generic}`;

/** The <link> tags to paste into a page's <head>. */
export function linkHtml(p: FontPair): string {
  return [
    '<link rel="preconnect" href="https://fonts.googleapis.com">',
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
    `<link rel="stylesheet" href="${fontsUrl(p).replace(/&/g, '&amp;')}">`,
  ].join('\n');
}

/** The CSS that uses the pair. */
export function pairCss(p: FontPair): string {
  return [
    `body {\n  font-family: ${stack(p.body)};\n  font-weight: 400;\n}`,
    `h1, h2, h3 {\n  font-family: ${stack(p.heading)};\n  font-weight: ${p.heading.weight};\n}`,
  ].join('\n\n');
}

export const pairName = (p: FontPair) => (p.heading.family === p.body.family ? p.heading.family : `${p.heading.family} + ${p.body.family}`);

export const pairsFor = (mood: Mood | 'all') => (mood === 'all' ? PAIRS : PAIRS.filter((p) => p.mood === mood));
