import { StrictMode, Suspense, lazy, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { installViewportVars } from './mobile';
import { loadServer, loadSession, useEditor } from './store';
import { PdfHome } from './ui/Home';
import { PlatformHome } from './ui/Platform';
import { Editor } from './ui/Editor';
import { CompressTool, EditorTool, MergeTool, ToolShell } from './ui/Tools';
import { PDF_HOME, toolPages } from './seo/pages';
import { legalPages } from './seo/legal';
import { Legal } from './ui/Legal';
import { kindBySlug } from './feedback/catalog';
import { setTool, startAnalytics } from './analytics';

/** Old #/merge and #/compress links move to their real pages. */
const LEGACY: Record<string, string> = { '#/merge': '/merge-pdf', '#/compress': '/compress-pdf' };
if (LEGACY[location.hash]) history.replaceState(null, '', LEGACY[location.hash]);

/** The image tools load on their own pages only. */
const ImageToolView = lazy(() => import('./ui/image'));
/** So does the whiteboard. */
const WhiteboardView = lazy(() => import('./ui/whiteboard'));
/** And the report / support / request form. */
const FeedbackView = lazy(() => import('./ui/Feedback').then((m) => ({ default: m.Feedback })));

const slug = location.pathname.replace(/^\/+|\/+$/g, '');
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

  if (open) return <Editor />;
  if (slug === 'privacy' || slug === 'terms') return <Legal page={legalPages[slug]} />;
  const feedbackKind = kindBySlug(slug);
  if (feedbackKind)
    return (
      <Suspense fallback={null}>
        <FeedbackView initial={feedbackKind.id} />
      </Suspense>
    );
  const page = toolPages[slug];
  if (page?.kind === 'merge') return <MergeTool page={page} />;
  if (page?.kind === 'compress') return <CompressTool page={page} />;
  if (page?.kind === 'image')
    return (
      <ToolShell page={page}>
        <Suspense
          fallback={
            <p className="busy tool-note">
              <span className="spin" /> Loading…
            </p>
          }
        >
          <ImageToolView page={page} />
        </Suspense>
      </ToolShell>
    );
  if (page?.kind === 'whiteboard')
    return (
      <ToolShell page={page}>
        <Suspense
          fallback={
            <p className="busy tool-note">
              <span className="spin" /> Loading…
            </p>
          }
        >
          <WhiteboardView />
        </Suspense>
      </ToolShell>
    );
  if (page) return <EditorTool page={page} />;
  if (slug === PDF_HOME.slug) return <PdfHome />;
  return <PlatformHome />;
}

installViewportVars();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
