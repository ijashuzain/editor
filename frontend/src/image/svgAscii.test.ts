import { describe, expect, it } from 'vitest';
import { CHARSETS, CHAR_ASPECT, MAX_COLS, MIN_COLS, asciiHtml, brightness, gridSize, toAscii } from './ascii';
import { MAX_SVG_BYTES, SVG_DEFAULTS, byteSize, optimizeSvg } from './svg';

const INKSCAPE = `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<!-- Created with Inkscape (http://www.inkscape.org/) -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="100" height="100" viewBox="0 0 100 100" version="1.1" id="svg8" inkscape:version="1.2">
  <metadata id="metadata5"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"></rdf:RDF></metadata>
  <desc id="d1">A red square</desc>
  <g id="layer1" inkscape:label="Layer 1">
    <rect id="rect10" x="10.000000" y="10.000000" width="80.123456" height="80.123456" style="fill:#ff0000;fill-opacity:1;stroke:none" />
  </g>
</svg>`;

describe('SVG optimizer', () => {
  it('removes editor data, comments and extra digits, and keeps the viewBox', async () => {
    const r = await optimizeSvg(INKSCAPE);
    expect(r.unchanged).toBe(false);
    expect(r.after).toBeLessThan(r.before / 2);
    expect(r.before).toBe(byteSize(INKSCAPE));
    expect(r.output).not.toMatch(/inkscape|<!--|<metadata|<\?xml/);
    expect(r.output).toContain('viewBox="0 0 100 100"');
    expect(r.output).toContain('red');
    expect(r.output).not.toContain('80.123456');
  });

  it('keeps descriptions, keeps ids when asked, and can indent the code', async () => {
    const plain = await optimizeSvg(INKSCAPE);
    expect(plain.output).toContain('<desc>A red square</desc>');
    expect(plain.output).not.toContain('id="layer1"');
    const kept = await optimizeSvg(INKSCAPE, { ...SVG_DEFAULTS, keepIds: true });
    expect(kept.output).toContain('id="layer1"');
    const pretty = await optimizeSvg(INKSCAPE, { ...SVG_DEFAULTS, pretty: true });
    expect(pretty.output.split('\n').length).toBeGreaterThan(2);
  });

  it('rounds numbers to the chosen decimal places', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M1.23456 1.23456L8.76543 8.76543"/></svg>';
    expect((await optimizeSvg(svg, { ...SVG_DEFAULTS, precision: 0 })).output).not.toMatch(/\d\.\d/);
    expect((await optimizeSvg(svg, { ...SVG_DEFAULTS, precision: 2 })).output).toContain('1.23');
  });

  it('gives the original back when it is already as small as it gets', async () => {
    const tiny = '<svg xmlns="http://www.w3.org/2000/svg"/>';
    const r = await optimizeSvg(tiny);
    if (r.unchanged) expect(r.output).toBe(tiny);
    expect(r.after).toBeLessThanOrEqual(r.before);
  });

  it('refuses text that is not SVG, broken SVG and huge files', async () => {
    await expect(optimizeSvg('hello')).rejects.toThrow(/not SVG code/);
    await expect(optimizeSvg('<svg><g></svg>')).rejects.toThrow(/could not be read/);
    await expect(optimizeSvg('<svg>' + ' '.repeat(MAX_SVG_BYTES) + '</svg>')).rejects.toThrow(/5 MB/);
  });
});

describe('image to ASCII art', () => {
  const px = (...rgba: number[][]) => rgba.flat();

  it('keeps the image shape for monospace text', () => {
    expect(gridSize(200, 100, 100)).toEqual({ cols: 100, rows: Math.round(100 * 0.5 * CHAR_ASPECT) });
    expect(gridSize(100, 200, 5).cols).toBe(MIN_COLS);
    expect(gridSize(100, 200, 999).cols).toBe(MAX_COLS);
    expect(gridSize(1000, 1, 100).rows).toBe(1);
  });

  it('measures brightness with transparency laid on the background', () => {
    expect(brightness(0, 0, 0)).toBe(0);
    expect(brightness(255, 255, 255)).toBeCloseTo(1, 9);
    expect(brightness(0, 0, 0, 0)).toBeCloseTo(1, 9);
    expect(brightness(0, 0, 0, 0, 0)).toBe(0);
    expect(brightness(0, 255, 0)).toBeGreaterThan(brightness(255, 0, 0));
  });

  it('puts dense characters on dark pixels, or on bright ones when inverted', () => {
    const data = px([0, 0, 0, 255], [255, 255, 255, 255], [0, 0, 0, 255]);
    const set = CHARSETS.standard;
    expect(toAscii(data, 3, 1, { charset: 'standard', invert: false }).lines).toEqual([`${set.at(-1)} ${set.at(-1)}`]);
    expect(toAscii(data, 3, 1, { charset: 'standard', invert: true }).lines).toEqual([` ${set.at(-1)}`]);
    expect(toAscii(data, 3, 1, { charset: 'blocks', invert: false }).lines[0]).toBe('█ █');
  });

  it('drops trailing spaces and keeps a colour for every character', () => {
    const data = px([0, 0, 0, 255], [255, 255, 255, 255], [0, 0, 0, 0], [255, 0, 0, 255]);
    const art = toAscii(data, 2, 2, { charset: 'detailed', invert: false });
    expect(art.lines[0].endsWith(' ')).toBe(false);
    expect(art.colors[1][0]).toEqual([255, 255, 255]);
    expect(art.colors[1][1]).toEqual([255, 0, 0]);
  });

  it('writes a web page with escaped text, in colour or not', () => {
    const art = { lines: ['<&>', '##'], colors: [[[1, 2, 3], [1, 2, 3], [255, 0, 0]], [[0, 0, 0], [0, 0, 0]]] as [number, number, number][][] };
    const mono = asciiHtml(art, { color: false, dark: false });
    expect(mono).toContain('&lt;&amp;&gt;');
    expect(mono).not.toContain('<span');
    const color = asciiHtml(art, { color: true, dark: true });
    expect(color).toContain('<span style="color:#010203">&lt;&amp;</span><span style="color:#ff0000">&gt;</span>');
    expect(color).toContain('background:#000000');
  });
});
