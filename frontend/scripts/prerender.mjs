// Writes a static HTML file per landing page after `vite build`, so search engines
// get each page's title, description, structured data and readable content
// without running JavaScript. Also writes sitemap.xml and robots.txt.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const seo = await import(pathToFileURL(join(root, '.ssr', 'prerender.js')).href);

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const template = readFileSync(join(dist, 'index.html'), 'utf8');
if (!template.includes('<div id="root"></div>')) throw new Error('dist/index.html has no empty #root to fill.');

function render(page, override) {
  const h = override ?? seo.head(page);
  return template
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(h.title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(h.description)}" />`)
    .replace('</head>', `    ${seo.headExtraHtml(page, override)}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${override ? seo.pdfHomeBody() : seo.prerenderBody(page)}</div>`);
}

writeFileSync(join(dist, 'index.html'), render(null));
mkdirSync(join(dist, seo.PDF_HOME.slug), { recursive: true });
writeFileSync(join(dist, seo.PDF_HOME.slug, 'index.html'), render(null, seo.pdfHomeHead()));
for (const page of Object.values(seo.legalPages)) {
  const h = seo.legalHead(page);
  const html = template
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(h.title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(h.description)}" />`)
    .replace('</head>', `    ${seo.legalHeadExtraHtml(page)}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${seo.legalBody(page)}</div>`);
  mkdirSync(join(dist, page.slug), { recursive: true });
  writeFileSync(join(dist, page.slug, 'index.html'), html);
}
for (const page of seo.pageList) {
  mkdirSync(join(dist, page.slug), { recursive: true });
  writeFileSync(join(dist, page.slug, 'index.html'), render(page));
}

const today = new Date().toISOString().slice(0, 10);
const urls = [`${seo.SITE_URL}/`, `${seo.SITE_URL}/${seo.PDF_HOME.slug}`, ...seo.pageList.map((p) => `${seo.SITE_URL}/${p.slug}`), ...Object.keys(seo.legalPages).map((s) => `${seo.SITE_URL}/${s}`)];
writeFileSync(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`)
    .join('\n')}\n</urlset>\n`,
);
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${seo.SITE_URL}/sitemap.xml\n`);
console.log(`prerendered ${seo.pageList.length + 4} pages, sitemap.xml and robots.txt`);
