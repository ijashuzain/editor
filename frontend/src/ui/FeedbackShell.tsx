import { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { FeedbackKind } from '../feedback/catalog';
import { applyHead, feedbackHead, footerHtml } from '../seo/render';
import { Logo } from './Home';
import { loadingNote } from './routes';
import './feedback.css';

/**
 * The report / help / request page around its form: what the prerender writes and
 * what shows while the form's code loads, laid out like the form page itself.
 */
export function FeedbackShell({ kind }: { kind: FeedbackKind }) {
  useEffect(() => applyHead(null, feedbackHead(kind)), [kind]);
  return (
    <div className="home tool">
      <header className="home-top">
        <a className="btn" href="/">
          <ArrowLeft size={15} strokeWidth={1.5} /> All tools
        </a>
        <span className="spacer" />
        <a className="brand" href="/">
          <Logo />
          editor
        </a>
        <span className="spacer" />
        <span className="home-top-balance" />
      </header>
      <main className="tool-main fb-main">
        <h1>{kind.h1}</h1>
        <p className="lead">{kind.lead}</p>
        {loadingNote}
      </main>
      <div dangerouslySetInnerHTML={{ __html: footerHtml() }} />
    </div>
  );
}
