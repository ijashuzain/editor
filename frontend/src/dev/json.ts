// JSON formatter logic: pretty print, minify, sort keys, and readable error
// locations. Uses the browser's own JSON parser, so what passes here is exactly
// what JSON.parse accepts.

export type Indent = 2 | 4 | 'tab';

export interface JsonError {
  message: string;
  /** 1-based line and column of the problem, when the parser says where it is. */
  line?: number;
  column?: number;
}

export type JsonResult = { ok: true; value: unknown } | { ok: false; error: JsonError };

/** Line and column (1-based) of a character offset. */
export function lineCol(text: string, offset: number): { line: number; column: number } {
  const before = text.slice(0, Math.max(0, Math.min(offset, text.length)));
  const lines = before.split('\n');
  return { line: lines.length, column: lines[lines.length - 1].length + 1 };
}

/**
 * Where JSON.parse would stop, found by a small strict scanner. Browsers do not
 * always say where the problem is ("Unexpected token ','"), so this is the
 * fallback. Returns -1 when the scanner finds nothing wrong.
 */
export function errorOffset(text: string): number {
  let i = 0;
  const ws = () => {
    while (i < text.length && ' \t\n\r'.includes(text[i])) i++;
  };
  const fail = () => {
    throw i;
  };
  const lit = (word: string) => {
    for (const ch of word) if (text[i++] !== ch) (i--, fail());
  };
  const str = () => {
    i++;
    while (i < text.length) {
      const c = text[i];
      if (c === '"') return void i++;
      if (c < ' ') fail();
      if (c === '\\') {
        i++;
        if (text[i] === 'u') {
          if (!/^[0-9a-fA-F]{4}$/.test(text.slice(i + 1, i + 5))) fail();
          i += 5;
          continue;
        }
        if (!'"\\/bfnrt'.includes(text[i] ?? 'x')) fail();
      }
      i++;
    }
    fail();
  };
  const num = () => {
    const m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i));
    if (!m) fail();
    i += m![0].length;
  };
  const value = (): void => {
    ws();
    const c = text[i];
    if (c === '{') {
      i++;
      ws();
      if (text[i] === '}') return void i++;
      for (;;) {
        ws();
        if (text[i] !== '"') fail();
        str();
        ws();
        if (text[i] !== ':') fail();
        i++;
        value();
        ws();
        if (text[i] === ',') {
          i++;
          continue;
        }
        if (text[i] === '}') return void i++;
        fail();
      }
    }
    if (c === '[') {
      i++;
      ws();
      if (text[i] === ']') return void i++;
      for (;;) {
        value();
        ws();
        if (text[i] === ',') {
          i++;
          continue;
        }
        if (text[i] === ']') return void i++;
        fail();
      }
    }
    if (c === '"') return str();
    if (c === 't') return lit('true');
    if (c === 'f') return lit('false');
    if (c === 'n') return lit('null');
    if (c === '-' || (c >= '0' && c <= '9')) return num();
    fail();
  };
  try {
    value();
    ws();
    if (i < text.length) fail();
    return -1;
  } catch (at) {
    if (typeof at === 'number') return Math.min(at, text.length);
    throw at;
  }
}

/** Engines word their errors differently; use their position when they give one. */
function locate(text: string, message: string): Pick<JsonError, 'line' | 'column'> {
  const lc = /line (\d+) column (\d+)/i.exec(message);
  if (lc) return { line: Number(lc[1]), column: Number(lc[2]) };
  const pos = /position (\d+)/i.exec(message);
  if (pos) return lineCol(text, Number(pos[1]));
  const at = errorOffset(text);
  return at >= 0 ? lineCol(text, at) : {};
}

/** Shorter, friendlier wording than the engine's, without the position noise. */
function tidy(message: string): string {
  return message
    .replace(/^JSON\.parse:\s*/i, '')
    .replace(/\s*(at|in JSON at) position \d+.*$/i, '')
    .replace(/\s*at line \d+ column \d+ of the JSON data$/i, '')
    .replace(/, \.\.\.?"[\s\S]*" is not valid JSON$/, '')
    .replace(/, "[\s\S]*" is not valid JSON$/, '')
    .replace(/^./, (c) => c.toUpperCase());
}

export function parseJson(text: string): JsonResult {
  if (!text.trim()) return { ok: false, error: { message: 'Paste or type some JSON first.' } };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (e) {
    const message = (e as Error).message;
    return { ok: false, error: { message: tidy(message), ...locate(text, message) } };
  }
}

export function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(value as object).sort((a, b) => a.localeCompare(b))) out[k] = sortKeys((value as Record<string, unknown>)[k]);
    return out;
  }
  return value;
}

export function formatJson(value: unknown, indent: Indent, sort = false): string {
  return JSON.stringify(sort ? sortKeys(value) : value, null, indent === 'tab' ? '\t' : indent);
}

export function minifyJson(value: unknown, sort = false): string {
  return JSON.stringify(sort ? sortKeys(value) : value);
}

/** A short summary of what was parsed, for the status line. */
export function describeJson(value: unknown): string {
  let keys = 0;
  let depth = 0;
  const walk = (v: unknown, d: number) => {
    depth = Math.max(depth, d);
    if (Array.isArray(v)) v.forEach((x) => walk(x, d + 1));
    else if (v && typeof v === 'object') {
      for (const [, x] of Object.entries(v)) {
        keys++;
        walk(x, d + 1);
      }
    }
  };
  walk(value, 0);
  const kind = Array.isArray(value) ? `array of ${value.length}` : value === null ? 'null' : typeof value === 'object' ? 'object' : typeof value;
  return `Valid JSON · ${kind} · ${keys} ${keys === 1 ? 'key' : 'keys'} · ${depth} ${depth === 1 ? 'level' : 'levels'} deep`;
}
