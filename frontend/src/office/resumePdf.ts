// Draws a resume as a one-column PDF with real text, so applicant tracking
// systems can read it. Same layout as the on-screen preview.

import { hexColor, INK, MUTED, newDoc, wrap, Writer } from './pdf';
import { bullets, contactParts, dateRange, entryHasContent, listItems, sectionHasContent } from './resume';
import type { Resume } from './resume';

export async function resumePdf(r: Resume, fontBytes?: [ArrayBuffer | Uint8Array, ArrayBuffer | Uint8Array]): Promise<Uint8Array> {
  const { doc, fonts } = await newDoc(r.name ? `${r.name} resume` : 'Resume', fontBytes);
  if (r.name) doc.setAuthor(r.name);
  const w = new Writer(doc, fonts, r.paper, 50, 50);
  const { regular, bold } = fonts;
  const accent = hexColor(r.accent);
  const m = w.margin;
  const cw = w.contentWidth;

  /* ---- name, headline and contact line ---- */
  if (r.name.trim()) {
    w.paragraph(r.name, 22, { font: bold, lineHeight: 1.2 });
    w.y += 2;
  }
  if (r.headline.trim()) w.paragraph(r.headline, 11.5, { color: MUTED, lineHeight: 1.35 });
  const contact = contactParts(r);
  if (contact.length) {
    w.y += 3;
    w.paragraph(contact.join('  ·  '), 9, { color: MUTED, lineHeight: 1.5 });
  }
  w.y += 8;
  w.line(m, w.y, m + cw, accent, 1.25);
  w.y += 16;

  const heading = (text: string) => {
    w.need(44); // keep a heading with the first lines under it
    w.text(text.toUpperCase(), m, w.y, 9.5, { font: bold, color: accent });
    w.y += 18;
  };

  if (r.summary.trim()) {
    heading('Summary');
    w.paragraph(r.summary, 9.5, { lineHeight: 1.45 });
    w.y += 12;
  }

  for (const s of r.sections) {
    if (!sectionHasContent(s)) continue;
    heading(s.heading || 'Section');
    if (s.kind === 'list') {
      w.paragraph(listItems(s.text).join('  ·  '), 9.5, { lineHeight: 1.5 });
    } else if (s.kind === 'text') {
      w.paragraph(s.text, 9.5, { lineHeight: 1.45 });
    } else {
      s.entries.filter(entryHasContent).forEach((e, k) => {
        if (k) w.y += 8;
        const dates = dateRange(e.start, e.end);
        const dw = dates ? regular.widthOfTextAtSize(dates, 9) + 12 : 0;
        const titleLines = wrap(e.title || e.org, bold, 10.5, cw - dw);
        if (!titleLines.length && dates) titleLines.push('');
        const sub = [e.title ? e.org : '', e.location].map((x) => x.trim()).filter(Boolean).join(' · ');
        const points = bullets(e.details);
        // Keep the title, the line under it and the first point together.
        w.need(titleLines.length * 14 + (sub ? 14 : 0) + (points.length ? 14 : 0));
        const top = w.y;
        titleLines.forEach((line, i) => w.text(line, m, top + i * 14, 10.5, { font: bold }));
        if (dates) w.text(dates, m, top + 1, 9, { color: MUTED, align: 'right', width: cw });
        w.y = top + titleLines.length * 14;
        if (sub) w.paragraph(sub, 9.5, { color: MUTED, lineHeight: 1.45 });
        if (points.length) w.y += 2;
        for (const p of points) {
          const lines = wrap(p, regular, 9.5, cw - 12);
          w.need(lines.length * 13.5);
          w.text('•', m + 1, w.y, 9.5, { color: INK });
          lines.forEach((line, i) => w.text(line, m + 12, w.y + i * 13.5, 9.5));
          w.y += lines.length * 13.5 + 1;
        }
      });
    }
    w.y += 14;
  }

  w.pageNumbers();
  return doc.save();
}
