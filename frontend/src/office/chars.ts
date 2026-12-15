// Which letters the PDF font can draw, and PDF file names. Kept apart from
// pdf.ts so the screens can use them without loading pdf-lib.

/** Code points in the bundled font; keep in step with RANGES in scripts/subset-office-fonts.py. */
export const PDF_CHARS: [number, number][] = [
  [0x20, 0x7e], [0xa0, 0x24f], [0x300, 0x36f], [0x1e00, 0x1eff], [0x2000, 0x206f], [0x20a0, 0x20c0],
  [0x2100, 0x214f], [0x2190, 0x2199], [0x2212, 0x2212], [0x2022, 0x2022], [0x25cf, 0x25cf], [0x2713, 0x2713], [0x2715, 0x2715],
]; // prettier-ignore

const inFont = (cp: number) => cp === 10 || cp === 13 || cp === 9 || PDF_CHARS.some(([a, b]) => cp >= a && cp <= b);

/** Characters in `text` the PDF font can't draw, each once. */
export function missingChars(text: string): string[] {
  const out = new Set<string>();
  for (const ch of text) if (!inFont(ch.codePointAt(0)!)) out.add(ch);
  return [...out];
}

/** Text the PDF font can draw: tabs become spaces, unknown letters "?". */
export function pdfSafe(text: string): string {
  let s = '';
  for (const ch of text.replace(/\t/g, '    ')) s += inFont(ch.codePointAt(0)!) ? ch : '?';
  return s;
}

/** File name from a title: "Invoice INV-0003.pdf". */
export function pdfName(...parts: string[]): string {
  const s = parts
    .map((p) => p.trim())
    .filter(Boolean)
    .join(' ')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .slice(0, 80)
    .trim();
  return `${s || 'document'}.pdf`;
}
