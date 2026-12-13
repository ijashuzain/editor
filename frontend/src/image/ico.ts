// ICO files that hold PNG images (supported by every browser and by Windows Vista
// and later). Each entry is one size, up to 256×256.

export interface IcoImage {
  size: number;
  png: Uint8Array;
}

export function buildIco(images: IcoImage[]): Uint8Array {
  const header = 6 + 16 * images.length;
  const total = header + images.reduce((n, i) => n + i.png.length, 0);
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint16(0, 0, true);
  dv.setUint16(2, 1, true); // icon
  dv.setUint16(4, images.length, true);
  let offset = header;
  images.forEach((img, i) => {
    if (img.size < 1 || img.size > 256) throw new Error(`Icon sizes go up to 256 pixels, not ${img.size}.`);
    const e = 6 + 16 * i;
    out[e] = img.size === 256 ? 0 : img.size;
    out[e + 1] = img.size === 256 ? 0 : img.size;
    out[e + 2] = 0; // no palette
    out[e + 3] = 0;
    dv.setUint16(e + 4, 1, true); // planes
    dv.setUint16(e + 6, 32, true); // bits per pixel
    dv.setUint32(e + 8, img.png.length, true);
    dv.setUint32(e + 12, offset, true);
    out.set(img.png, offset);
    offset += img.png.length;
  });
  return out;
}

/** A 24-bit BMP from RGBA pixels, with transparency flattened onto `bg` (r, g, b). */
export function buildBmp(rgba: Uint8ClampedArray, width: number, height: number, bg: [number, number, number] = [255, 255, 255]): Uint8Array {
  const row = Math.ceil((width * 3) / 4) * 4;
  const size = 54 + row * height;
  const out = new Uint8Array(size);
  const dv = new DataView(out.buffer);
  out[0] = 0x42;
  out[1] = 0x4d;
  dv.setUint32(2, size, true);
  dv.setUint32(10, 54, true);
  dv.setUint32(14, 40, true);
  dv.setInt32(18, width, true);
  dv.setInt32(22, height, true); // bottom-up
  dv.setUint16(26, 1, true);
  dv.setUint16(28, 24, true);
  dv.setUint32(34, row * height, true);
  dv.setInt32(38, 2835, true); // 72 dpi
  dv.setInt32(42, 2835, true);
  for (let y = 0; y < height; y++) {
    const dst = 54 + (height - 1 - y) * row;
    for (let x = 0; x < width; x++) {
      const s = (y * width + x) * 4;
      const a = rgba[s + 3] / 255;
      const d = dst + x * 3;
      out[d] = Math.round(rgba[s + 2] * a + bg[2] * (1 - a));
      out[d + 1] = Math.round(rgba[s + 1] * a + bg[1] * (1 - a));
      out[d + 2] = Math.round(rgba[s] * a + bg[0] * (1 - a));
    }
  }
  return out;
}
