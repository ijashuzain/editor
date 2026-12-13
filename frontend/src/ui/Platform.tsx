import { useEffect, useState } from 'react';
import { ArrowRight, FileText } from 'lucide-react';
import { useEditor } from '../store';
import { applyHead, footerHtml } from '../seo/render';
import { HOME } from '../seo/pages';
import { comingSoon, liveSections } from '../platform/tools';
import type { PlatformTool } from '../platform/tools';
import { Logo, ThemeButton } from './Home';
import { Toasts } from './Toasts';

const isPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);

function ToolCard({ tool, featured }: { tool: PlatformTool; featured?: boolean }) {
  const Icon = tool.icon;
  return (
    <a className={`hub-card${featured ? ' featured' : ''}`} href={tool.href}>
      <span className="hub-icon">
        <Icon size={featured ? 22 : 18} strokeWidth={1.5} />
      </span>
      <span className="hub-text">
        <b>{tool.name}</b>
        <span>{tool.description}</span>
      </span>
      {featured && (
        <span className="hub-open">
          Open <ArrowRight size={14} strokeWidth={1.75} />
        </span>
      )}
    </a>
  );
}

/** The platform home page at /: every tool, grouped, from platform/tools.ts. */
export function PlatformHome() {
  const saved = useEditor((s) => s.saved);
  const restore = useEditor((s) => s.restore);
  const close = useEditor((s) => s.close);
  const open = useEditor((s) => s.open);
  const [over, setOver] = useState(false);
  const sections = liveSections();
  const soon = comingSoon();

  useEffect(() => applyHead(null), []);

  return (
    <div
      className={`home hub${over ? ' over' : ''}`}
      // A PDF dropped anywhere on the page opens in the editor, as it did when the editor was the home page.
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const files = [...e.dataTransfer.files].filter(isPdf);
        if (files.length) open(files);
      }}
    >
      <header className="home-top">
        <a className="brand" href="/">
          <Logo />
          editor
        </a>
        <span className="spacer" />
        <ThemeButton />
      </header>

      <main className="hub-main">
        <p className="hub-wordmark" aria-hidden="true">
          editor<span>.</span>
        </p>
        <h1>{HOME.h1}</h1>
        <p className="lead">{HOME.lead}</p>

        {saved && (
          <div className="resume">
            <FileText size={18} strokeWidth={1.5} />
            <div className="grow">
              <div>
                <b>{saved.fileName || 'Untitled'}</b>
              </div>
              <div className="muted" style={{ fontSize: 12.5 }}>
                {saved.doc.pages.length} {saved.doc.pages.length === 1 ? 'page' : 'pages'} · last edited {new Date(saved.savedAt).toLocaleString()}
              </div>
            </div>
            <button className="btn" onClick={close}>
              Discard
            </button>
            <button className="btn primary" onClick={restore}>
              Continue editing
            </button>
          </div>
        )}

        {sections.map((s, i) => (
          <section className="hub-section" key={s.category.id}>
            <h2 className="hub-cat">{s.category.name}</h2>
            <div className="hub-grid">
              {s.tools.map((t, j) => (
                <ToolCard key={t.id} tool={t} featured={i === 0 && j === 0} />
              ))}
            </div>
          </section>
        ))}

        {soon.length > 0 && (
          <section className="hub-section">
            <h2 className="hub-cat">Coming soon</h2>
            <div className="hub-grid">
              {soon.map((t) => (
                <div key={t.id} className="hub-card soon" aria-disabled="true">
                  <span className="hub-icon">
                    <t.icon size={18} strokeWidth={1.5} />
                  </span>
                  <span className="hub-text">
                    <b>{t.name}</b>
                    <span>{t.description}</span>
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
      <div dangerouslySetInnerHTML={{ __html: footerHtml() }} />
      <Toasts />
    </div>
  );
}
