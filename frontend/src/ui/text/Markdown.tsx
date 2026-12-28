// Markdown to HTML and HTML to Markdown. Loaded lazily by index.tsx, so markdown-it
// and Turndown are only downloaded on these two pages.

import { useDeferredValue, useMemo, useState } from 'react';
import { renderMarkdown, htmlDocument } from '../../office/markdown';
import { DEFAULT_OPTIONS, htmlToMarkdown } from '../../text/htmlToMarkdown';
import type { HtmlToMarkdownOptions } from '../../text/htmlToMarkdown';
import { Bar, Check, Choice, ClearButton, CopyButton, DownloadButton, OpenButton, TextBox, useStoredText } from './common';

const fmt = (n: number) => n.toLocaleString();

/* ---------- Markdown to HTML ---------- */

const MD_SAMPLE = `# Release notes

Version **2.0** adds *dark mode* and [keyboard shortcuts](https://editor.is-live.dev).

- Faster start
- [x] Tables
- [ ] Comments

| Plan | Price |
| --- | --- |
| Free | $0 |
`;

export function MarkdownToHtml() {
  const [text, setText] = useStoredText('md2html');
  const [breaks, setBreaks] = useState(false);
  const [newTab, setNewTab] = useState(false);
  const [page, setPage] = useState(false);
  const [view, setView] = useState<'code' | 'preview'>('code');
  const input = useDeferredValue(text);
  const body = useMemo(() => (input.trim() ? renderMarkdown(input, { breaks, newTab }) : ''), [input, breaks, newTab]);
  const html = useMemo(() => (body && page ? htmlDocument(input, { breaks, newTab }) : body), [body, page, input, breaks, newTab]);
  return (
    <div className="txt">
      <TextBox label="Markdown" value={text} onChange={setText} placeholder="Paste or type Markdown" rows={12} mono />
      <Bar>
        <button className="btn" onClick={() => setText(MD_SAMPLE)}>
          Try an example
        </button>
        <span className="grow" />
        <OpenButton onText={setText} />
        <ClearButton disabled={!text} onClear={() => setText('')} />
      </Bar>
      <div className="txt-opts">
        <Check checked={breaks} onChange={setBreaks}>
          Line breaks as &lt;br&gt;
        </Check>
        <Check checked={newTab} onChange={setNewTab}>
          Links open in a new tab
        </Check>
        <Check checked={page} onChange={setPage}>
          Full HTML page
        </Check>
      </div>
      <Choice
        label="Show"
        value={view}
        options={[
          { id: 'code', label: 'HTML code' },
          { id: 'preview', label: 'Preview' },
        ]}
        onChange={setView}
      />
      {view === 'code' ? (
        <TextBox label="HTML" hideLabel value={html} readOnly rows={12} mono />
      ) : (
        // Safe to show: raw HTML typed in the Markdown is escaped, and javascript: links are refused.
        <div className="txt-preview txt-md" aria-label="Preview" dangerouslySetInnerHTML={{ __html: body || '<p class="txt-empty">The formatted text shows here.</p>' }} />
      )}
      <Bar>
        <span className="txt-meta">{html ? `${fmt(html.length)} characters of HTML` : ' '}</span>
        <span className="grow" />
        <DownloadButton text={html} name={page ? 'page.html' : 'markdown.html'} type="text/html" />
        <CopyButton text={html} primary label="Copy HTML" />
      </Bar>
    </div>
  );
}

/* ---------- HTML to Markdown ---------- */

const HTML_SAMPLE = `<h1>Release notes</h1>
<p>Version <strong>2.0</strong> adds <em>dark mode</em> and <a href="https://editor.is-live.dev">keyboard shortcuts</a>.</p>
<ul>
  <li>Faster start</li>
  <li><del>Old menu</del> removed</li>
</ul>
<table>
  <thead><tr><th>Plan</th><th>Price</th></tr></thead>
  <tbody><tr><td>Free</td><td>$0</td></tr></tbody>
</table>
<pre><code>npm run build</code></pre>
`;

export function HtmlToMarkdown() {
  const [text, setText] = useStoredText('html2md');
  const [o, setO] = useState<HtmlToMarkdownOptions>(DEFAULT_OPTIONS);
  const input = useDeferredValue(text);
  const result = useMemo(() => htmlToMarkdown(input, o), [input, o]);
  const markdown = result.ok ? result.markdown : '';
  const set = <K extends keyof HtmlToMarkdownOptions>(k: K) => (v: HtmlToMarkdownOptions[K]) => setO((cur) => ({ ...cur, [k]: v }));
  return (
    <div className="txt">
      <TextBox label="HTML" value={text} onChange={setText} placeholder="Paste HTML, a whole page or just a part of one" rows={12} mono />
      <Bar>
        <button className="btn" onClick={() => setText(HTML_SAMPLE)}>
          Try an example
        </button>
        <span className="grow" />
        <OpenButton onText={setText} />
        <ClearButton disabled={!text} onClear={() => setText('')} />
      </Bar>
      <div className="txt-opts">
        <Choice label="Headings" value={o.headings} options={[{ id: 'atx', label: '# Heading' }, { id: 'setext', label: 'Underlined' }]} onChange={set('headings')} />
        <Choice label="Bullets" value={o.bullet} options={[{ id: '-', label: '- item' }, { id: '*', label: '* item' }]} onChange={set('bullet')} />
        <Choice label="Code blocks" value={o.codeBlocks} options={[{ id: 'fenced', label: '``` fenced' }, { id: 'indented', label: 'Indented' }]} onChange={set('codeBlocks')} />
        <Choice label="Links" value={o.links} options={[{ id: 'inline', label: 'Inline links' }, { id: 'referenced', label: 'Links at the end' }]} onChange={set('links')} />
      </div>
      <TextBox label="Markdown" value={markdown} readOnly rows={12} mono />
      <Bar>
        <span className={`txt-meta${result.ok ? '' : ' txt-error'}`} aria-live="polite">
          {result.ok ? (markdown ? `${fmt(markdown.split('\n').length)} lines of Markdown` : ' ') : `This HTML could not be converted: ${result.error}`}
        </span>
        <span className="grow" />
        <DownloadButton text={markdown} name="converted.md" type="text/markdown" />
        <CopyButton text={markdown} primary label="Copy Markdown" />
      </Bar>
    </div>
  );
}
