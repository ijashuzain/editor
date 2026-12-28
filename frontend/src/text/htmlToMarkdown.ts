// HTML to Markdown with Turndown (MIT) and its GitHub Flavored Markdown plugin
// (tables, strikethrough, task lists). The HTML is read by the browser's parser
// into a document that is never shown, so scripts in it don't run; script, style
// and other non-content tags are dropped from the result.

import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';

export interface HtmlToMarkdownOptions {
  /** "# Title" (atx) or a title underlined with === and --- (setext, h1 and h2 only). */
  headings: 'atx' | 'setext';
  /** "- item" or "* item". */
  bullet: '-' | '*';
  /** Fenced ``` code blocks, or blocks indented by four spaces. */
  codeBlocks: 'fenced' | 'indented';
  /** Links written inline [text](url), or as [text][1] with the addresses listed at the end. */
  links: 'inline' | 'referenced';
}

export const DEFAULT_OPTIONS: HtmlToMarkdownOptions = { headings: 'atx', bullet: '-', codeBlocks: 'fenced', links: 'inline' };

/** Tags left out entirely, with what is inside them. */
export const DROPPED_TAGS = ['script', 'style', 'noscript', 'template', 'iframe', 'object', 'embed', 'head', 'title', 'meta', 'link', 'form', 'button', 'select', 'textarea', 'svg', 'canvas'] as const;

const services = new Map<string, TurndownService>();

function service(o: HtmlToMarkdownOptions): TurndownService {
  const key = JSON.stringify(o);
  const cached = services.get(key);
  if (cached) return cached;
  const td = new TurndownService({
    headingStyle: o.headings,
    bulletListMarker: o.bullet,
    codeBlockStyle: o.codeBlocks,
    linkStyle: o.links === 'inline' ? 'inlined' : 'referenced',
    linkReferenceStyle: 'full',
    hr: '---',
    emDelimiter: '*',
    strongDelimiter: '**',
    fence: '```',
  });
  td.use(gfm);
  td.remove([...DROPPED_TAGS] as unknown as TurndownService.Filter);
  // Links to scripts would do nothing useful in Markdown; keep their text only.
  td.addRule('unsafe-links', {
    filter: (node) => node.nodeName === 'A' && /^\s*(javascript|vbscript|data):/i.test(node.getAttribute('href') ?? ''),
    replacement: (content) => content,
  });
  // "- item" with one space, as most people write it (Turndown's default is three).
  td.addRule('list-item', {
    filter: 'li',
    replacement: (content, node, options) => {
      const li = node as HTMLElement;
      const parent = li.parentNode as HTMLElement | null;
      let prefix = `${options.bulletListMarker} `;
      if (parent?.nodeName === 'OL') {
        const start = Number(parent.getAttribute('start') ?? 1);
        prefix = `${(Number.isFinite(start) ? start : 1) + Array.prototype.indexOf.call(parent.children, li)}. `;
      }
      const body = content.replace(/^\n+/, '').replace(/\n+$/, '\n').replace(/\n/gm, `\n${' '.repeat(prefix.length)}`);
      return prefix + body + (li.nextSibling && !/\n$/.test(body) ? '\n' : '');
    },
  });
  services.set(key, td);
  return td;
}

export type HtmlToMarkdownResult = { ok: true; markdown: string } | { ok: false; error: string };

export function htmlToMarkdown(html: string, options: HtmlToMarkdownOptions = DEFAULT_OPTIONS): HtmlToMarkdownResult {
  if (!html.trim()) return { ok: true, markdown: '' };
  try {
    // Parse it ourselves so a whole page (with <html> and <head>) works as well as a snippet.
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const markdown = service(options).turndown(doc.body ?? doc.documentElement);
    // Keep the first line's indent: an indented code block starts with four spaces.
    const tidy = markdown.replace(/\n{3,}/g, '\n\n').replace(/^\n+/, '').replace(/\s+$/, '');
    return { ok: true, markdown: tidy ? tidy + '\n' : '' };
  } catch (e) {
    return { ok: false, error: (e as Error).message || 'This HTML could not be read.' };
  }
}
