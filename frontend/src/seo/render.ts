// HTML for the landing pages' readable content and <head> tags. Used twice: by the
// build-time prerender (so crawlers get real HTML) and by the live app (so what
// people see matches what was indexed).

import { BRAND, HOME, PDF_HOME, SITE_URL, pageList, toolPages } from './pages';
import { comingSoon, liveSections } from '../platform/tools';
import type { ToolPageData } from './pages';
import type { LegalPage } from './legal';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const pageUrl = (page: ToolPageData | null) => (page ? `${SITE_URL}/${page.slug}` : `${SITE_URL}/`);

function jsonLd(page: ToolPageData | null): object[] {
  if (!page) return [{ '@context': 'https://schema.org', '@type': 'WebSite', name: BRAND, url: `${SITE_URL}/` }];
  const app = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: `${BRAND} — ${page.name}`,
    url: pageUrl(page),
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Any (web browser)',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  };
  const faq = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: page.faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
  const howTo = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: page.h1,
    step: page.steps.map((text, i) => ({ '@type': 'HowToStep', position: i + 1, text })),
  };
  return [app, faq, howTo];
}

export interface Head {
  title: string;
  description: string;
  canonical: string;
  jsonLd: object[];
}

export function head(page: ToolPageData | null): Head {
  return {
    title: page ? page.title : HOME.title,
    description: page ? page.description : HOME.description,
    canonical: pageUrl(page),
    jsonLd: jsonLd(page),
  };
}

/** The PDF editor's home page at /pdf. */
export function pdfHomeHead(): Head {
  const url = `${SITE_URL}/${PDF_HOME.slug}`;
  return {
    title: PDF_HOME.title,
    description: PDF_HOME.description,
    canonical: url,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: `${BRAND} — ${PDF_HOME.name}`,
        url,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Any (web browser)',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
    ],
  };
}

/** Tags added to <head> by the prerender (title and description are replaced in place). */
export function headExtraHtml(page: ToolPageData | null, override?: Head): string {
  const h = override ?? head(page);
  return [
    `<link rel="canonical" href="${esc(h.canonical)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${BRAND}">`,
    `<meta property="og:title" content="${esc(h.title)}">`,
    `<meta property="og:description" content="${esc(h.description)}">`,
    `<meta property="og:url" content="${esc(h.canonical)}">`,
    `<meta name="twitter:card" content="summary">`,
    ...h.jsonLd.map((j) => `<script type="application/ld+json" data-seo>${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`),
  ].join('\n    ');
}

/** The readable part of a tool page: how-to, benefits, FAQ and links to the other tools. */
export function contentHtml(page: ToolPageData): string {
  const howTo = page.h1.charAt(0).toLowerCase() + page.h1.slice(1);
  return `
<h2>How to ${esc(howTo)}</h2>
<ol class="seo-steps">${page.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
<h2>Why use ${BRAND}</h2>
<ul class="seo-benefits">${page.benefits.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
<h2>Frequently asked questions</h2>
<div class="seo-faq">${page.faq.map(({ q, a }) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
<h2>More ${page.group === 'image' ? 'image tools' : page.group === 'draw' ? 'tools' : 'PDF tools'}</h2>
<ul class="seo-related">${page.related
    .filter((r) => toolPages[r])
    .map((r) => `<li><a href="/${r}">${esc(toolPages[r].name)}</a></li>`)
    .join('')}</ul>`;
}

/** Site-wide links to every tool page and the legal pages, for the footer. */
export function footerHtml(): string {
  const link = (p: ToolPageData) => `<a href="/${p.slug}">${esc(p.name)}</a>`;
  const pdf = [`<a href="/${PDF_HOME.slug}">${esc(PDF_HOME.name)}</a>`, ...pageList.filter((p) => !p.group || p.group === 'pdf').map(link)].join('');
  const image = pageList.filter((p) => p.group === 'image').map(link).join('');
  const draw = pageList.filter((p) => p.group === 'draw').map(link).join('');
  return `<footer class="seo-footer-wrap"><nav class="seo-footer" aria-label="PDF tools">${pdf}</nav>${
    image ? `<nav class="seo-footer" aria-label="Image tools">${image}</nav>` : ''
  }${draw ? `<nav class="seo-footer" aria-label="Drawing tools">${draw}</nav>` : ''}<nav class="seo-footer legal" aria-label="Help and legal"><a href="/support">Help</a><a href="/report">Report a problem</a><a href="/request">Request a feature</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><span>© ${new Date().getFullYear()} Vexel Lab</span></nav></footer>`;
}

/* ---------- legal pages ---------- */

export function legalHead(page: LegalPage): Head {
  return { title: page.title, description: page.description, canonical: `${SITE_URL}/${page.slug}`, jsonLd: [] };
}

export function legalHeadExtraHtml(page: LegalPage): string {
  const h = legalHead(page);
  return [
    `<link rel="canonical" href="${esc(h.canonical)}">`,
    `<meta property="og:title" content="${esc(h.title)}">`,
    `<meta property="og:description" content="${esc(h.description)}">`,
    `<meta property="og:url" content="${esc(h.canonical)}">`,
  ].join('\n    ');
}

export function legalBody(page: LegalPage): string {
  return `<div class="home tool"><main class="tool-main legal-main"><h1>${esc(page.h1)}</h1><section class="seo legal">${page.html}</section></main>${footerHtml()}</div>`;
}

/** Static body for a prerendered page; the app replaces it when it starts. */
export function prerenderBody(page: ToolPageData | null): string {
  if (!page) {
    const sections = liveSections()
      .map(
        (s) =>
          `<section class="hub-section"><h2 class="hub-cat">${esc(s.category.name)}</h2><div class="hub-grid">${s.tools
            .map((t) => `<a class="hub-card" href="${esc(t.href!)}" title="${esc(t.description)}"><b>${esc(t.name)}</b></a>`)
            .join('')}</div></section>`,
      )
      .join('');
    const soon = comingSoon()
      .map((t) => `<li>${esc(t.name)}: ${esc(t.description)}</li>`)
      .join('');
    return `<div class="home hub"><main class="hub-main"><p class="hub-wordmark" aria-hidden="true">editor<span>.</span></p><h1>${esc(HOME.h1)}</h1><p class="lead">${esc(HOME.lead)}</p>${sections}${
      soon ? `<section class="hub-section"><h2 class="hub-cat">Coming soon</h2><ul>${soon}</ul></section>` : ''
    }</main>${footerHtml()}</div>`;
  }
  return `<div class="home tool"><main class="tool-main"><h1>${esc(page.h1)}</h1><p class="lead">${esc(page.intro)}</p>
<section class="seo">${contentHtml(page)}</section></main>${footerHtml()}</div>`;
}

/* ---------- live head updates ---------- */

function setMeta(selector: string, attr: 'name' | 'property', key: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = value;
}

/** Keep <head> in step with the page shown, for sharing and for crawlers that run scripts. */
export function applyHead(page: ToolPageData | null, override?: Head) {
  if (typeof document === 'undefined') return;
  const h = override ?? head(page);
  document.title = h.title;
  setMeta('meta[name="description"]', 'name', 'description', h.description);
  setMeta('meta[property="og:title"]', 'property', 'og:title', h.title);
  setMeta('meta[property="og:description"]', 'property', 'og:description', h.description);
  setMeta('meta[property="og:url"]', 'property', 'og:url', h.canonical);
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = h.canonical;
  document.head.querySelectorAll('script[data-seo]').forEach((s) => s.remove());
  for (const j of h.jsonLd) {
    const s = document.createElement('script');
    s.type = 'application/ld+json';
    s.dataset.seo = '';
    s.textContent = JSON.stringify(j);
    document.head.appendChild(s);
  }
}

/** Static body for /pdf, the PDF editor's home page. */
export function pdfHomeBody(): string {
  return `<div class="home"><main class="home-main"><h1>Edit any PDF.</h1><p class="lead">${esc(PDF_HOME.description)}</p></main>${footerHtml()}</div>`;
}
