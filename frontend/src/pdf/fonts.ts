// Google Fonts in the editor: the family catalog, matching original PDF font
// names, loading fonts for on-screen preview, and font files for embedding.
//
// Preview uses Google's CSS API directly. Font files for the PDF come through
// our server (/api/fonts/file), which serves cached static TrueType instances,
// so the downloaded PDF uses exactly the font file the server would use.

import fontkit from '@pdf-lib/fontkit';

const API = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export interface Family {
  name: string;
  category: string;
  weights: number[];
  italics: number[];
}

export interface FontMatch {
  family: string;
  weight: number;
  italic: boolean;
  /** False when the family is a stand-in with the same widths (Calibri to Carlito). */
  exact: boolean;
}

export interface Metrics {
  /** Ascent and descent as fractions of the font size, as browsers use for line boxes. */
  a: number;
  d: number;
}

/* ---------- catalog ---------- */

const FALLBACK: Family[] = [
  ['Roboto', 'Sans Serif'], ['Open Sans', 'Sans Serif'], ['Inter', 'Sans Serif'], ['Montserrat', 'Sans Serif'],
  ['Poppins', 'Sans Serif'], ['Lato', 'Sans Serif'], ['Carlito', 'Sans Serif'], ['Arimo', 'Sans Serif'],
  ['Gelasio', 'Serif'], ['Caladea', 'Serif'], ['Tinos', 'Serif'], ['Cousine', 'Monospace'],
].map(([name, category]) => ({ name, category, weights: [400, 700], italics: [400, 700] })); // prettier-ignore

let catalogPromise: Promise<Family[]> | null = null;
let catalogCache: Family[] = FALLBACK;

export function loadCatalog(): Promise<Family[]> {
  catalogPromise ||= fetch(`${API}/api/fonts`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((j: { families: [string, string, number[], number[]][] }) => {
      catalogCache = j.families.map(([name, category, weights, italics]) => ({ name, category, weights, italics }));
      return catalogCache;
    })
    .catch(() => {
      catalogPromise = null; // try again next time
      return FALLBACK;
    });
  return catalogPromise;
}

export const familyInfo = (name: string) => catalogCache.find((f) => f.name === name);

/** The nearest weight the family actually has. */
export function snapWeight(name: string, weight: number, italic: boolean): number {
  const f = familyInfo(name);
  const options = italic && f?.italics.length ? f.italics : f?.weights.length ? f.weights : [400, 700];
  return options.reduce((best, w) => (Math.abs(w - weight) < Math.abs(best - weight) ? w : best), options[0]);
}

/* ---------- matching original fonts ---------- */

const matches = new Map<string, FontMatch | null>();

/** Match PDF font names to Google Fonts families; results are cached. */
export async function matchNames(names: string[]): Promise<void> {
  const todo = [...new Set(names.filter((n) => n && !matches.has(n)))].slice(0, 50);
  if (!todo.length) return;
  try {
    const q = todo.map((n) => `name=${encodeURIComponent(n)}`).join('&');
    const r = await fetch(`${API}/api/fonts/match?${q}`);
    if (!r.ok) return;
    const j = (await r.json()) as { matches: Record<string, FontMatch | null> };
    todo.forEach((n) => matches.set(n, j.matches[n] ?? null));
  } catch {
    // Offline: lines keep the generic family guess.
  }
}

export const matchFor = (name: string): FontMatch | null | undefined => matches.get(name);

/* ---------- preview ---------- */

const loaded = new Set<string>();
const listeners = new Set<() => void>();

// The browser also loads faces on its own (other weights, other unicode ranges)
// as text renders; re-measure whenever any font load finishes.
if (typeof document !== 'undefined' && document.fonts) {
  document.fonts.addEventListener('loadingdone', () => listeners.forEach((l) => l()));
}

/** Called whenever a font finishes loading, so text boxes can re-measure. */
export function onFontLoaded(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

const key = (family: string, weight: number, italic: boolean) => `${family}|${weight}|${italic ? 1 : 0}`;

const pending = new Map<string, Promise<void>>();

/** Load a Google font for on-screen preview. Resolves once the browser can draw it. */
export function ensureFont(family: string, weight: number, italic: boolean): Promise<void> {
  const k = key(family, weight, italic);
  if (loaded.has(k)) return Promise.resolve();
  let p = pending.get(k);
  if (!p) {
    const href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}:ital,wght@${italic ? 1 : 0},${weight}&display=swap`;
    if (!document.querySelector(`link[href="${href}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      document.head.appendChild(link);
    }
    p = new Promise<void>((resolve) => {
      const spec = `${italic ? 'italic ' : ''}${weight} 16px "${family}"`;
      let tries = 0;
      const attempt = () => {
        document.fonts
          .load(spec)
          .then((faces) => {
            if (faces.length || ++tries > 20) {
              loaded.add(k);
              listeners.forEach((l) => l());
              resolve();
            } else setTimeout(attempt, 150); // the stylesheet has not been parsed yet
          })
          .catch(() => resolve());
      };
      attempt();
    });
    pending.set(k, p);
  }
  return p;
}

/* ---------- font files and metrics ---------- */

const files = new Map<string, Promise<Uint8Array>>();
const metricsCache = new Map<string, Metrics>();
const glyphCheck = new Map<string, (cp: number) => boolean>();

/** The TrueType file for a family, from our server. Also records its metrics. */
export function fontBytes(family: string, weight: number, italic: boolean): Promise<Uint8Array> {
  const k = key(family, weight, italic);
  let p = files.get(k);
  if (!p) {
    p = fetch(`${API}/api/fonts/file?family=${encodeURIComponent(family)}&weight=${weight}&italic=${italic ? 1 : 0}`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`The font ${family} is not available.`))))
      .then((buf) => {
        const bytes = new Uint8Array(buf);
        const f = fontkit.create(bytes);
        metricsCache.set(k, { a: f.ascent / f.unitsPerEm, d: -f.descent / f.unitsPerEm });
        glyphCheck.set(k, (cp) => f.hasGlyphForCodePoint(cp));
        return bytes;
      });
    p.catch(() => files.delete(k));
    files.set(k, p);
  }
  return p;
}

export const fontMetrics = (family: string, weight: number, italic: boolean) => metricsCache.get(key(family, weight, italic));

/** True when every character of the text is in the font. Only known after fontBytes has resolved. */
export function covers(family: string, weight: number, italic: boolean, text: string): boolean {
  const has = glyphCheck.get(key(family, weight, italic));
  return !!has && [...text].every((c) => /\s/.test(c) || has(c.codePointAt(0)!));
}

/** Load a family for preview and fetch its file and metrics. False when it is unavailable. */
export async function prepare(family: string, weight: number, italic: boolean): Promise<boolean> {
  try {
    await Promise.all([ensureFont(family, weight, italic), fontBytes(family, weight, italic)]);
    return true;
  } catch {
    return false;
  }
}

export { fontkit };
