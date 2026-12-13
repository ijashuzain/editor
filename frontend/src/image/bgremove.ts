// Background removal in the browser. The model (about 44 MB) and the ONNX runtime
// (about 12 MB) load only when someone uses this tool, then stay cached.

import type { InferenceSession } from 'onnxruntime-web';
import { MODEL, toAlpha, toTensorData } from './mask';
import { canvas2d } from './io';

let session: Promise<InferenceSession> | null = null;
const CACHE = 'editor-models-v1';

async function fetchModel(onProgress: (loaded: number, total: number) => void): Promise<ArrayBuffer> {
  const cache = 'caches' in window ? await caches.open(CACHE).catch(() => null) : null;
  const hit = await cache?.match(MODEL.url);
  if (hit) {
    onProgress(MODEL.bytes, MODEL.bytes);
    return hit.arrayBuffer();
  }
  const res = await fetch(MODEL.url);
  if (!res.ok || !res.body) throw new Error('Could not download the background removal model.');
  const total = Number(res.headers.get('content-length')) || MODEL.bytes;
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    onProgress(loaded, total);
  }
  const bytes = new Uint8Array(loaded);
  let o = 0;
  for (const c of chunks) {
    bytes.set(c, o);
    o += c.length;
  }
  await cache?.put(MODEL.url, new Response(bytes, { headers: { 'content-type': 'application/octet-stream' } })).catch(() => {});
  return bytes.buffer;
}

export function loadModel(onProgress: (loaded: number, total: number) => void): Promise<InferenceSession> {
  session ??= (async () => {
    const ort = await import('onnxruntime-web/wasm');
    ort.env.wasm.numThreads = 1; // threads need cross-origin isolation, which this site doesn't use
    const model = await fetchModel(onProgress);
    return ort.InferenceSession.create(model, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  })();
  session.catch(() => (session = null));
  return session;
}

/** A size×size alpha mask (0..255) for the image drawn on `src`. */
export async function predictMask(src: CanvasImageSource, w: number, h: number): Promise<{ alpha: Uint8ClampedArray; size: number }> {
  const s = await loadModel(() => {});
  const ort = await import('onnxruntime-web/wasm');
  const size = MODEL.size;
  const { ctx } = canvas2d(size, size, true);
  ctx.drawImage(src, 0, 0, w, h, 0, 0, size, size);
  const rgba = ctx.getImageData(0, 0, size, size).data;
  const input = new ort.Tensor('float32', toTensorData(rgba), [1, 3, size, size]);
  const out = await s.run({ [s.inputNames[0]]: input });
  const pred = out[s.outputNames[0]].data as Float32Array;
  return { alpha: toAlpha(pred, size * size), size };
}

/** Cut the subject out: returns a canvas the size of the image with the background transparent. */
export async function removeBackground(src: CanvasImageSource, w: number, h: number): Promise<HTMLCanvasElement> {
  const { alpha, size } = await predictMask(src, w, h);
  // Mask as a small greyscale-alpha image, then scale it up smoothly to the photo's size.
  const m = canvas2d(size, size);
  const md = m.ctx.createImageData(size, size);
  for (let i = 0; i < alpha.length; i++) {
    md.data[i * 4 + 3] = alpha[i];
  }
  m.ctx.putImageData(md, 0, 0);
  const out = canvas2d(w, h);
  out.ctx.imageSmoothingQuality = 'high';
  out.ctx.drawImage(m.canvas, 0, 0, w, h);
  out.ctx.globalCompositeOperation = 'source-in';
  out.ctx.drawImage(src, 0, 0, w, h);
  return out.canvas;
}
