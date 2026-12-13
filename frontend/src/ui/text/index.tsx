// Everything for the text tool pages. Loaded lazily from main.tsx, so other pages
// never download this code or its styles.

import './text.css';
import type { ToolPageData } from '../../seo/pages';
import { CaseConverter, FindReplace, LoremIpsum, TextCompare, WordCounter } from './tools';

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
    default:
      return null;
  }
}
