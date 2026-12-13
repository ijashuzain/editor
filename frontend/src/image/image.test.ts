import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { crc32, uniqueNames, zip } from './zip';
import { buildBmp, buildIco } from './ico';
import { readMetadata, sniff, stripMetadata } from './metadata';
import { boxBlur, coverCrop, fitInside, gridTiles, palette, pixelate, rotatedSize, toHex, toHsl, parseHex } from './pixels';
import type { Pixels } from './pixels';
import { MODEL, toAlpha, toTensorData } from './mask';
import { dragHandle, fullRect } from '../ui/image/Regions';

const fixture = (name: string) => new Uint8Array(readFileSync(join(__dirname, 'fixtures', name)));
const ascii = (b: Uint8Array) => Buffer.from(b).toString('latin1');

describe('zip', () => {
  it('computes the standard CRC-32', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
  it('keeps file names unique', () => {
    expect(uniqueNames(['a.png', 'a.png', 'b.png', 'a.png'])).toEqual(['a.png', 'a-2.png', 'b.png', 'a-3.png']);
  });
  it('writes a readable archive with every entry', () => {
    const z = zip([
      { name: 'one.txt', data: new TextEncoder().encode('hello') },
      { name: 'one.txt', data: new TextEncoder().encode('again') },
    ]);
    const dv = new DataView(z.buffer, z.byteOffset, z.byteLength);
    expect(dv.getUint32(0, true)).toBe(0x04034b50);
    const eocd = z.length - 22;
    expect(dv.getUint32(eocd, true)).toBe(0x06054b50);
    expect(dv.getUint16(eocd + 10, true)).toBe(2);
    expect(ascii(z)).toContain('one-2.txt');
  });
});

describe('ico and bmp', () => {
  it('packs PNGs into an icon directory', () => {
    const png = fixture('a.png');
    const ico = buildIco([
      { size: 16, png },
      { size: 256, png },
    ]);
    const dv = new DataView(ico.buffer);
    expect([dv.getUint16(0, true), dv.getUint16(2, true), dv.getUint16(4, true)]).toEqual([0, 1, 2]);
    expect(ico[6]).toBe(16);
    expect(ico[6 + 16]).toBe(0); // 256 is written as 0
    const offset = dv.getUint32(6 + 12, true);
    expect(ico.subarray(offset, offset + 4)).toEqual(png.subarray(0, 4));
  });
  it('writes a bottom-up 24-bit BMP and flattens transparency onto the background', () => {
    const rgba = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 0, 0]); // red, transparent
    const bmp = buildBmp(rgba, 2, 1, [10, 20, 30]);
    const dv = new DataView(bmp.buffer);
    expect(ascii(bmp.subarray(0, 2))).toBe('BM');
    expect(dv.getUint32(2, true)).toBe(bmp.length);
    expect(dv.getUint16(28, true)).toBe(24);
    const px = dv.getUint32(10, true);
    expect(Array.from(bmp.subarray(px, px + 6))).toEqual([0, 0, 255, 30, 20, 10]); // BGR
  });
});

describe('metadata', () => {
  it('reads camera, orientation and GPS location from a JPEG', () => {
    const m = readMetadata(fixture('a.jpg'));
    expect(m.make).toBe('TestCam');
    expect(m.model).toBe('Model X');
    expect(m.orientation).toBe(6);
    expect(m.gps!.lat).toBeCloseTo(12.975, 3);
    expect(m.gps!.lon).toBeCloseTo(77.5833, 3);
    expect(m.blocks).toContain('EXIF');
  });

  it('removes EXIF and comments from a JPEG, keeps the color profile and the orientation', () => {
    const src = fixture('a.jpg');
    const out = stripMetadata(src)!;
    expect(sniff(out)).toBe('jpeg');
    const m = readMetadata(out);
    expect(m.make).toBeUndefined();
    expect(m.gps).toBeUndefined();
    expect(m.orientation).toBe(6);
    expect(ascii(out)).not.toContain('TestCam');
    expect(ascii(out)).not.toContain('secret comment');
    expect(ascii(out)).toContain('ICC_PROFILE');
    // The compressed picture itself is untouched.
    const sos = (b: Uint8Array) => ascii(b).slice(ascii(b).indexOf('\xff\xda'));
    expect(sos(out)).toBe(sos(src));
  });

  it('removes text and EXIF chunks from a PNG', () => {
    const src = fixture('a.png');
    expect(readMetadata(src).blocks.length).toBeGreaterThan(0);
    const out = stripMetadata(src)!;
    expect(ascii(out)).not.toContain('Someone');
    expect(ascii(out)).not.toContain('eXIf');
    expect(ascii(out)).toContain('IDAT');
    expect(readMetadata(out).blocks).toEqual([]);
  });

  it('removes EXIF from a WebP and fixes its sizes', () => {
    const src = fixture('a.webp');
    expect(readMetadata(src).make).toBe('TestCam');
    const out = stripMetadata(src)!;
    const dv = new DataView(out.buffer, out.byteOffset);
    expect(dv.getUint32(4, true)).toBe(out.length - 8);
    expect(ascii(out)).not.toContain('TestCam');
    expect(readMetadata(out).make).toBeUndefined();
  });

  it('leaves other formats to be re-saved', () => {
    expect(stripMetadata(new Uint8Array([0x47, 0x49, 0x46, 0x38]))).toBeNull();
  });
});

const solid = (w: number, h: number, f: (x: number, y: number) => [number, number, number, number]): Pixels => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(f(x, y), (y * w + x) * 4);
  return { data, width: w, height: h };
};

describe('pixels', () => {
  it('fits sizes inside a box without enlarging unless asked', () => {
    expect(fitInside(4000, 3000, 1920, 1920)).toEqual({ w: 1920, h: 1440 });
    expect(fitInside(800, 600, 1920, 1920)).toEqual({ w: 800, h: 600 });
    expect(fitInside(800, 600, 1600, 1600, true)).toEqual({ w: 1600, h: 1200 });
  });

  it('works out the canvas size after rotation', () => {
    expect(rotatedSize(400, 200, 90)).toEqual({ w: 200, h: 400 });
    expect(rotatedSize(400, 200, 180)).toEqual({ w: 400, h: 200 });
  });

  it('splits an image into tiles that cover it exactly', () => {
    const tiles = gridTiles(1001, 500, 1, 3);
    expect(tiles.map((t) => t.w).reduce((a, b) => a + b)).toBe(1001);
    expect(tiles.every((t) => t.h === 500 && t.y === 0)).toBe(true);
    expect(tiles[1].x).toBe(tiles[0].w);
  });

  it('crops to an aspect ratio around the center', () => {
    expect(coverCrop(400, 200, 1)).toEqual({ x: 100, y: 0, w: 200, h: 200 });
    expect(coverCrop(200, 400, 2)).toEqual({ x: 0, y: 150, w: 200, h: 100 });
  });

  it('finds the main colors', () => {
    const px = solid(10, 10, (x) => (x < 7 ? [255, 0, 0, 255] : [0, 0, 255, 255]));
    const p = palette(px.data, 4);
    expect(toHex(p[0].color)).toBe('#ff0000');
    expect(p[0].share).toBeCloseTo(0.7, 1);
    expect(p.some((c) => toHex(c.color) === '#0000ff')).toBe(true);
  });

  it('converts color codes', () => {
    expect(toHsl([255, 0, 0])).toEqual([0, 100, 50]);
    expect(parseHex('#2383e2')).toEqual([35, 131, 226]);
  });

  it('pixelates only inside the area', () => {
    const px = solid(8, 8, (x, y) => [x * 30, y * 30, 0, 255]);
    const out = pixelate(px, 4, { x: 0, y: 0, w: 4, h: 4 });
    const at = (p: Pixels, x: number, y: number) => Array.from(p.data.subarray((y * 8 + x) * 4, (y * 8 + x) * 4 + 4));
    expect(at(out, 0, 0)).toEqual(at(out, 3, 3));
    expect(at(out, 6, 6)).toEqual(at(px, 6, 6));
  });

  it('blurs a sharp edge and keeps flat areas flat', () => {
    const px = solid(20, 1, (x) => (x < 10 ? [0, 0, 0, 255] : [255, 255, 255, 255]));
    const out = boxBlur(px, 3);
    expect(out.data[9 * 4]).toBeGreaterThan(0);
    expect(out.data[9 * 4]).toBeLessThan(255);
    expect(out.data[0]).toBe(0);
    expect(out.data[19 * 4]).toBe(255);
  });
});

describe('background mask', () => {
  it('normalizes pixels per channel into planar input', () => {
    const n = MODEL.size * MODEL.size;
    const rgba = new Uint8ClampedArray(n * 4).fill(255);
    const t = toTensorData(rgba);
    expect(t.length).toBe(n * 3);
    expect(t[0]).toBeCloseTo((1 - MODEL.mean[0]) / MODEL.std[0], 4);
    expect(t[n * 2]).toBeCloseTo((1 - MODEL.mean[2]) / MODEL.std[2], 4);
  });
  it('stretches the prediction to full transparency range', () => {
    expect(Array.from(toAlpha([0.2, 0.6, 0.4]))).toEqual([0, 255, 128]);
  });
});

describe('crop box', () => {
  it('starts as the largest centered box of the chosen shape', () => {
    expect(fullRect(400, 200, 1)).toEqual({ x: 100, y: 0, w: 200, h: 200 });
  });
  it('resizes from a corner and stays inside the image', () => {
    const r = dragHandle({ x: 10, y: 10, w: 50, h: 50 }, 'se', 500, 500, 100, 100);
    expect(r).toEqual({ x: 10, y: 10, w: 90, h: 90 });
  });
  it('keeps the shape while resizing when one is set', () => {
    const r = dragHandle({ x: 0, y: 0, w: 40, h: 20 }, 'e', 80, 10, 200, 200, 2);
    expect(r.w / r.h).toBeCloseTo(2, 1);
  });
});
