// Which page an address shows. Shared by the live app (main.tsx) and the build-time
// prerender (seo/ssr.tsx), so the HTML that search engines get is the same markup
// the app puts on screen.

import type { ReactNode } from 'react';
import { PdfHome } from './Home';
import { PlatformHome } from './Platform';
import { CompressTool, EditorTool, MergeTool, ToolShell } from './Tools';
import { Legal } from './Legal';
import { NotFound } from './NotFound';
import { PDF_HOME, toolPages } from '../seo/pages';
import type { ToolPageData } from '../seo/pages';
import { legalPages } from '../seo/legal';
import { kindBySlug } from '../feedback/catalog';
import type { FeedbackKind } from '../feedback/catalog';

/** Shown while a tool's own code loads. */
export const loadingNote = (
  <p className="busy tool-note">
    <span className="spin" /> Loading…
  </p>
);

export interface LazyViews {
  image: (page: ToolPageData) => ReactNode;
  whiteboard: () => ReactNode;
  /** Split, rotate, reorder, PDF to image, page numbers, watermark. */
  pdftool: (page: ToolPageData) => ReactNode;
  text: (page: ToolPageData) => ReactNode;
  /** The developer tools (JSON, Base64, URL, UUID, regex, color). */
  dev: (page: ToolPageData) => ReactNode;
  /** Trim and compress video, video to GIF, audio cutter. */
  media: (page: ToolPageData) => ReactNode;
  /** QR codes, units, mind map, pomodoro, passwords. */
  everyday: (page: ToolPageData) => ReactNode;
  /** Invoice, resume, CSV viewer, Excel to CSV, Markdown editor. */
  office: (page: ToolPageData) => ReactNode;
  /** GST, EMI, percentage, age, date difference, discount. */
  calc: (page: ToolPageData) => ReactNode;
  /** Meta tags, text favicon, slugs, post length. */
  web: (page: ToolPageData) => ReactNode;
  /** Palettes, color picker, gradients, contrast, font pairs. */
  design: (page: ToolPageData) => ReactNode;
  /** Report a problem, get help, request a feature, other feedback. */
  feedback: (kind: FeedbackKind) => ReactNode;
}

/** The address's page name: "" for the home page. */
export const slugOf = (pathname: string) => {
  const s = pathname.replace(/^\/+|\/+$/g, '');
  return s === 'index.html' ? '' : s;
};

/** The page for a slug; an unknown slug gets the not-found page. */
export function routeElement(slug: string, views: LazyViews): ReactNode {
  if (slug === 'privacy' || slug === 'terms') return <Legal page={legalPages[slug]} />;
  const feedbackKind = kindBySlug(slug);
  if (feedbackKind) return views.feedback(feedbackKind);
  const page = toolPages[slug];
  if (page?.kind === 'merge') return <MergeTool page={page} />;
  if (page?.kind === 'compress') return <CompressTool page={page} />;
  if (page?.kind === 'image') return <ToolShell page={page}>{views.image(page)}</ToolShell>;
  if (page?.kind === 'pdftool') return <ToolShell page={page}>{views.pdftool(page)}</ToolShell>;
  if (page?.kind === 'media') return <ToolShell page={page}>{views.media(page)}</ToolShell>;
  if (page?.kind === 'whiteboard') return <ToolShell page={page}>{views.whiteboard()}</ToolShell>;
  if (page?.kind === 'text') return <ToolShell page={page}>{views.text(page)}</ToolShell>;
  if (page?.kind === 'dev') return <ToolShell page={page}>{views.dev(page)}</ToolShell>;
  if (page?.kind === 'everyday') return <ToolShell page={page}>{views.everyday(page)}</ToolShell>;
  if (page?.kind === 'office') return <ToolShell page={page}>{views.office(page)}</ToolShell>;
  if (page?.kind === 'calc') return <ToolShell page={page}>{views.calc(page)}</ToolShell>;
  if (page?.kind === 'web') return <ToolShell page={page}>{views.web(page)}</ToolShell>;
  if (page?.kind === 'design') return <ToolShell page={page}>{views.design(page)}</ToolShell>;
  if (page) return <EditorTool page={page} />;
  if (slug === PDF_HOME.slug) return <PdfHome />;
  if (slug) return <NotFound />;
  return <PlatformHome />;
}
