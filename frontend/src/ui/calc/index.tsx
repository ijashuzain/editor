// The calculator pages. Loaded lazily from main.tsx, and each calculator loads
// its own code.

import { Suspense, lazy } from 'react';
import type { ToolPageData } from '../../seo/pages';
import { loadingNote } from '../routes';
import './calc.css';

const Gst = lazy(() => import('./Gst'));
const Emi = lazy(() => import('./Emi'));
const Percentage = lazy(() => import('./Percentage'));
const Age = lazy(() => import('./Age'));
const DateDiff = lazy(() => import('./DateDiff'));
const Discount = lazy(() => import('./Discount'));
const Sip = lazy(() => import('./Sip'));
const Fd = lazy(() => import('./Fd'));
const Rd = lazy(() => import('./Rd'));
const Ppf = lazy(() => import('./Ppf'));
const Compound = lazy(() => import('./Compound'));

function pick(page: ToolPageData) {
  switch (page.calc) {
    case 'gst':
      return <Gst />;
    case 'emi':
      return <Emi />;
    case 'percent':
      return <Percentage />;
    case 'age':
      return <Age />;
    case 'dates':
      return <DateDiff />;
    case 'discount':
      return <Discount />;
    case 'sip':
      return <Sip />;
    case 'fd':
      return <Fd />;
    case 'rd':
      return <Rd />;
    case 'ppf':
      return <Ppf />;
    case 'compound':
      return <Compound />;
    default:
      return null;
  }
}

export default function CalcToolView({ page }: { page: ToolPageData }) {
  return <Suspense fallback={loadingNote}>{pick(page)}</Suspense>;
}
