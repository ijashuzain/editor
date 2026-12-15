# editor

A PDF editor. Open a PDF, edit it, download it. Editing happens in the browser; the file goes to the server only when edited text must be replaced, and the server keeps nothing.

## What it does

- **Edit text**: click a line of existing text and type over it. On download the server removes the original characters (a text-only redaction, so images and lines underneath stay) and draws the new text on the same baseline, in the original embedded font when it has every glyph needed, otherwise in a metric-compatible Liberation font. Malayalam, Hindi, Arabic and other scripts are shaped with HarfBuzz and Noto fonts.
- **Add**: text boxes, images, signatures (draw, type or upload), highlights, freehand drawing, rectangles, ellipses, lines, arrows and white-out.
- **Pages**: reorder by dragging thumbnails, rotate, duplicate, delete, insert blank pages or pages from another PDF.
- **Workflow**: undo and redo, multi-select, copy and paste, keyboard shortcuts, a Cmd/Ctrl+K command palette, zoom from 25% to 400%, light, dark and system themes.
- **Merge PDF**: combine several PDFs in any order, in the browser; or merge and keep editing.
- **Compress PDF**: three levels (lossless, 150 dpi, 96 dpi images) on the server. Text stays selectable; the result is never larger than the original. Up to 30 MB and 100 pages, one compression at a time.
- **Autosave**: work in progress is kept in IndexedDB in this browser and offered on the home screen as "Continue editing".

### Fonts

When you edit a line, the editor looks up the line's original font. If the PDF's embedded copy has every character you typed, that copy is reused. Otherwise it uses the same family from Google Fonts (Poppins, Roboto, Open Sans and the rest of the ~1,950 families), or a family with identical letter widths for common commercial fonts: Calibri → Carlito, Cambria → Caladea, Georgia → Gelasio, Arial → Arimo, Times New Roman → Tinos, Courier New → Cousine. Liberation fonts are the offline fallback. The on-screen preview loads the same family, and added text can use any Google font from the inspector's font picker.

The server downloads each font file from Google once and caches it (`/var/cache/editor/fonts`).

### How the work is split

Everything is drawn in the browser with pdf-lib, except edited lines of original text and text the built-in PDF fonts cannot draw. Those go to the server with the PDF the browser built; the server returns the finished file and keeps nothing.

The server only handles PDFs of up to 5 pages and 15 MB, to protect the shared VPS. Above that, or when the server cannot be reached, edited lines stay covered by a white box instead (the old words remain in the file's text layer), and the app says so when you download.

Password-protected PDFs cannot be opened.

## Platform home and adding tools

editor is growing into one site of many tools. The site root `/` is the platform home: a short headline and every tool, grouped by category, with the PDF editor first. The list comes from one file, `frontend/src/platform/tools.ts`; adding a tool is one entry there (name, one-line description, icon, category, and either an `href` or `status: 'soon'`). The PDF editor's own home page (drop a PDF, start blank, try a sample, continue editing) is at `/pdf`. A PDF dropped on `/` still opens in the editor, and unfinished work is offered there as "Continue editing" too.

## SEO landing pages

Each tool has its own page (`/edit-pdf`, `/sign-pdf`, `/merge-pdf`, `/resize-image`, `/whiteboard` and the rest). The copy lives in `frontend/src/seo/pages.ts`, `imagePages.ts`, `drawPages.ts`, `devPages.ts` and `mediaPages.ts`; which component an address shows is in `frontend/src/ui/routes.tsx`.

`npm run build` prerenders every page from the app's own components (`src/seo/ssr.tsx`), so the HTML crawlers get is exactly what the app shows (a test checks this). Each page gets its title, description, canonical URL, Open Graph and Twitter tags with a share picture, and structured data: WebSite and Organization on the home page; WebApplication, FAQPage, HowTo and BreadcrumbList on tool pages. The build also writes `404.html` (served with a 404 status and `noindex` for any address that is not a page), `sitemap.xml` and `robots.txt`. nginx redirects `/page/` to `/page`. Set `VITE_SITE_URL` at build time if the domain changes. Editor pages open the editor in their own tool (for example `/sign-pdf` opens the signature dialog).

Share pictures are in `frontend/public/og/`. After adding a page or changing a headline, run `npm run build` and then `python3 scripts/og-images.py` (needs Pillow) in `frontend/`, and commit the pictures and `src/seo/og.ts`. A page without its own picture uses `og/default.png`.

The PDF editor (pdf.js, pdf-lib, fontkit) loads only when a PDF is opened, so the home, image and whiteboard pages stay light.

## Video and audio tools

`/trim-video`, `/compress-video`, `/video-to-gif` and `/cut-audio` work on files the visitor picks from their own device; nothing is uploaded and nothing is fetched from other sites. The code is in `frontend/src/media/` (logic, with tests) and `frontend/src/ui/media/` (screens), and loads only on these pages.

- **Mediabunny** (MPL-2.0) reads and writes MP4, MOV, WebM, MKV, MP3, WAV and more, and uses the browser's own encoders and decoders (WebCodecs). There is no ffmpeg.wasm: its core is GPL, about 31 MB, and its fast build needs cross-origin isolation, which AdSense does not work with.
- **gifenc** (MIT) writes the GIFs.
- **@mediabunny/mp3-encoder** (MPL-2.0 wrapper around LAME, LGPL) loads only in browsers that have no MP3 encoder of their own, so the audio cutter can save MP3 everywhere.
- Fast trim copies the video as it is (no codecs needed, no quality loss; the clip starts at the key frame before the chosen start). Exact trim, compress and GIF need WebCodecs (recent Chrome, Edge, Safari and Firefox); older browsers get a clear message.
- The audio cutter decodes the whole file into memory, so very long files are refused with a message.
- nginx adds `media-src blob:` to the Content-Security-Policy on these four pages only (map in `deploy/nginx/editor-csp-map.conf`, kept in step with `mediaPages.ts` by a test), so the previews can play.

## Office tools

`/invoice-generator`, `/resume-builder`, `/csv-viewer`, `/excel-to-csv` and `/markdown-editor` run entirely in the browser. Logic (with tests) is in `frontend/src/office/`, screens in `frontend/src/ui/office/`, and both load only on these pages.

- Invoices and resumes are kept in the browser's localStorage only (keys start `editor.office.`); nothing typed is sent to the server. The resume builder can also save and open a JSON backup.
- PDFs are made with pdf-lib and contain real text. They use Noto Sans (SIL Open Font Licence, `public/fonts/`), subset by `scripts/subset-office-fonts.py` to Latin letters with their accents, punctuation and currency signs (including ₹). Letters outside that set show a note suggesting Print, then Save as PDF. Keep `PDF_CHARS` in `src/office/chars.ts` in step with the script.
- Print puts one sheet straight under `<body>` and hides the rest with print styles.
- Excel to CSV and the CSV viewer read `.xlsx`/`.xlsm` with our own small reader (`src/office/xlsx.ts`): the browser's `DecompressionStream` unzips it and `DOMParser` reads the XML. No spreadsheet library. Old binary `.xls` files are refused with a message to save as `.xlsx`.
- The Markdown editor uses markdown-it (MIT) with raw HTML turned off, so pasted HTML is shown as text and never runs.

## Report, support and request pages

`/report`, `/support`, `/request` and `/feedback` are one form (`frontend/src/ui/Feedback.tsx`) opened on a different kind: report a problem, get help, request a feature, other feedback. People pick the app and the tool (editor's tools come from `platform/tools.ts`), write a title and details, and can include their browser type. Every tool page links to the form with its tool already picked, and the footer links to it on every page.

The form posts to `POST /api/feedback` (`backend/feedback/`), which opens a GitHub issue titled `[Bug] …`, `[Help] …`, `[Request] …` or `[Feedback] …`, labelled with the kind (`bug`, `question`, `enhancement`, `feedback`), `app: <app>`, `tool: <tool>` and `from website`. The GitHub token lives only in the server's environment. A reply email is asked for, and put in the issue, only when that app's repository is private. Spam protection: a honeypot field, a minimum fill time, size limits, a same-site Origin check, per-address and site-wide hourly limits, duplicate detection, and nginx's limit on `/api/`.

The server keeps its own copy of the apps and tools in `backend/feedback/catalog.json`; `frontend/src/feedback/feedback.test.ts` fails when it differs from `platform/tools.ts`, so add a new tool to both.

Settings, in `/etc/editor/backend.env`:

| Variable | Default | What it does |
| --- | --- | --- |
| `GITHUB_FEEDBACK_TOKEN` | (empty: form says it is unavailable) | Fine-grained token, Issues read and write on the target repos |
| `FEEDBACK_DEFAULT_REPO` | `ijashuzain/editor` | Where reports go when an app has no repo of its own |
| `FEEDBACK_REPOS` | (none) | Per app, for example `mdify=owner/mdify` |
| `FEEDBACK_EMAIL_IN_ISSUE` | `auto` | `auto`: email only in private repos. `never`: never ask |
| `FEEDBACK_LIMIT_PER_HOUR` / `_PER_DAY` | `5` / `15` | Reports per address (per worker process) |
| `FEEDBACK_LIMIT_SITE_PER_HOUR` | `60` | Reports from everyone together (per worker process) |

## Layout

```
frontend/   React 18 + TypeScript + Vite app
  src/model/     document model and geometry (points, top-left origin, unrotated page space)
  src/pdf/       pdf.js rendering and text extraction, pdf-lib export, server client
  src/platform/  tools.ts: the tool list shown on the platform home
  src/ui/        Platform (/), Home (/pdf), Editor, PageView, Sidebar, Inspector, CommandPalette, SignatureDialog
  src/store.ts   Zustand store: document, undo history, selection, session autosave
backend/    Django + PyMuPDF service: text replacement, compression, fonts (stateless)
  analytics/          cookie-free usage counts (SQLite) and the admin dashboard at /admin/
  editing/engine.py   redaction, font reuse (rebuilds cmaps from ToUnicode), Liberation and Noto fallbacks
  editing/fonts/      Liberation fonts (SIL OFL)
deploy/     install for the shared VPS: nginx site, systemd unit, certbot
```

### API

`POST /api/replace-text` (multipart): `file` is the PDF, `edits` is a JSON list of
`{page, remove?: {x, y, w, h, base, size}, text, x, baseline, size, lineHeight, color, opacity, family, bold, italic, align, keepFont}`
in points from the top-left of the CropBox, unrotated. It returns the PDF and an `X-Editor-Report` header naming the font used for each edit. `POST /api/compress` (multipart `file`, `level` = low | recommended | strong) returns the smaller PDF with sizes in an `X-Editor-Compress` header. `POST /api/prepare` waits like a server download for downloads built in the browser. `GET /api/health` returns the limits.

Every download holds for a random 5–10 seconds on the server (after any real work, outside the compression lock, in a cheap gunicorn thread) while the "Preparing your PDF" panel shows the ad space. Change the range with `EDITOR_DELAY_MIN` and `EDITOR_DELAY_MAX` in `/etc/editor/backend.env`; set both to 0 to turn it off. `GET /api/fonts` lists Google Fonts families, `GET /api/fonts/match?name=…` maps PDF font names to families, and `GET /api/fonts/file?family=&weight=&italic=` serves a cached TrueType file.

## Usage counts and admin

`frontend/src/analytics.ts` sends one small beacon to `POST /api/e` for each page view and for each file loaded, download, error shown and script crash (with the page's tool). No cookies, no file data, and nothing at all when the browser sends Do Not Track or Global Privacy Control. The server (`backend/analytics/`) adds each event to per-day counters in SQLite (`/var/lib/editor/editor.sqlite3`); it never stores raw events, IP addresses or user agents. Daily unique visitors use a hash of a random daily salt, IP and user agent; salts and hashes are deleted after the day. Counts older than `ANALYTICS_KEEP_DAYS` (default 730) are deleted. Days follow `ANALYTICS_TIME_ZONE` (default Asia/Kolkata). `ANALYTICS_ENABLED=false` stops collecting.

The dashboard is at `/admin/` (staff sign-in, cookies limited to `/admin/`). Create the login on the server with `bash /opt/editor/app/deploy/manage.sh createsuperuser`; the database is migrated each time the service starts.

## Develop

```bash
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m pytest -q
DJANGO_SECRET_KEY=dev .venv/bin/gunicorn config.wsgi -b 127.0.0.1:8031 -w 2

cd frontend
npm install        # also copies pdf.js fonts and CMaps into public/pdfjs
npm run dev        # proxies /api to 127.0.0.1:8031
npm test
npm run build
```

## Deploy

`deploy/push.sh` runs both test suites, builds the frontend, copies the build, backend and deploy files to the VPS and runs `deploy/deploy_editor.sh`. That script:

- publishes the static app to `/opt/editor/www`, adding the new hashed files under `assets/` next to the old ones so pages left open during a deploy keep working; old hashed files no longer in the build are removed after 14 days (override with `EDITOR_ASSET_KEEP_DAYS`);
- installs the backend into `/opt/editor/venv`, writes `/etc/editor/backend.env` with a generated secret on first run, and runs it as the `editor-backend` systemd service on `127.0.0.1:8031` (override with `EDITOR_PORT`), capped at 700 MB of memory and 80% of a CPU;
- writes an nginx site for `editor.is-live.dev` (override with `EDITOR_HOST`) that proxies `/api/` with a per-client rate limit of 20 requests a minute;
- requests a Let's Encrypt certificate and health-checks the page, the pdf.js worker and the API.

```bash
deploy/push.sh root@162.35.172.32
```

Point the domain's DNS at the VPS first, or certbot will fail and the site will serve HTTP only.

## Licence note

The backend uses PyMuPDF, which is AGPL-3.0. Running it as a public service requires either publishing this project's source under the AGPL or a commercial licence from Artifex.
