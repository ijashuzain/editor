// Build-time HTML for every page, rendered from the same components the app shows,
// so crawlers and the first paint get the real page (header, tool area, icons,
// how-to and FAQ) and nothing moves when the app starts.

import { renderToStaticMarkup } from 'react-dom/server';
import { loadingNote, routeElement } from '../ui/routes';
import { FeedbackShell } from '../ui/FeedbackShell';
import { KINDS } from '../feedback/catalog';
import { feedbackHead, head, notFoundHead, pdfHomeHead, legalHead } from './render';
import type { Head } from './render';
import { PDF_HOME, pageList } from './pages';
import { legalPages } from './legal';

export interface Route {
  /** File written under dist/: "" is dist/index.html, "404" is dist/404.html. */
  slug: string;
  head: Head;
  body: string;
  /** Listed in sitemap.xml. */
  indexed: boolean;
  /** For the share-picture generator. */
  og?: { name: string; headline: string; group: string };
}

const NOT_FOUND = '404';

export function renderBody(slug: string): string {
  // The lazily loaded tools show their loading note, as the app does until their code arrives.
  return renderToStaticMarkup(<>{routeElement(slug, {
        image: () => loadingNote,
        whiteboard: () => loadingNote,
        pdftool: () => loadingNote,
        text: () => loadingNote,
        dev: () => loadingNote,
        media: () => loadingNote,
        everyday: () => loadingNote,
        office: () => loadingNote,
        calc: () => loadingNote,
        web: () => loadingNote,
        design: () => loadingNote,
        feedback: (kind) => <FeedbackShell kind={kind} />,
      })}</>);
}

export function routes(): Route[] {
  return [
    { slug: '', head: head(null), body: renderBody(''), indexed: true, og: { name: 'All tools', headline: 'Free PDF, image and drawing tools', group: 'home' } },
    {
      slug: PDF_HOME.slug,
      head: pdfHomeHead(),
      body: renderBody(PDF_HOME.slug),
      indexed: true,
      og: { name: PDF_HOME.name, headline: 'Edit any PDF online', group: 'pdf' },
    },
    ...pageList.map((p) => ({
      slug: p.slug,
      head: head(p),
      body: renderBody(p.slug),
      indexed: true,
      og: { name: p.name, headline: p.h1, group: p.group ?? 'pdf' },
    })),
    ...Object.values(legalPages).map((p) => ({ slug: p.slug, head: legalHead(p), body: renderBody(p.slug), indexed: true })),
    ...KINDS.map((k) => ({ slug: k.slug, head: feedbackHead(k), body: renderBody(k.slug), indexed: true })),
    { slug: NOT_FOUND, head: notFoundHead(), body: renderBody(NOT_FOUND), indexed: false },
  ];
}
