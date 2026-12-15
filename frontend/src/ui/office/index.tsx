// The office tool pages. Loaded lazily from main.tsx, and each tool loads its
// own code, so the CSV viewer never downloads the PDF writer and so on.

import { Suspense, lazy } from 'react';
import type { ToolPageData } from '../../seo/pages';
import { loadingNote } from '../routes';
import './office.css';

const InvoiceMaker = lazy(() => import('./Invoice'));
const ResumeBuilder = lazy(() => import('./Resume'));
const CsvViewer = lazy(() => import('./CsvViewer'));
const ExcelToCsv = lazy(() => import('./ExcelToCsv'));
const MarkdownEditor = lazy(() => import('./Markdown'));

function pick(page: ToolPageData) {
  switch (page.office) {
    case 'invoice':
      return <InvoiceMaker />;
    case 'resume':
      return <ResumeBuilder />;
    case 'csv':
      return <CsvViewer />;
    case 'excel':
      return <ExcelToCsv />;
    case 'markdown':
      return <MarkdownEditor />;
    default:
      return null;
  }
}

export default function OfficeToolView({ page }: { page: ToolPageData }) {
  return <Suspense fallback={loadingNote}>{pick(page)}</Suspense>;
}
