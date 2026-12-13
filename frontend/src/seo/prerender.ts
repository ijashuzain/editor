// Build entry for scripts/prerender.mjs (compiled with `vite build --ssr`).
export { HOME, PDF_HOME, SITE_URL, pageList } from './pages';
export { head, headExtraHtml, pdfHomeBody, pdfHomeHead, prerenderBody } from './render';
export { legalPages } from './legal';
export { legalBody, legalHeadExtraHtml, legalHead } from './render';
