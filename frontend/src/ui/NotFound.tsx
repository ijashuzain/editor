import { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { applyHead, footerHtml, notFoundHead } from '../seo/render';
import { Logo } from './Home';

/** Shown for any address that is not a page. nginx serves it with a 404 status. */
export function NotFound() {
  useEffect(() => applyHead(null, notFoundHead()), []);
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
      <main className="tool-main">
        <h1>Page not found</h1>
        <p className="lead">This address doesn’t match any page. Every tool is listed on the home page and below.</p>
        <div className="home-row">
          <a className="btn primary" href="/">
            See all tools
          </a>
        </div>
      </main>
      <div dangerouslySetInnerHTML={{ __html: footerHtml() }} />
    </div>
  );
}
