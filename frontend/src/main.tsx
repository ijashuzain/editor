import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { loadServer, loadSession, useEditor } from './store';
import { Home } from './ui/Home';
import { Editor } from './ui/Editor';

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
  }, [open]);

  return open ? <Editor /> : <Home />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
