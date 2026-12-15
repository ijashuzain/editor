// The web and SEO tool pages: meta tags, text favicon, slugs and post length.
// Loaded lazily from main.tsx, and each tool loads its own code. They share the
// developer tools' controls and styles, plus a few of their own.

import { Suspense, lazy } from 'react';
import type { ToolPageData } from '../../seo/pages';
import { loadingNote } from '../routes';
import '../dev/dev.css';
import './web.css';

const MetaTagTool = lazy(() => import('./MetaTags'));
const TextFaviconTool = lazy(() => import('./TextFavicon'));
const SlugTool = lazy(() => import('./Slug'));
const SocialCounter = lazy(() => import('./SocialCounter'));

function pick(page: ToolPageData) {
  switch (page.web) {
    case 'meta':
      return <MetaTagTool />;
    case 'favicon':
      return <TextFaviconTool />;
    case 'slug':
      return <SlugTool />;
    case 'social':
      return <SocialCounter />;
    default:
      return null;
  }
}

export default function WebToolView({ page }: { page: ToolPageData }) {
  return <Suspense fallback={loadingNote}>{pick(page)}</Suspense>;
}
