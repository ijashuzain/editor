// Privacy policy and terms. Rendered as HTML by the live app and prerendered at build.
// Keep them true to what the code does: if file handling, logging or ads change, update these.

import { BRAND, SITE_URL } from './pages';

export const LEGAL_UPDATED = '10 October 2026';
const CONTACT = (import.meta.env?.VITE_CONTACT_EMAIL as string | undefined) || 'hello@vexellab.com';

export interface LegalPage {
  slug: 'privacy' | 'terms';
  title: string;
  description: string;
  h1: string;
  html: string;
}

const contactLine = CONTACT
  ? `<p>Questions or requests: <a href="mailto:${CONTACT}">${CONTACT}</a>.</p>`
  : `<p>Questions or requests: use the contact details on <a href="https://is-live.dev">is-live.dev</a>.</p>`;

export const legalPages: Record<'privacy' | 'terms', LegalPage> = {
  privacy: {
    slug: 'privacy',
    title: `Privacy policy | ${BRAND}`,
    description: 'How editor handles your PDFs, what is kept in your browser, what our servers log, and how ads and cookies work.',
    h1: 'Privacy policy',
    html: `
<p class="muted">Last updated ${LEGAL_UPDATED}. This policy covers ${BRAND} at <a href="${SITE_URL}">${SITE_URL.replace('https://', '')}</a>.</p>

<h2>Your files</h2>
<p>Most work happens in your browser. Opening a PDF, adding text, images, signatures, drawings and shapes, merging PDFs and downloading do not send your file to us.</p>
<p>Your file is sent to our server only in these cases:</p>
<ul>
<li>When you change text that was already in the PDF, or add text in a script such as Malayalam, Hindi or Arabic, the PDF is sent when you download so the text can be replaced or joined correctly.</li>
<li>When you use Compress PDF.</li>
</ul>
<p>In both cases the file is processed in memory, returned to you, and discarded. We do not save it to disk, keep a copy, or look at its contents, and it is not written to our logs.</p>

<h2>What stays in your browser</h2>
<ul>
<li>Your work in progress, so you can continue after closing the tab. It is stored in your browser (IndexedDB) and removed when you close the document.</li>
<li>Signatures you choose to save, and your theme preference (local storage).</li>
</ul>
<p>This data stays on your device. Clearing your browser’s site data removes it.</p>

<h2>What our servers log</h2>
<p>Like most websites, our web server records requests: IP address, time, page or API address, response size and browser type. We use these logs to keep the service secure and to limit abuse, and they are deleted after 14 days. Traffic passes through Cloudflare, which protects and speeds up the site.</p>

<h2>Usage counts</h2>
<p>To see which tools people use, the site counts page views, files loaded, downloads and errors. Each count records only the page and tool, the referring website’s domain, a rough device type (phone, tablet or computer) and the country Cloudflare reports. It never includes your files, file names, text or anything you type, and it sets no cookies. To count each visitor once a day, your IP address and browser type are turned into a one-way code with a random value that changes daily; the IP address itself is not stored, and the codes are deleted the next day. If your browser sends Do Not Track or Global Privacy Control, nothing is counted.</p>

<h2>Fonts</h2>
<p>When you use Google Fonts in the editor, your browser loads them from Google’s font servers, and our server downloads font files from Google. Google receives your IP address when your browser loads a font. See <a href="https://policies.google.com/privacy">Google’s privacy policy</a>.</p>

<h2>Advertising and cookies</h2>
<p>We show ads from Google AdSense on some pages, for example when your PDF is ready to download. Ads are never shown inside the editor while you work.</p>
<ul>
<li>Third-party vendors, including Google, use cookies to serve ads based on your previous visits to this and other websites.</li>
<li>Google’s use of advertising cookies enables it and its partners to serve ads to you based on your visits to this site and other sites on the internet.</li>
<li>You can opt out of personalised advertising in <a href="https://adssettings.google.com">Google Ads Settings</a>, or opt out of some third-party vendors’ cookies at <a href="https://www.aboutads.info/choices/">aboutads.info</a>.</li>
<li>Visitors in the European Economic Area, the UK and Switzerland are asked for consent through Google’s consent message before personalised ads are shown.</li>
</ul>
<p>Learn more in <a href="https://policies.google.com/technologies/partner-sites">how Google uses information from sites that use its services</a>.</p>

<h2>Other services</h2>
<p>The “Buy me a coffee” button is provided by Buy Me a Coffee and loads from their servers. If you choose to support us there, their privacy policy applies.</p>

<h2>Children</h2>
<p>${BRAND} is not directed at children under 13, and we do not knowingly collect their information.</p>

<h2>Changes</h2>
<p>If we change how we handle information, we will update this page and the date at the top.</p>

<h2>Contact</h2>
${contactLine}`,
  },

  terms: {
    slug: 'terms',
    title: `Terms of use | ${BRAND}`,
    description: 'The terms for using editor, the free online PDF editor.',
    h1: 'Terms of use',
    html: `
<p class="muted">Last updated ${LEGAL_UPDATED}.</p>

<h2>Using ${BRAND}</h2>
<p>${BRAND} is a free tool for editing, signing, merging and compressing PDF files. By using it you agree to these terms. If you do not agree, please do not use the service.</p>

<h2>Your content</h2>
<ul>
<li>You keep all rights to your files. We do not claim ownership of anything you upload or create.</li>
<li>Only edit, sign or share documents you have the right to. You are responsible for your documents and how you use them.</li>
<li>Do not use ${BRAND} to forge documents or signatures, commit fraud, or break any law.</li>
</ul>

<h2>Signatures</h2>
<p>Signatures added with ${BRAND} are images placed on the page. They are not certified digital signatures. Whether they are accepted depends on the document and on the people or laws involved.</p>

<h2>Fair use</h2>
<p>To keep the service free and fast for everyone, some features have limits: replacing existing text works on PDFs of up to 5 pages and 15 MB, and compression on PDFs of up to 30 MB and 100 pages. Automated or abusive use, including attempts to overload the service, is not allowed and may be blocked.</p>

<h2>No warranty</h2>
<p>${BRAND} is provided “as is”. We work to make it reliable, but we do not guarantee that it is error-free or always available, or that results will be exactly what you expect. Keep a copy of your original files.</p>

<h2>Liability</h2>
<p>To the extent the law allows, we are not liable for any loss or damage arising from using ${BRAND}, including lost data or documents.</p>

<h2>Changes</h2>
<p>We may change or discontinue features, and update these terms. The date at the top shows when they last changed.</p>

<h2>Law</h2>
<p>These terms are governed by the laws of India.</p>

<h2>Contact</h2>
${contactLine}`,
  },
};
