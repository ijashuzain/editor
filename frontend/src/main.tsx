import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { loadServer, loadSession, useEditor } from './store';
import { Home } from './ui/Home';
import { Editor } from './ui/Editor';
import { CompressTool, MergeTool } from './ui/Tools';

function useHashRoute() {
  const [route, setRoute] = useState(location.hash);
  useEffect(() => {
    const onHash = () => {
      setRoute(location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  return route;
}

function App() {
  const open = useEditor((s) => s.doc.pages.length > 0);
  const route = useHashRoute();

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
  }, [open]);

  if (open) return <Editor />;
  if (route === '#/merge') return <MergeTool />;
  if (route === '#/compress') return <CompressTool />;
  return <Home />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
