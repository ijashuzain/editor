// Pre- and post-processing for the background removal model (U²-Net family,
// "silueta"). Pure functions so they can be tested without a browser.

export const MODEL = {
  url: '/models/silueta.onnx',
  bytes: 44173029,
  size: 320,
  mean: [0.485, 0.456, 0.406],
  std: [0.229, 0.224, 0.225],
};

/** RGBA pixels (already resized to size×size) to the model's normalised CHW float input. */
export function toTensorData(rgba: Uint8ClampedArray, size = MODEL.size, mean = MODEL.mean, std = MODEL.std): Float32Array {
  const n = size * size;
  let max = 0;
  for (let i = 0; i < n; i++) max = Math.max(max, rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]);
  max = Math.max(max, 1e-6);
  const out = new Float32Array(3 * n);
  for (let i = 0; i < n; i++)
    for (let ch = 0; ch < 3; ch++) out[ch * n + i] = (rgba[i * 4 + ch] / max - mean[ch]) / std[ch];
  return out;
}

/** The model's output map to 0..255 alpha values, stretched so the darkest is 0 and the brightest 255. */
export function toAlpha(pred: Float32Array | number[], n = pred.length): Uint8ClampedArray {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < n; i++) {
    if (pred[i] < lo) lo = pred[i];
    if (pred[i] > hi) hi = pred[i];
  }
  const out = new Uint8ClampedArray(n);
  const range = hi - lo || 1;
  for (let i = 0; i < n; i++) out[i] = ((pred[i] - lo) / range) * 255;
  return out;
}
