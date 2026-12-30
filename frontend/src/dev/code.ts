// Code beautifier and minifiers for HTML, CSS and JavaScript. The heavy lifting
// is done by libraries that are loaded only on the page that needs them:
// js-beautify (MIT) for formatting, csso (MIT) for CSS and terser (BSD-2-Clause)
// for JavaScript. Everything runs in the browser.

export type CodeLang = 'html' | 'css' | 'js';

export const LANGS: { id: CodeLang; label: string }[] = [
  { id: 'html', label: 'HTML' },
  { id: 'css', label: 'CSS' },
  { id: 'js', label: 'JavaScript' },
];

export const langLabel = (l: CodeLang) => LANGS.find((x) => x.id === l)!.label;

/** Guesses whether text is HTML, CSS or JavaScript, for the Auto setting. */
export function detectLang(text: string): CodeLang {
  const s = text.replace(/^\uFEFF/, '').trim();
  if (!s) return 'html';
  if (s.startsWith('<!--') || /^<!doctype\b/i.test(s) || /^<[a-z][\w-]*[\s>/]/i.test(s)) return 'html';
  // JavaScript keywords, arrows and calls are a strong sign.
  const js = /\b(function|const|let|var|return|import|export|class|if|for|while|=>|console\.|document\.|window\.)\b|=>|\)\s*;|^\s*\/\/|\bnew\s+[A-Z]/m.test(s);
  // CSS: selectors followed by declaration blocks, or at-rules.
  const css = /^\s*(@(media|import|font-face|keyframes|supports|layer|charset)\b|[.#:\w\-[\]*>+~,\s="'()]+\{\s*[\w-]+\s*:[^;{}]+;?)/m.test(s) && !/\bfunction\b|=>/.test(s);
  if (css && !js) return 'css';
  if (/^[.#@:]/.test(s) && !js) return 'css';
  return 'js';
}

export interface BeautifyOptions {
  indent: 2 | 4 | 'tab';
  /** Keep up to this many blank lines in a row from the original (0 removes them). */
  blankLines: number;
  /** Wrap lines longer than this; 0 leaves them. */
  wrap: number;
  /** JavaScript only: put the opening brace on its own line. */
  braceOnNewLine: boolean;
}

export const DEFAULT_BEAUTIFY: BeautifyOptions = { indent: 2, blankLines: 1, wrap: 0, braceOnNewLine: false };

interface Beautifier {
  js: (src: string, o: Record<string, unknown>) => string;
  css: (src: string, o: Record<string, unknown>) => string;
  html: (src: string, o: Record<string, unknown>) => string;
}

let beautifier: Promise<Beautifier> | null = null;
function loadBeautifier(): Promise<Beautifier> {
  beautifier ??= import('js-beautify').then((m) => ((m as unknown as { default?: Beautifier }).default ?? (m as unknown as Beautifier)));
  return beautifier;
}

export async function beautify(src: string, lang: CodeLang, o: BeautifyOptions = DEFAULT_BEAUTIFY): Promise<string> {
  const b = await loadBeautifier();
  const opts: Record<string, unknown> = {
    indent_size: o.indent === 'tab' ? 1 : o.indent,
    indent_char: o.indent === 'tab' ? '\t' : ' ',
    indent_with_tabs: o.indent === 'tab',
    preserve_newlines: o.blankLines > 0,
    // js-beautify counts line breaks, so one blank line is two breaks.
    max_preserve_newlines: o.blankLines + 1,
    wrap_line_length: o.wrap,
    end_with_newline: false,
    brace_style: o.braceOnNewLine ? 'expand' : 'collapse',
  };
  if (lang === 'css') return b.css(src, { ...opts, newline_between_rules: true });
  if (lang === 'html') return b.html(src, { ...opts, indent_inner_html: false, wrap_attributes: 'auto', extra_liners: [] });
  return b.js(src, opts);
}

export interface CssMinifyOptions {
  /** Merge and move rules to make the file smaller (csso's restructure). */
  restructure: boolean;
  /** Keep /*! ... *\/ comments, which usually carry a licence. */
  keepLicense: boolean;
}

type CssoMinify = (css: string, o: Record<string, unknown>) => { css: string };
interface CssParseError {
  message: string;
  rawMessage?: string;
  line?: number;
  column?: number;
}
type CssoParse = (css: string, o: { positions: boolean; onParseError: (e: CssParseError) => void }) => unknown;
let csso: Promise<{ minify: CssoMinify; parse: CssoParse }> | null = null;

/**
 * Minifies CSS with csso. csso quietly drops rules it can't read, so the CSS is
 * read first and the first problem is reported instead of a shorter, broken file.
 */
export async function minifyCss(src: string, o: CssMinifyOptions): Promise<string> {
  csso ??= Promise.all([import('csso'), import('csso/syntax')]).then(([m, syn]) => ({
    minify: m.minify as unknown as CssoMinify,
    parse: (syn as { parse: CssoParse }).parse,
  }));
  const { minify, parse } = await csso;
  let first: CssParseError | null = null;
  parse(src, { positions: true, onParseError: (e) => (first ??= e) });
  if (first) {
    const e = first as CssParseError;
    throw new CodeError(cssMessage(e.rawMessage ?? e.message), e.line, e.column);
  }
  return minify(src, { restructure: o.restructure, comments: o.keepLicense ? 'exclamation' : false }).css;
}

/** css-tree's messages, said plainly. */
export function cssMessage(raw: string): string {
  const m = raw.trim();
  const plain: Record<string, string> = {
    'Colon is expected': 'a colon (:) is missing',
    'Semicolon is expected': 'a semicolon (;) is missing',
    '"{" is expected': 'an opening brace ({) is missing',
    '"}" is expected': 'a closing brace (}) is missing',
    '")" is expected': 'a closing bracket ()) is missing',
    'Identifier is expected': 'a property or selector name was expected',
    'Selector is expected': 'a selector was expected',
  };
  return `This CSS has an error: ${plain[m] ?? m.charAt(0).toLowerCase() + m.slice(1)}`;
}

export interface JsMinifyOptions {
  /** Shorten local variable and function names. */
  mangle: boolean;
  /** Rewrite code into shorter forms and drop code that never runs. */
  compress: boolean;
  /** Keep comments with @license, @preserve or /*! . */
  keepLicense: boolean;
  /** Treat the code as an ES module: strict mode, and top-level names can be shortened too. */
  module: boolean;
}

export const DEFAULT_JS_MINIFY: JsMinifyOptions = { mangle: true, compress: true, keepLicense: true, module: false };

export class CodeError extends Error {
  constructor(
    message: string,
    readonly line?: number,
    readonly col?: number,
  ) {
    super(message);
  }
}

type TerserMinify = (code: string, o: Record<string, unknown>) => Promise<{ code?: string }>;
let terser: Promise<TerserMinify> | null = null;

export async function minifyJs(src: string, o: JsMinifyOptions): Promise<string> {
  terser ??= import('terser').then((m) => m.minify as unknown as TerserMinify);
  const minify = await terser;
  try {
    const out = await minify(src, {
      compress: o.compress ? { passes: 2 } : false,
      mangle: o.mangle,
      module: o.module,
      ecma: 2020,
      format: { comments: o.keepLicense ? 'some' : false },
    });
    return out.code ?? '';
  } catch (e) {
    const err = e as { message?: string; line?: number; col?: number };
    // terser counts columns from 0; editors count from 1.
    throw new CodeError(String(err.message ?? 'This code could not be read'), err.line, typeof err.col === 'number' ? err.col + 1 : undefined);
  }
}

/** Size in bytes as saved to a file (UTF-8). */
export const byteSize = (s: string) => new TextEncoder().encode(s).length;

/** How much smaller, as a whole percent; 0 when it did not shrink. */
export function saving(before: string, after: string): { before: number; after: number; percent: number } {
  const b = byteSize(before);
  const a = byteSize(after);
  return { before: b, after: a, percent: b > 0 && a < b ? Math.round(((b - a) / b) * 100) : 0 };
}

export const HTML_SAMPLE =
  '<!doctype html><html><head><meta charset="utf-8"><title>My page</title><link rel="stylesheet" href="style.css"></head><body><header class="top"><h1>Hello</h1><nav><a href="/">Home</a><a href="/about">About</a></nav></header><main><p>Some <strong>text</strong> here.</p><ul><li>One</li><li>Two</li></ul></main><script>document.querySelector("h1").addEventListener("click",function(){alert("Hi")})</script></body></html>';

export const CSS_SAMPLE = `/*! theme v1.2 | MIT */
.card {
  padding: 16px 16px 16px 16px;
  margin: 0px;
  color: #ff0000;
  background-color: #ffffff;
}

.card .title { font-weight: bold; color: #ff0000; }

/* buttons */
.button { color: #ff0000; border-radius: 8px; }
.button:hover { color: #cc0000; }

@media (max-width: 600px) {
  .card { padding: 8px; }
}
`;

export const JS_SAMPLE = `/*! counter.js v1.0 | MIT */
// Counts clicks on a button and shows the total.
function createCounter(buttonElement, outputElement) {
  let totalClicks = 0;
  const debugMode = false;

  function updateOutput() {
    if (debugMode) {
      console.log('clicks', totalClicks);
    }
    outputElement.textContent = 'Clicked ' + totalClicks + ' times';
  }

  buttonElement.addEventListener('click', function () {
    totalClicks = totalClicks + 1;
    updateOutput();
  });

  return { reset: function () { totalClicks = 0; updateOutput(); } };
}
`;

export const UGLY_JS_SAMPLE =
  "function greet(n){if(!n){return 'Hello, stranger'}const parts=['Hello',n];return parts.join(', ')+'!'}const people=['Asha','Ben'];for(const p of people){console.log(greet(p))}";
