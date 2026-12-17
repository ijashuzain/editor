import { useEffect, useState } from 'react';
import { ArrowLeft, Eraser, FilePlus, FileText, Highlighter, Monitor, Moon, ShieldCheck, Signature, Sun, TextCursorInput, Type, Upload } from 'lucide-react';
import { pickFile, useTheme } from '../actions';
import { useEditor } from '../store';
import { Toasts } from './Toasts';
import { ToolCards } from './Tools';
import { applyHead, contentHtml, footerHtml, pdfHomeHead } from '../seo/render';
import { PDF_HOME } from '../seo/pages';

export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="5" y="3" width="22" height="26" rx="3" fill="var(--bg)" stroke="currentColor" strokeWidth="2" />
      <path d="M10 11h12M10 16h12M10 21h7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="m19 24 6-6 2 2-6 6h-2z" fill="var(--accent)" />
    </svg>
  );
}

const FEATURES = [
  { icon: TextCursorInput, title: 'Edit text', body: 'Click a line in the PDF and type over it.', href: '/edit-pdf' },
  { icon: Type, title: 'Add text', body: 'Fill in forms and add notes anywhere.', href: '/add-text-to-pdf' },
  { icon: Signature, title: 'Sign', body: 'Draw, type or upload your signature.', href: '/sign-pdf' },
  { icon: Highlighter, title: 'Mark up', body: 'Highlight, draw, add shapes and arrows.', href: '/draw-on-pdf' },
  { icon: Eraser, title: 'White-out', body: 'Cover anything you want hidden.', href: '/draw-on-pdf' },
  { icon: FileText, title: 'Images', body: 'Add logos, photos and stamps.', href: '/add-image-to-pdf' },
];

export async function samplePdf(): Promise<File> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const d = await PDFDocument.create();
  const bold = await d.embedFont(StandardFonts.HelveticaBold);
  const reg = await d.embedFont(StandardFonts.Helvetica);
  const serif = await d.embedFont(StandardFonts.TimesRoman);
  const ink = rgb(0.13, 0.13, 0.13);
  const muted = rgb(0.45, 0.45, 0.45);

  const p1 = d.addPage([595.28, 841.89]);
  p1.drawText('Service Agreement', { x: 56, y: 760, size: 26, font: bold, color: ink });
  p1.drawText('Between Example Studio and Example Client - Reference SA-2026-014', { x: 56, y: 736, size: 11, font: reg, color: muted });
  const body = [
    'This agreement sets out the services the studio will provide to the client,',
    'the fees for those services and the terms both parties agree to follow.',
    '',
    '1. Scope. The studio will design and build a web application as described',
    'in the attached proposal, including two rounds of revisions.',
    '',
    '2. Fees. The total fee is INR 1,20,000, payable in two equal instalments.',
    'Payment is due within 30 days of each invoice.',
    '',
    '3. Term. This agreement starts on 1 November 2026 and ends when the',
    'services are delivered and the final invoice is paid.',
  ];
  body.forEach((line, i) => line && p1.drawText(line, { x: 56, y: 690 - i * 20, size: 12, font: serif, color: ink }));
  p1.drawText('Client signature', { x: 56, y: 230, size: 10, font: reg, color: muted });
  p1.drawLine({ start: { x: 56, y: 250 }, end: { x: 266, y: 250 }, thickness: 0.8, color: muted });
  p1.drawText('Date', { x: 330, y: 230, size: 10, font: reg, color: muted });
  p1.drawLine({ start: { x: 330, y: 250 }, end: { x: 539, y: 250 }, thickness: 0.8, color: muted });

  const p2 = d.addPage([595.28, 841.89]);
  p2.drawText('Schedule A - Deliverables', { x: 56, y: 760, size: 20, font: bold, color: ink });
  ['Design system and screens', 'Web application build', 'Deployment and handover'].forEach((t, i) => {
    p2.drawText(`${i + 1}.  ${t}`, { x: 56, y: 710 - i * 26, size: 13, font: reg, color: ink });
  });
  p2.drawRectangle({ x: 56, y: 420, width: 483, height: 160, borderColor: rgb(0.85, 0.85, 0.85), borderWidth: 1, color: rgb(0.97, 0.97, 0.96) });
  p2.drawText('Notes', { x: 72, y: 556, size: 11, font: bold, color: muted });

  return new File([await d.save()], 'Sample agreement.pdf', { type: 'application/pdf' });
}

/** Cycles the theme: system, light, dark. */
export function ThemeButton() {
  const [theme, setTheme] = useTheme();
  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;
  return (
    <button
      className="btn icon"
      aria-label={`Theme: ${theme}`}
      data-tip={`Theme: ${theme}`}
      onClick={() => setTheme(theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system')}
    >
      <ThemeIcon size={16} strokeWidth={1.5} />
    </button>
  );
}

/** The PDF editor's home page, at /pdf. */
export function PdfHome() {
  const open = useEditor((s) => s.open);
  const newBlank = useEditor((s) => s.newBlank);
  const saved = useEditor((s) => s.saved);
  const restore = useEditor((s) => s.restore);
  const close = useEditor((s) => s.close);
  const busy = useEditor((s) => s.busy);
  const [over, setOver] = useState(false);

  useEffect(() => applyHead(null, pdfHomeHead()), []);

  const choose = async () => {
    const files = await pickFile('application/pdf,.pdf', true);
    if (files.length) open(files);
  };

  return (
    <div
      className="home"
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (e.dataTransfer.files.length) open([...e.dataTransfer.files]);
      }}
    >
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
        <span className="home-top-end">
          <ThemeButton />
        </span>
      </header>

      <main className="home-main">
        <h1>Edit any PDF.</h1>
        <p className="lead">Change text, sign, highlight and rearrange pages, then download. Your file is edited in this browser.</p>

        {saved && (
          <div className="resume">
            <FileText size={18} strokeWidth={1.5} />
            <div className="grow">
              <div>
                <b>{saved.fileName || 'Untitled'}</b>
              </div>
              <div className="muted" style={{ fontSize: 12.5 }}>
                {saved.doc.pages.length} {saved.doc.pages.length === 1 ? 'page' : 'pages'} · last edited {new Date(saved.savedAt).toLocaleString()}
              </div>
            </div>
            <button className="btn" onClick={close}>
              Discard
            </button>
            <button className="btn primary" onClick={restore}>
              Continue editing
            </button>
          </div>
        )}

        <div className={`drop${over ? ' over' : ''}`} role="button" tabIndex={0} onClick={choose} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && choose()}>
          {busy ? (
            <span className="busy" style={{ fontSize: 14 }}>
              <span className="spin" /> {busy}
            </span>
          ) : (
            <>
              <Upload className="drop-icon" size={32} strokeWidth={1.25} />
              <strong>Drop a PDF here</strong>
              <p>or click to choose a file</p>
            </>
          )}
        </div>

        <div className="home-row">
          <button className="btn outline" onClick={newBlank}>
            <FilePlus size={15} strokeWidth={1.5} /> Start with a blank page
          </button>
          <button className="btn outline" onClick={async () => open([await samplePdf()])}>
            <FileText size={15} strokeWidth={1.5} /> Try a sample
          </button>
        </div>

        <ToolCards />

        <div className="features">
          {FEATURES.map((f) => (
            <a key={f.title} className="feature" href={f.href}>
              <f.icon size={16} strokeWidth={1.5} />
              <div>
                <b>{f.title}</b>
                {f.body}
              </div>
            </a>
          ))}
        </div>

        <p className="privacy">
          <ShieldCheck size={15} strokeWidth={1.5} />
          Your file is edited in this browser. When you change existing text, the file is sent to our server once to replace it, then deleted. Nothing is stored.
        </p>

        <section className="seo" dangerouslySetInnerHTML={{ __html: contentHtml(PDF_HOME) }} />
      </main>
      <div dangerouslySetInnerHTML={{ __html: footerHtml() }} />
      <Toasts />
    </div>
  );
}
