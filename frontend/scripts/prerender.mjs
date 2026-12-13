// Writes a static HTML file for every page after `vite build`, rendered from the
// app's own components (src/seo/ssr.tsx), so search engines get each page's title,
// description, share tags, structured data and readable content without running
// JavaScript. Also writes 404.html, sitemap.xml and robots.txt.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const seo = await import(pathToFileURL(join(root, '.ssr', 'prerender.js')).href);

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const template = readFileSync(join(dist, 'index.html'), 'utf8');
if (!template.includes('<div id="root"></div>')) throw new Error('dist/index.html has no empty #root to fill.');

const routes = seo.routes();
const seen = new Set();
for (const r of routes) {
  if (seen.has(r.slug)) throw new Error(`Two pages use /${r.slug}`);
  seen.add(r.slug);
  if (!r.body.includes('<h1')) throw new Error(`/${r.slug} has no <h1>`);
  const html = template
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(r.head.title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(r.head.description)}" />`)
    .replace('</head>', `    ${seo.headExtraHtml(r.head)}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${r.body}</div>`);
  if (r.slug === '' || r.slug === '404') {
    writeFileSync(join(dist, r.slug === '' ? 'index.html' : '404.html'), html);
  } else {
    mkdirSync(join(dist, r.slug), { recursive: true });
    writeFileSync(join(dist, r.slug, 'index.html'), html);
  }
}

// No <lastmod>: a build date on every page would tell crawlers everything changed.
const urls = routes.filter((r) => r.indexed).map((r) => (r.slug ? `${seo.SITE_URL}/${r.slug}` : `${seo.SITE_URL}/`));
writeFileSync(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${u}</loc></url>`)
    .join('\n')}\n</urlset>\n`,
);
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${seo.SITE_URL}/sitemap.xml\n`);

// For scripts/og-images.py, which draws a share picture per page.
writeFileSync(
  join(root, '.ssr', 'og-pages.json'),
  JSON.stringify(routes.filter((r) => r.og).map((r) => ({ slug: r.slug || 'home', ...r.og })), null, 1),
);
console.log(`prerendered ${routes.length} pages (including 404.html), sitemap.xml with ${urls.length} URLs, robots.txt`);
