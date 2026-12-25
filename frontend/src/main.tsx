import { StrictMode, Suspense, lazy, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { installViewportVars } from './mobile';
import { loadServer, loadSession, useEditor } from './store';
import { PDF_HOME, toolPages } from './seo/pages';
import { loadingNote, routeElement, slugOf } from './ui/routes';
import { FeedbackShell } from './ui/FeedbackShell';
import { setTool, startAnalytics } from './analytics';
import { installUpdateNotice } from './updateNotice';

installUpdateNotice();

/** Old #/merge and #/compress links move to their real pages. */
const LEGACY: Record<string, string> = { '#/merge': '/merge-pdf', '#/compress': '/compress-pdf' };
if (LEGACY[location.hash]) history.replaceState(null, '', LEGACY[location.hash]);

/**
 * The editor (pdf.js, pdf-lib, fontkit) is the largest part of the app, so it loads
 * only when a PDF is opened. Pages where that is likely fetch it once the page is idle.
 */
const loadEditor = () => import('./ui/Editor');
const Editor = lazy(() => loadEditor().then((m) => ({ default: m.Editor })));
// Start loading it as soon as a PDF starts opening, alongside pdf.js.
useEditor.subscribe((s, prev) => {
  if (s.busy && !prev.busy) void loadEditor();
});

/** The image tools load on their own pages only. */
const ImageToolView = lazy(() => import('./ui/image'));
/** So does the whiteboard. */
const WhiteboardView = lazy(() => import('./ui/whiteboard'));
/** And the PDF page tools (split, rotate, page numbers …). */
const PdfToolView = lazy(() => import('./ui/pdftools'));
/** And the text tools. */
const TextToolView = lazy(() => import('./ui/text'));
/** The developer tools too. */
const DevToolView = lazy(() => import('./ui/dev'));
/** And the video and audio tools, with their media libraries. */
const MediaToolView = lazy(() => import('./ui/media'));
/** And each everyday tool (QR codes, units, mind map, pomodoro, passwords). */
const EverydayView = lazy(() => import('./ui/everyday'));
/** And the office tools (invoice, resume, CSV, Excel to CSV, Markdown). */
const OfficeView = lazy(() => import('./ui/office'));
/** And the calculators (GST, EMI, percentage, age, dates, discount, SIP, FD, RD, PPF, compound). */
const CalcView = lazy(() => import('./ui/calc'));
/** And the web and SEO tools (meta tags, text favicon, slugs, post length). */
const WebView = lazy(() => import('./ui/web'));
/** And the design and color tools (palettes, picker, gradients, contrast, font pairs). */
const DesignView = lazy(() => import('./ui/design'));
/** And the report / support / request form. */
const FeedbackView = lazy(() => import('./ui/Feedback').then((m) => ({ default: m.Feedback })));

const slug = slugOf(location.pathname);
/** The tool this page opens, for usage counts. Empty on the home and legal pages. */
const pageTool = toolPages[slug] || slug === PDF_HOME.slug ? slug : '';
startAnalytics(pageTool);

function App() {
  const open = useEditor((s) => s.doc.pages.length > 0);

  useEffect(() => {
    loadSession();
    loadServer();
  }, []);

  // Never let the browser navigate to a file dropped outside a drop zone.
  useEffect(() => {
    const stop = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
    };
    window.addEventListener('dragover', stop);
    window.addEventListener('drop', stop);
    return () => {
      window.removeEventListener('dragover', stop);
      window.removeEventListener('drop', stop);
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle('editing', open);
    // A PDF dropped on the home page opens the PDF editor; count what follows there.
    setTool(open && !pageTool ? PDF_HOME.slug : pageTool);
  }, [open]);

  if (open)
    return (
      <Suspense
        fallback={
          <p className="busy tool-note">
            <span className="spin" /> Opening the editor…
          </p>
        }
      >
        <Editor />
      </Suspense>
    );
  return routeElement(slug, {
    image: (page) => (
      <Suspense fallback={loadingNote}>
        <ImageToolView page={page} />
      </Suspense>
    ),
    pdftool: (page) => (
      <Suspense fallback={loadingNote}>
        <PdfToolView page={page} />
      </Suspense>
    ),
    whiteboard: () => (
      <Suspense fallback={loadingNote}>
        <WhiteboardView />
      </Suspense>
    ),
    text: (page) => (
      <Suspense fallback={loadingNote}>
        <TextToolView page={page} />
      </Suspense>
    ),
    dev: (page) => (
      <Suspense fallback={loadingNote}>
        <DevToolView page={page} />
      </Suspense>
    ),
    media: (page) => (
      <Suspense fallback={loadingNote}>
        <MediaToolView page={page} />
      </Suspense>
    ),
    everyday: (page) => (
      <Suspense fallback={loadingNote}>
        <EverydayView page={page} />
      </Suspense>
    ),
    calc: (page) => (
      <Suspense fallback={loadingNote}>
        <CalcView page={page} />
      </Suspense>
    ),
    web: (page) => (
      <Suspense fallback={loadingNote}>
        <WebView page={page} />
      </Suspense>
    ),
    office: (page) => (
      <Suspense fallback={loadingNote}>
        <OfficeView page={page} />
      </Suspense>
    ),
    design: (page) => (
      <Suspense fallback={loadingNote}>
        <DesignView page={page} />
      </Suspense>
    ),
    // The form's page (header, heading, footer) shows at once; the form follows.
    feedback: (kind) => (
      <Suspense fallback={<FeedbackShell kind={kind} />}>
        <FeedbackView initial={kind.id} />
      </Suspense>
    ),
  });
}

installViewportVars();

if (slug === PDF_HOME.slug || toolPages[slug]?.kind === 'editor') {
  const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 2000));
  idle(() => void loadEditor());
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
