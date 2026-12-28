// Everything for the text tool pages. Loaded lazily from main.tsx, so other pages
// never download this code or its styles.

import { Suspense, lazy } from 'react';
import './text.css';
import type { ToolPageData } from '../../seo/pages';
import { CaseConverter, FindReplace, LoremIpsum, TextCompare, WordCounter } from './tools';
import { RemoveDuplicates, RemoveLineBreaks, SortLines } from './lines';
import { loadingNote } from '../routes';

// markdown-it and Turndown are only downloaded on their own pages.
const MarkdownToHtml = lazy(() => import('./Markdown').then((m) => ({ default: m.MarkdownToHtml })));
const HtmlToMarkdown = lazy(() => import('./Markdown').then((m) => ({ default: m.HtmlToMarkdown })));

export default function TextToolView({ page }: { page: ToolPageData }) {
  switch (page.text) {
    case 'count':
      return <WordCounter />;
    case 'case':
      return <CaseConverter />;
    case 'compare':
      return <TextCompare />;
    case 'lorem':
      return <LoremIpsum />;
    case 'replace':
      return <FindReplace />;
    case 'dedupe':
      return <RemoveDuplicates />;
    case 'sort':
      return <SortLines />;
    case 'breaks':
      return <RemoveLineBreaks />;
    case 'md2html':
      return (
        <Suspense fallback={loadingNote}>
          <MarkdownToHtml />
        </Suspense>
      );
    case 'html2md':
      return (
        <Suspense fallback={loadingNote}>
          <HtmlToMarkdown />
        </Suspense>
      );
    default:
      return null;
  }
}
