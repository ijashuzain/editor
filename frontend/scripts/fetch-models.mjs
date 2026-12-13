// Downloads the background-removal model into public/models/ so the site serves it
// itself (no third-party requests from visitors' browsers). Runs before each build;
// skips the download when the file is already there with the right checksum.
//
// Model: "silueta", a small U²-Net trained for salient-object cutouts, published
// with rembg (MIT): https://github.com/danielgatis/rembg
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const MODELS = [
  {
    file: 'silueta.onnx',
    url: 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/silueta.onnx',
    sha256: '75da6c8d2f8096ec743d071951be73b4a8bc7b3e51d9a6625d63644f90ffeedb',
  },
];

const dir = join(root, 'public', 'models');
mkdirSync(dir, { recursive: true });
const sha = (buf) => createHash('sha256').update(buf).digest('hex');

for (const m of MODELS) {
  const dest = join(dir, m.file);
  if (existsSync(dest) && sha(readFileSync(dest)) === m.sha256) {
    console.log(`${m.file} is up to date`);
    continue;
  }
  console.log(`downloading ${m.file}…`);
  const res = await fetch(m.url);
  if (!res.ok) throw new Error(`${m.file}: download failed (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (sha(buf) !== m.sha256) throw new Error(`${m.file}: checksum does not match, refusing to use it`);
  writeFileSync(dest + '.part', buf);
  renameSync(dest + '.part', dest);
  console.log(`${m.file}: ${(buf.length / 1048576).toFixed(1)} MB`);
}
