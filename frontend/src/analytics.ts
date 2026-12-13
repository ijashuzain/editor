// First-party, cookie-free usage counts for the admin dashboard (backend/analytics).
// Sends only: the page path, the tool's id, what kind of thing happened (page view,
// file loaded, download, error, crash) and the referring site's domain. Never file
// names, file contents, text, or anything typed. Nothing is stored in the browser.
// Visitors with Do Not Track or Global Privacy Control on send nothing.

export type Action = 'file' | 'export' | 'error' | 'crash';

const ENDPOINT = '/api/e';
/** Stop sending after this many actions on one page load, so a stuck loop can't flood the server. */
const MAX_ACTIONS = 60;
const MAX_ERRORS = 5;

let tool = '';
let started = false;
let actions = 0;
let errors = 0;

function allowed(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  if (!/^https?:$/.test(location.protocol)) return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string };
  const w = window as Window & { doNotTrack?: string };
  const dnt = nav.doNotTrack ?? w.doNotTrack ?? nav.msDoNotTrack;
  return !(dnt === '1' || dnt === 'yes' || nav.globalPrivacyControl === true || nav.webdriver);
}

function send(payload: Record<string, string>) {
  if (!allowed()) return;
  const body = JSON.stringify(payload);
  try {
    // A string goes as text/plain, which needs no preflight.
    if (navigator.sendBeacon?.(ENDPOINT, body)) return;
  } catch {
    /* fall through */
  }
  fetch(ENDPOINT, { method: 'POST', body, keepalive: true, credentials: 'omit' }).catch(() => {});
}

function path() {
  return location.pathname.slice(0, 120);
}

/** The referring site's domain only, and only when it is another site. */
function referrer(): string {
  try {
    const host = document.referrer ? new URL(document.referrer).hostname : '';
    return host && host !== location.hostname ? host : '';
  } catch {
    return '';
  }
}

/** Which tool later actions belong to (the page's tool, or the PDF editor once a PDF is open). */
export function setTool(id: string) {
  tool = id;
}

/** Count something a visitor did in the current tool. */
export function track(action: Action) {
  if (!started || actions >= MAX_ACTIONS) return;
  if (action === 'error' || action === 'crash') {
    if (errors >= MAX_ERRORS) return;
    errors++;
  }
  actions++;
  send({ k: 'action', p: path(), t: tool, a: action });
}

/** Count this page view and start listening for files dropped anywhere and for script crashes. */
export function startAnalytics(toolId: string) {
  if (started) return;
  started = true;
  tool = toolId;
  send({ k: 'view', p: path(), t: tool, r: referrer() });
  // Capture phase: drop zones stop the event, and this still sees it first.
  window.addEventListener(
    'drop',
    (e) => {
      if (e.dataTransfer?.files?.length) track('file');
    },
    true,
  );
  window.addEventListener('error', (e) => {
    // Only crashes in our own scripts; ads and widgets from other sites are not ours to count.
    if (e.filename && e.filename.startsWith(location.origin)) track('crash');
  });
}
