// SVG optimizer: SVGO (MIT) with its default plugins, loaded only on its own page.
// The browser build parses with its own XML reader, so nothing in the file runs.

export interface SvgOptions {
  /** Decimal places kept in numbers and path data. */
  precision: number;
  /** Run the plugins again until the file stops shrinking. */
  multipass: boolean;
  /** Keep id attributes as they are (CSS, scripts or links may use them). */
  keepIds: boolean;
  /** Indented, readable code instead of one line. */
  pretty: boolean;
}

export const SVG_DEFAULTS: SvgOptions = { precision: 3, multipass: true, keepIds: false, pretty: false };
export const PRECISIONS = [0, 1, 2, 3, 4, 5] as const;
/** Larger files can freeze the page for a long time. */
export const MAX_SVG_BYTES = 5 * 1024 * 1024;

export const byteSize = (s: string) => new TextEncoder().encode(s).length;
export const looksLikeSvg = (s: string) => /<svg[\s>]/i.test(s);

export interface SvgResult {
  output: string;
  before: number;
  after: number;
  /** The optimized copy was not smaller, so the original is given back. */
  unchanged: boolean;
}

export async function optimizeSvg(input: string, o: SvgOptions = SVG_DEFAULTS): Promise<SvgResult> {
  const before = byteSize(input);
  if (before > MAX_SVG_BYTES) throw new Error('This SVG is over 5 MB, which is too big to optimize in the browser.');
  if (!looksLikeSvg(input)) throw new Error('This is not SVG code. It should contain an <svg> tag.');
  const { optimize } = await import('svgo/browser');
  const overrides: Record<string, false> = {};
  if (o.keepIds) overrides.cleanupIds = false;
  let output: string;
  try {
    output = optimize(input, {
      multipass: o.multipass,
      floatPrecision: o.precision,
      js2svg: o.pretty ? { pretty: true, indent: 2 } : undefined,
      plugins: [{ name: 'preset-default', params: { overrides } }],
    }).data;
  } catch (e) {
    const msg = (e as Error).message.split('\n')[0];
    throw new Error(`This SVG could not be read: ${msg}`);
  }
  const after = byteSize(output);
  if (after >= before && !o.pretty) return { output: input, before, after: before, unchanged: true };
  return { output, before, after, unchanged: false };
}
