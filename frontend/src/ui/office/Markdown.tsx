// Markdown editor: write on the left, see it formatted on the right. Saved in
// this browser; download as .md or .html, copy the HTML, or print it.

import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Bold, Code, Copy, Download, FileCode, FolderOpen, Heading2, Italic, Link2, List, ListChecks, ListOrdered, Printer, Quote, Trash2 } from 'lucide-react';
import { Privacy, Seg } from '../image/Shell';
import { pickFile } from '../../actions';
import { htmlDocument, markdownTitle, prefixLines, renderMarkdown, surround } from '../../office/markdown';
import { loadText, saveText } from '../../office/storage';
import { SavedNote, download, toast, usePrint } from './common';

const STARTER = `# Welcome to the Markdown editor

Write on the left and the formatted page shows on the right. Your text is **saved in this browser** as you type.

## What you can use

- **Bold**, *italic*, \`code\` and [links](https://editor.is-live.dev)
- Lists, numbered lists and quotes
- [x] Task lists
- [ ] Tables, like this one:

| Tool | What it does |
| --- | --- |
| Download .md | Saves the text as a Markdown file |
| Download .html | Saves a web page you can open anywhere |

> Tip: select some text and press Ctrl+B or Ctrl+I.
`;

type View = 'split' | 'write' | 'preview';

export default function MarkdownEditor() {
  const [text, setText] = useState(() => loadText('markdown', STARTER));
  const [view, setView] = useState<View>(() => (typeof window !== 'undefined' && window.innerWidth < 760 ? 'write' : 'split'));
  const [saveFailed, setSaveFailed] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const pendingSel = useRef<[number, number] | null>(null);
  const { print, portal } = usePrint('a4');

  useEffect(() => {
    const t = setTimeout(() => setSaveFailed(!saveText('markdown', text)), 400);
    return () => clearTimeout(t);
  }, [text]);

  // Put the selection back after a toolbar edit re-renders the text.
  useEffect(() => {
    const sel = pendingSel.current;
    if (sel && area.current) {
      area.current.focus();
      area.current.setSelectionRange(sel[0], sel[1]);
      pendingSel.current = null;
    }
  }, [text]);

  const html = useMemo(() => (view === 'write' ? '' : renderMarkdown(text)), [text, view]);
  const words = useMemo(() => (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length, [text]);
  const title = markdownTitle(text) || 'document';
  const fileBase = title.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60) || 'document';

  const apply = (edit: (t: string, s: number, e: number) => { text: string; start: number; end: number }) => {
    const el = area.current;
    if (!el) return;
    const r = edit(text, el.selectionStart, el.selectionEnd);
    pendingSel.current = [r.start, r.end];
    setText(r.text);
  };

  const tools = [
    { label: 'Bold (Ctrl+B)', icon: Bold, run: () => apply((t, s, e) => surround(t, s, e, '**')) },
    { label: 'Italic (Ctrl+I)', icon: Italic, run: () => apply((t, s, e) => surround(t, s, e, '*')) },
    { label: 'Heading', icon: Heading2, run: () => apply((t, s, e) => prefixLines(t, s, e, '## ')) },
    { label: 'Link (Ctrl+K)', icon: Link2, run: () => apply((t, s, e) => surround(t, s, e, '[', '](https://)', 'link text')) },
    { label: 'Code', icon: Code, run: () => apply((t, s, e) => (t.slice(s, e).includes('\n') ? surround(t, s, e, '```\n', '\n```', 'code') : surround(t, s, e, '`', '`', 'code'))) },
    { label: 'Quote', icon: Quote, run: () => apply((t, s, e) => prefixLines(t, s, e, '> ')) },
    { label: 'Bulleted list', icon: List, run: () => apply((t, s, e) => prefixLines(t, s, e, '- ')) },
    { label: 'Numbered list', icon: ListOrdered, run: () => apply((t, s, e) => prefixLines(t, s, e, '1. ')) },
    { label: 'Task list', icon: ListChecks, run: () => apply((t, s, e) => prefixLines(t, s, e, '- [ ] ')) },
  ];

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
    const k = e.key.toLowerCase();
    const tool = k === 'b' ? tools[0] : k === 'i' ? tools[1] : k === 'k' ? tools[3] : null;
    if (tool) {
      e.preventDefault();
      tool.run();
    }
  };

  const open = async () => {
    const [file] = await pickFile('.md,.markdown,.txt,text/markdown,text/plain');
    if (!file) return;
    if (text.trim() && text !== STARTER && !confirm(`Replace what you have with ${file.name}?`)) return;
    setText(await file.text());
  };

  const copyHtml = async () => {
    try {
      await navigator.clipboard.writeText(renderMarkdown(text));
      toast('HTML copied.', 'ok');
    } catch {
      toast('This browser didn’t allow copying. Download the .html file instead.', 'error');
    }
  };

  const preview = <div className="md-body" dangerouslySetInnerHTML={{ __html: html }} />;

  return (
    <div className="off wide">
      <div className="off-bar">
        <Seg
          label="View"
          value={view}
          onChange={setView}
          options={[
            { id: 'write', label: 'Write' },
            { id: 'split', label: 'Side by side' },
            { id: 'preview', label: 'Preview' },
          ]}
        />
        <span className="grow" />
        <button className="btn outline" onClick={() => download(`${fileBase}.md`, text, 'text/markdown;charset=utf-8')} disabled={!text.trim()}>
          <Download size={15} strokeWidth={1.5} /> .md
        </button>
        <button className="btn outline" onClick={() => download(`${fileBase}.html`, htmlDocument(text), 'text/html;charset=utf-8')} disabled={!text.trim()}>
          <FileCode size={15} strokeWidth={1.5} /> .html
        </button>
        <button className="btn" onClick={copyHtml} disabled={!text.trim()}>
          <Copy size={15} strokeWidth={1.5} /> Copy HTML
        </button>
        <button className="btn" onClick={() => print(<article className="sheet md-sheet a4"><div className="md-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(text) }} /></article>)} disabled={!text.trim()}>
          <Printer size={15} strokeWidth={1.5} /> Print
        </button>
        <button className="btn" onClick={open}>
          <FolderOpen size={15} strokeWidth={1.5} /> Open
        </button>
        <button className="btn danger" onClick={() => confirm('Clear the editor?') && setText('')} disabled={!text}>
          <Trash2 size={15} strokeWidth={1.5} /> Clear
        </button>
      </div>

      <div className={`md-panes ${view}`}>
        {view !== 'preview' && (
          <div className="md-write">
            <div className="md-tools" role="toolbar" aria-label="Formatting">
              {tools.map((t) => (
                <button key={t.label} className="btn icon" title={t.label} aria-label={t.label} onMouseDown={(e) => e.preventDefault()} onClick={t.run}>
                  <t.icon size={15} strokeWidth={1.75} />
                </button>
              ))}
            </div>
            <textarea
              ref={area}
              className="md-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKey}
              spellCheck
              placeholder="Start writing Markdown…"
              aria-label="Markdown text"
            />
          </div>
        )}
        {view !== 'write' && <div className="md-preview">{text.trim() ? preview : <p className="muted">The formatted page shows here.</p>}</div>}
      </div>
      <p className="muted small">
        {words.toLocaleString()} {words === 1 ? 'word' : 'words'} · {text.length.toLocaleString()} characters
      </p>
      <SavedNote failed={saveFailed} />
      <Privacy>Your text stays on this device. Raw HTML in the text is shown as text, not run.</Privacy>
      {portal}
    </div>
  );
}
