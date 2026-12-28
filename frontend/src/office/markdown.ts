// Markdown to HTML for the markdown editor. markdown-it (MIT) with raw HTML turned
// off, so anything typed as HTML is shown as text, and its link check, which
// refuses javascript:, vbscript: and file: links. Safe to put in the page.

import MarkdownIt from 'markdown-it';

export interface RenderOptions {
  /** Turn a single line break into <br> (GitHub comments do this; the Markdown standard doesn't). */
  breaks?: boolean;
  /** Links open in a new tab, with rel="noopener noreferrer nofollow". On by default, as in the editor's preview. */
  newTab?: boolean;
}

const engines = new Map<string, MarkdownIt>();

function engine({ breaks = false, newTab = true }: RenderOptions = {}): MarkdownIt {
  const key = `${breaks}|${newTab}`;
  const cached = engines.get(key);
  if (cached) return cached;
  const md = new MarkdownIt({ html: false, linkify: true, typographer: false, breaks });
  engines.set(key, md);
  // Task lists: "- [ ] todo" and "- [x] done" become checkboxes.
  md.core.ruler.after('inline', 'task-lists', (state) => {
    const tokens = state.tokens;
    for (let i = 2; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.type !== 'inline' || tokens[i - 1].type !== 'paragraph_open' || tokens[i - 2].type !== 'list_item_open') continue;
      const m = /^\[([ xX])\]\s+/.exec(t.content);
      const first = t.children?.[0];
      if (!m || !first || first.type !== 'text' || !first.content.startsWith(m[0])) continue;
      first.content = first.content.slice(m[0].length);
      const box = new state.Token('html_inline', '', 0);
      box.content = `<input type="checkbox" disabled${m[1] === ' ' ? '' : ' checked'}> `;
      t.children!.unshift(box);
      tokens[i - 2].attrJoin('class', 'task');
    }
  });
  // Links open in a new tab and don't pass on where they came from.
  if (!newTab) return md;
  const render = md.renderer.rules.link_open ?? ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const href = tokens[idx].attrGet('href') ?? '';
    if (!href.startsWith('#')) {
      tokens[idx].attrSet('target', '_blank');
      tokens[idx].attrSet('rel', 'noopener noreferrer nofollow');
    }
    return render(tokens, idx, options, env, self);
  };
  return md;
}

export function renderMarkdown(src: string, options?: RenderOptions): string {
  return engine(options).render(src);
}

/** The first heading, or the first line, as a title for downloads. */
export function markdownTitle(src: string): string {
  const h = /^#{1,6}\s+(.+?)\s*#*\s*$/m.exec(src);
  const line = h?.[1] ?? src.split('\n').find((l) => l.trim()) ?? '';
  return line.replace(/[*_`[\]#>]/g, '').trim().slice(0, 80);
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A standalone HTML file with simple, readable styles. */
export function htmlDocument(src: string, options?: RenderOptions): string {
  const title = markdownTitle(src) || 'Document';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
body { max-width: 720px; margin: 40px auto; padding: 0 20px; font: 16px/1.65 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #222; }
h1, h2, h3 { line-height: 1.25; margin: 1.6em 0 0.6em; } h1 { font-size: 2em; } h2 { font-size: 1.5em; border-bottom: 1px solid #eee; padding-bottom: 0.2em; }
a { color: #2383e2; } img { max-width: 100%; }
code { font: 0.9em ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: #f4f4f2; padding: 0.1em 0.3em; border-radius: 4px; }
pre { background: #f4f4f2; padding: 12px 14px; border-radius: 6px; overflow-x: auto; } pre code { background: none; padding: 0; }
blockquote { margin: 1em 0; padding: 0 1em; color: #666; border-left: 3px solid #ddd; }
table { border-collapse: collapse; } th, td { border: 1px solid #ddd; padding: 6px 10px; } th { background: #f7f7f5; }
hr { border: 0; border-top: 1px solid #ddd; } li.task { list-style: none; } li.task input { margin: 0 0.4em 0 -1.3em; }
</style>
</head>
<body>
${renderMarkdown(src, options)}</body>
</html>
`;
}

/** Wraps the selection (or inserts a placeholder) for the toolbar buttons. */
export function surround(text: string, start: number, end: number, before: string, after = before, placeholder = 'text'): { text: string; start: number; end: number } {
  const sel = text.slice(start, end) || placeholder;
  const out = text.slice(0, start) + before + sel + after + text.slice(end);
  return { text: out, start: start + before.length, end: start + before.length + sel.length };
}

/** Adds a prefix ("# ", "- ", "> ", "1. ") to every line the selection touches; removes it when all have it. */
export function prefixLines(text: string, start: number, end: number, prefix: string): { text: string; start: number; end: number } {
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  let lineEnd = text.indexOf('\n', Math.max(end - (end > start && text[end - 1] === '\n' ? 1 : 0), start));
  if (lineEnd < 0) lineEnd = text.length;
  const lines = text.slice(lineStart, lineEnd).split('\n');
  const all = lines.every((l) => l.startsWith(prefix));
  const numbered = prefix === '1. ';
  const next = lines.map((l, i) => (all ? l.slice(prefix.length) : (numbered ? `${i + 1}. ` : prefix) + l.replace(/^(#{1,6} |[-*] |> |\d+\. )/, '')));
  const block = next.join('\n');
  return { text: text.slice(0, lineStart) + block + text.slice(lineEnd), start: lineStart, end: lineStart + block.length };
}
