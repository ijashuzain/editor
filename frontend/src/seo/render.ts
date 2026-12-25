// HTML for the landing pages' readable content and <head> tags. Used twice: by the
// build-time prerender (so crawlers get real HTML) and by the live app (so what
// people see matches what was indexed).

import { BRAND, HOME, PDF_HOME, SITE_URL, pageList, toolPages } from './pages';
import { OG_IMAGES } from './og';
import type { ToolPageData } from './pages';
import type { PageContent } from './content';
import type { LegalPage } from './legal';
import type { FeedbackKind } from '../feedback/catalog';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const pageUrl = (page: ToolPageData | null) => (page ? `${SITE_URL}/${page.slug}` : `${SITE_URL}/`);

export const howToTitle = (page: Pick<PageContent, 'h1' | 'howTo'>) => page.howTo ?? `How to ${page.h1.charAt(0).toLowerCase()}${page.h1.slice(1)}`;

/** Who runs the site, for the Organization structured data. */
export const PUBLISHER = { name: 'Vexel Lab', logo: `${SITE_URL}/icons/logo-512.png` };
const publisherRef = { '@type': 'Organization', name: PUBLISHER.name, url: `${SITE_URL}/` };

/** The share picture for a page: its own one when one was made, otherwise the site's. */
export function ogImage(slug: string): string {
  return `${SITE_URL}/og/${OG_IMAGES.has(slug) ? slug : 'default'}.png`;
}

const CATEGORY: Record<NonNullable<ToolPageData['group']>, string> = {
  pdf: 'BusinessApplication',
  image: 'MultimediaApplication',
  draw: 'DesignApplication',
  media: 'MultimediaApplication',
  text: 'UtilitiesApplication',
  dev: 'DeveloperApplication',
  everyday: 'UtilitiesApplication',
  calc: 'FinanceApplication',
  web: 'DeveloperApplication',
  office: 'BusinessApplication',
  design: 'DesignApplication',
};

function webApp(name: string, url: string, description: string, image: string, category: string): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name,
    url,
    description,
    image,
    applicationCategory: category,
    operatingSystem: 'Any (web browser)',
    browserRequirements: 'Requires JavaScript and a modern web browser.',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: publisherRef,
  };
}

/** Home > (section) > page, matching the site's real links. */
export function breadcrumbs(items: { name: string; url: string }[]): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: it.url })),
  };
}

const HOME_CRUMB = { name: 'All tools', url: `${SITE_URL}/` };
const PDF_CRUMB = { name: PDF_HOME.name, url: `${SITE_URL}/${PDF_HOME.slug}` };

function jsonLd(page: ToolPageData | null): object[] {
  if (!page) {
    return [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: BRAND,
        url: `${SITE_URL}/`,
        description: HOME.description,
        inLanguage: 'en',
        publisher: publisherRef,
      },
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: PUBLISHER.name,
        url: `${SITE_URL}/`,
        logo: PUBLISHER.logo,
      },
    ];
  }
  const url = pageUrl(page);
  const group = page.group ?? 'pdf';
  const trail = group === 'pdf' ? [HOME_CRUMB, PDF_CRUMB, { name: page.name, url }] : [HOME_CRUMB, { name: page.name, url }];
  return [webApp(`${BRAND} ${page.name}`, url, page.description, ogImage(page.slug), CATEGORY[group]), faqLd(page), howToLd(page), breadcrumbs(trail)];
}

/** FAQPage structured data for a page's questions. */
export function faqLd(c: PageContent): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: c.faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
}

/** HowTo structured data for a page's steps. */
export function howToLd(c: PageContent): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: howToTitle(c),
    description: c.intro,
    step: c.steps.map((text, i) => ({ '@type': 'HowToStep', position: i + 1, text })),
  };
}

export interface Head {
  title: string;
  description: string;
  canonical: string;
  jsonLd: object[];
  /** Absolute URL of the share picture. */
  image: string;
  imageAlt: string;
  /** Set to keep a page out of search results (the 404 page). */
  robots?: string;
}

export function head(page: ToolPageData | null): Head {
  return {
    title: page ? page.title : HOME.title,
    description: page ? page.description : HOME.description,
    canonical: pageUrl(page),
    jsonLd: jsonLd(page),
    image: ogImage(page ? page.slug : 'home'),
    imageAlt: page ? `${page.h1}: ${BRAND}` : `${BRAND}: ${HOME.h1}`,
  };
}

/** The PDF editor's home page at /pdf. */
export function pdfHomeHead(): Head {
  const url = `${SITE_URL}/${PDF_HOME.slug}`;
  return {
    title: PDF_HOME.title,
    description: PDF_HOME.description,
    canonical: url,
    image: ogImage(PDF_HOME.slug),
    imageAlt: `Edit any PDF: ${BRAND}`,
    jsonLd: [
      webApp(`${BRAND} ${PDF_HOME.name}`, url, PDF_HOME.description, ogImage(PDF_HOME.slug), CATEGORY.pdf),
      faqLd(PDF_HOME),
      howToLd(PDF_HOME),
      breadcrumbs([HOME_CRUMB, PDF_CRUMB]),
    ],
  };
}

/** The page shown for an address that does not exist. Never indexed. */
export function notFoundHead(): Head {
  return {
    title: `Page not found | ${BRAND}`,
    description: 'This page does not exist. Find every free PDF, image and drawing tool on the editor home page.',
    canonical: `${SITE_URL}/`,
    jsonLd: [],
    image: ogImage('home'),
    imageAlt: BRAND,
    robots: 'noindex',
  };
}

/** Tags added to <head> by the prerender (title and description are replaced in place). */
export function headExtraHtml(h: Head): string {
  return [
    ...(h.robots ? [`<meta name="robots" content="${esc(h.robots)}">`] : [`<link rel="canonical" href="${esc(h.canonical)}">`]),
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${BRAND}">`,
    `<meta property="og:locale" content="en_US">`,
    `<meta property="og:title" content="${esc(h.title)}">`,
    `<meta property="og:description" content="${esc(h.description)}">`,
    `<meta property="og:url" content="${esc(h.canonical)}">`,
    `<meta property="og:image" content="${esc(h.image)}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${esc(h.imageAlt)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(h.title)}">`,
    `<meta name="twitter:description" content="${esc(h.description)}">`,
    `<meta name="twitter:image" content="${esc(h.image)}">`,
    ...h.jsonLd.map((j) => `<script type="application/ld+json" data-seo>${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`),
  ].join('\n    ');
}

/** The readable part of a tool page: how-to, benefits, FAQ and links to the other tools. */
export function contentHtml(page: PageContent): string {
  return `
<h2>${esc(howToTitle(page))}</h2>
<ol class="seo-steps">${page.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
<h2>Why use ${BRAND}</h2>
<ul class="seo-benefits">${page.benefits.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
<h2>Frequently asked questions</h2>
<div class="seo-faq">${page.faq.map(({ q, a }) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
<h2>Related tools</h2>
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
  const media = pageList.filter((p) => p.group === 'media').map(link).join('');
  const text = pageList.filter((p) => p.group === 'text').map(link).join('');
  const dev = pageList.filter((p) => p.group === 'dev').map(link).join('');
  const everyday = pageList.filter((p) => p.group === 'everyday').map(link).join('');
  const office = pageList.filter((p) => p.group === 'office').map(link).join('');
  const calc = pageList.filter((p) => p.group === 'calc').map(link).join('');
  const web = pageList.filter((p) => p.group === 'web').map(link).join('');
  const design = pageList.filter((p) => p.group === 'design').map(link).join('');
  return `<footer class="seo-footer-wrap"><nav class="seo-footer" aria-label="PDF tools">${pdf}</nav>${
    image ? `<nav class="seo-footer" aria-label="Image tools">${image}</nav>` : ''
  }${media ? `<nav class="seo-footer" aria-label="Video and audio tools">${media}</nav>` : ''}${draw ? `<nav class="seo-footer" aria-label="Drawing tools">${draw}</nav>` : ''}${
    text ? `<nav class="seo-footer" aria-label="Text tools">${text}</nav>` : ''
  }${office ? `<nav class="seo-footer" aria-label="Office tools">${office}</nav>` : ''}${dev ? `<nav class="seo-footer" aria-label="Developer tools">${dev}</nav>` : ''
  }${web ? `<nav class="seo-footer" aria-label="Web and SEO tools">${web}</nav>` : ''
  }${design ? `<nav class="seo-footer" aria-label="Design and color tools">${design}</nav>` : ''
  }${
    everyday ? `<nav class="seo-footer" aria-label="Everyday tools">${everyday}</nav>` : ''
  }${calc ? `<nav class="seo-footer" aria-label="Calculators">${calc}</nav>` : ''}<nav class="seo-footer legal" aria-label="Help and legal"><a href="/support">Help</a><a href="/report">Report a problem</a><a href="/request">Request a feature</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><span>© ${new Date().getFullYear()} Vexel Lab</span></nav></footer>`;
}

/* ---------- legal pages ---------- */

export function legalHead(page: LegalPage): Head {
  const url = `${SITE_URL}/${page.slug}`;
  return {
    title: page.title,
    description: page.description,
    canonical: url,
    image: ogImage('home'),
    imageAlt: BRAND,
    jsonLd: [breadcrumbs([HOME_CRUMB, { name: page.h1, url }])],
  };
}

/** The report / support / request / feedback form pages. */
export function feedbackHead(kind: FeedbackKind): Head {
  const url = `${SITE_URL}/${kind.slug}`;
  return {
    title: `${kind.h1} | ${BRAND}`,
    description: kind.lead,
    canonical: url,
    image: ogImage('home'),
    imageAlt: BRAND,
    jsonLd: [breadcrumbs([HOME_CRUMB, { name: kind.h1, url }])],
  };
}

/* ---------- live head updates ---------- */

function setMeta(attr: 'name' | 'property', key: string, value: string | null) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (value === null) {
    el?.remove();
    return;
  }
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
  setMeta('name', 'description', h.description);
  setMeta('name', 'robots', h.robots ?? null);
  setMeta('property', 'og:title', h.title);
  setMeta('property', 'og:description', h.description);
  setMeta('property', 'og:url', h.canonical);
  setMeta('property', 'og:image', h.image);
  setMeta('property', 'og:image:alt', h.imageAlt);
  setMeta('name', 'twitter:title', h.title);
  setMeta('name', 'twitter:description', h.description);
  setMeta('name', 'twitter:image', h.image);
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (h.robots) link?.remove();
  else {
    if (!link) {
      link = document.createElement('link');
      link.rel = 'canonical';
      document.head.appendChild(link);
    }
    link.href = h.canonical;
  }
  document.head.querySelectorAll('script[data-seo]').forEach((s) => s.remove());
  for (const j of h.jsonLd) {
    const s = document.createElement('script');
    s.type = 'application/ld+json';
    s.dataset.seo = '';
    s.textContent = JSON.stringify(j);
    document.head.appendChild(s);
  }
}
