import { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { LegalPage } from '../seo/legal';
import { applyHead, footerHtml, legalHead } from '../seo/render';
import { Logo } from './Home';

/** Privacy policy and terms pages. */
export function Legal({ page }: { page: LegalPage }) {
  useEffect(() => applyHead(null, legalHead(page)), [page]);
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
      <main className="tool-main legal-main">
        <h1>{page.h1}</h1>
        <section className="seo legal" dangerouslySetInnerHTML={{ __html: page.html }} />
      </main>
      <div dangerouslySetInnerHTML={{ __html: footerHtml() }} />
    </div>
  );
}
