// Copies pdf.js font data and character maps into public/ so the viewer can
// render PDFs that use the standard 14 fonts or CJK encodings without embedding them.
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules', 'pdfjs-dist');
const dest = join(root, 'public', 'pdfjs');

if (!existsSync(src)) {
  console.error('pdfjs-dist is not installed; run npm install first.');
  process.exit(1);
}
mkdirSync(dest, { recursive: true });
for (const dir of ['standard_fonts', 'cmaps']) {
  cpSync(join(src, dir), join(dest, dir), { recursive: true });
}
console.log('pdf.js assets copied to public/pdfjs');
