// Resume builder: fill in the sections, see the resume beside them, download a
// PDF with real text or print it. Kept in this browser; a JSON backup can be
// downloaded and opened again.

import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Download, FileDown, FolderOpen, Plus, Printer, Sparkles, Trash2, X } from 'lucide-react';
import { ColorField, Privacy, Seg } from '../image/Shell';
import { pickFile } from '../../actions';
import { blankEntry, blankResume, bullets, contactParts, dateRange, entryHasContent, listItems, normalizeResume, rid, sampleResume, sectionHasContent } from '../../office/resume';
import type { Entry, Resume, Section } from '../../office/resume';
import { missingChars, pdfName } from '../../office/chars';
import { Area, Field, Input, SavedNote, download, toast, useDraft, usePrint } from './common';

export function ResumeSheet({ r }: { r: Resume }) {
  const contact = contactParts(r);
  return (
    <article className={`sheet cv-sheet ${r.paper}`} style={{ ['--sheet-accent' as string]: r.accent }}>
      <header className="cv-head">
        {r.name && <h2>{r.name}</h2>}
        {r.headline && <p className="cv-headline">{r.headline}</p>}
        {contact.length > 0 && <p className="cv-contact">{contact.join('  ·  ')}</p>}
      </header>
      {r.summary.trim() && (
        <section>
          <h3>Summary</h3>
          <p className="sh-pre">{r.summary}</p>
        </section>
      )}
      {r.sections.filter(sectionHasContent).map((s) => (
        <section key={s.id}>
          <h3>{s.heading || 'Section'}</h3>
          {s.kind === 'list' && <p>{listItems(s.text).join('  ·  ')}</p>}
          {s.kind === 'text' && <p className="sh-pre">{s.text}</p>}
          {s.kind === 'entries' &&
            s.entries.filter(entryHasContent).map((e) => {
              const sub = [e.title ? e.org : '', e.location].map((x) => x.trim()).filter(Boolean).join(' · ');
              const points = bullets(e.details);
              return (
                <div className="cv-entry" key={e.id}>
                  <div className="cv-entry-top">
                    <strong>{e.title || e.org}</strong>
                    <span>{dateRange(e.start, e.end)}</span>
                  </div>
                  {sub && <p className="cv-sub">{sub}</p>}
                  {points.length > 0 && (
                    <ul>
                      {points.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
        </section>
      ))}
    </article>
  );
}

const KIND_LABEL: Record<Section['kind'], string> = { entries: 'Entries', list: 'List', text: 'Paragraph' };

function move<T>(list: T[], i: number, by: number): T[] {
  const j = i + by;
  if (j < 0 || j >= list.length) return list;
  const out = list.slice();
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

export default function ResumeBuilder() {
  const [r, setR, saveFailed] = useDraft('resume', normalizeResume, blankResume);
  const [busy, setBusy] = useState(false);
  const { print, portal } = usePrint(r.paper);
  const set = <K extends keyof Resume>(key: K, value: Resume[K]) => setR((cur) => ({ ...cur, [key]: value }));
  const setSection = (id: string, patch: Partial<Section>) => setR((cur) => ({ ...cur, sections: cur.sections.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
  const setEntry = (sid: string, eid: string, patch: Partial<Entry>) =>
    setR((cur) => ({ ...cur, sections: cur.sections.map((s) => (s.id === sid ? { ...s, entries: s.entries.map((e) => (e.id === eid ? { ...e, ...patch } : e)) } : s)) }));

  const missing = useMemo(() => missingChars(JSON.stringify([r.name, r.headline, r.email, r.phone, r.location, r.links, r.summary, r.sections])), [r]);
  const empty = !r.name && !r.summary && !r.sections.some(sectionHasContent);

  const downloadPdf = async () => {
    setBusy(true);
    try {
      const { resumePdf } = await import('../../office/resumePdf');
      download(pdfName(r.name || 'Resume', r.name ? 'resume' : ''), await resumePdf(r), 'application/pdf');
    } catch (e) {
      toast((e as Error).message || 'The PDF couldn’t be made.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const openBackup = async () => {
    const [file] = await pickFile('application/json,.json');
    if (!file) return;
    try {
      setR(normalizeResume(JSON.parse(await file.text())));
      toast('Resume opened.', 'ok');
    } catch {
      toast('That file isn’t a resume backup from this page.', 'error');
    }
  };

  const addSection = (kind: Section['kind']) =>
    setR((cur) => ({
      ...cur,
      sections: [...cur.sections, { id: rid(), kind, heading: kind === 'list' ? 'Languages' : kind === 'text' ? 'Interests' : 'Projects', entries: kind === 'entries' ? [blankEntry()] : [], text: '' }],
    }));

  return (
    <div className="off wide">
      <div className="off-bar">
        <button className="btn primary" onClick={downloadPdf} disabled={busy || empty}>
          {busy ? <span className="spin" /> : <Download size={15} strokeWidth={1.75} />} Download PDF
        </button>
        <button className="btn outline" onClick={() => print(<ResumeSheet r={r} />)} disabled={empty}>
          <Printer size={15} strokeWidth={1.5} /> Print
        </button>
        <span className="grow" />
        {empty && (
          <button className="btn" onClick={() => setR(sampleResume())}>
            <Sparkles size={15} strokeWidth={1.5} /> Fill in an example
          </button>
        )}
        <button className="btn" onClick={() => download(`${(r.name || 'resume').replace(/[\\/:*?"<>|]+/g, '-')} backup.json`, JSON.stringify(r, null, 2), 'application/json')}>
          <FileDown size={15} strokeWidth={1.5} /> Save backup
        </button>
        <button className="btn" onClick={openBackup}>
          <FolderOpen size={15} strokeWidth={1.5} /> Open backup
        </button>
        <button className="btn danger" onClick={() => confirm('Clear this resume and start over?') && setR(blankResume())}>
          <Trash2 size={15} strokeWidth={1.5} /> Clear
        </button>
      </div>
      {missing.length > 0 && (
        <p className="off-warn">
          The PDF font can’t draw {missing.slice(0, 6).join(' ')}
          {missing.length > 6 ? ' …' : ''}. Use Print and choose Save as PDF to keep those letters.
        </p>
      )}

      <div className="off-split">
        <div className="off-form">
          <fieldset>
            <legend>About you</legend>
            <div className="off-grid">
              <Field label="Full name">
                <Input value={r.name} onChange={(v) => set('name', v)} autoComplete="name" />
              </Field>
              <Field label="Headline">
                <Input value={r.headline} onChange={(v) => set('headline', v)} placeholder="Product designer" />
              </Field>
              <Field label="Email">
                <Input type="email" value={r.email} onChange={(v) => set('email', v)} autoComplete="email" />
              </Field>
              <Field label="Phone">
                <Input type="tel" value={r.phone} onChange={(v) => set('phone', v)} autoComplete="tel" />
              </Field>
              <Field label="Location">
                <Input value={r.location} onChange={(v) => set('location', v)} placeholder="City, country" />
              </Field>
              <Field label="Links">
                <Input value={r.links} onChange={(v) => set('links', v)} placeholder="site.com · linkedin.com/in/you" />
              </Field>
            </div>
            <Field label="Summary" wide>
              <Area value={r.summary} onChange={(v) => set('summary', v)} rows={3} placeholder="Two or three sentences about what you do best" />
            </Field>
          </fieldset>

          {r.sections.map((s, si) => (
            <fieldset key={s.id} className="off-section">
              <div className="off-section-head">
                <input className="off-input heading" value={s.heading} onChange={(e) => setSection(s.id, { heading: e.target.value })} aria-label="Section heading" />
                <span className="muted small">{KIND_LABEL[s.kind]}</span>
                <span className="grow" />
                <button className="btn icon" aria-label={`Move ${s.heading || 'section'} up`} disabled={si === 0} onClick={() => set('sections', move(r.sections, si, -1))}>
                  <ArrowUp size={14} strokeWidth={1.75} />
                </button>
                <button className="btn icon" aria-label={`Move ${s.heading || 'section'} down`} disabled={si === r.sections.length - 1} onClick={() => set('sections', move(r.sections, si, 1))}>
                  <ArrowDown size={14} strokeWidth={1.75} />
                </button>
                <button
                  className="btn icon danger"
                  aria-label={`Remove ${s.heading || 'section'}`}
                  onClick={() => (!sectionHasContent(s) || confirm(`Remove the ${s.heading || 'section'} section?`)) && set('sections', r.sections.filter((x) => x.id !== s.id))}
                >
                  <Trash2 size={14} strokeWidth={1.5} />
                </button>
              </div>
              {s.kind === 'list' && <Area value={s.text} onChange={(v) => setSection(s.id, { text: v })} rows={2} aria-label={s.heading} placeholder="Separate items with commas" />}
              {s.kind === 'text' && <Area value={s.text} onChange={(v) => setSection(s.id, { text: v })} rows={3} aria-label={s.heading} />}
              {s.kind === 'entries' && (
                <>
                  {s.entries.map((e, ei) => (
                    <div className="off-entry" key={e.id}>
                      <div className="off-grid">
                        <Field label="Title">
                          <Input value={e.title} onChange={(v) => setEntry(s.id, e.id, { title: v })} placeholder="Job title, degree or project" />
                        </Field>
                        <Field label="Organisation">
                          <Input value={e.org} onChange={(v) => setEntry(s.id, e.id, { org: v })} placeholder="Company or school" />
                        </Field>
                        <Field label="Start">
                          <Input value={e.start} onChange={(v) => setEntry(s.id, e.id, { start: v })} placeholder="Mar 2022" />
                        </Field>
                        <Field label="End">
                          <Input value={e.end} onChange={(v) => setEntry(s.id, e.id, { end: v })} placeholder="Present" />
                        </Field>
                        <Field label="Location">
                          <Input value={e.location} onChange={(v) => setEntry(s.id, e.id, { location: v })} />
                        </Field>
                      </div>
                      <Field label="Points (one per line)" wide>
                        <Area value={e.details} onChange={(v) => setEntry(s.id, e.id, { details: v })} rows={3} placeholder="What you did and what came of it" />
                      </Field>
                      <div className="off-entry-acts">
                        <button className="btn icon" aria-label="Move up" disabled={ei === 0} onClick={() => setSection(s.id, { entries: move(s.entries, ei, -1) })}>
                          <ArrowUp size={14} strokeWidth={1.75} />
                        </button>
                        <button className="btn icon" aria-label="Move down" disabled={ei === s.entries.length - 1} onClick={() => setSection(s.id, { entries: move(s.entries, ei, 1) })}>
                          <ArrowDown size={14} strokeWidth={1.75} />
                        </button>
                        <button className="btn" onClick={() => setSection(s.id, { entries: s.entries.filter((x) => x.id !== e.id) })}>
                          <X size={14} strokeWidth={1.75} /> Remove
                        </button>
                      </div>
                    </div>
                  ))}
                  <button className="btn outline" onClick={() => setSection(s.id, { entries: [...s.entries, blankEntry()] })}>
                    <Plus size={15} strokeWidth={1.75} /> Add to {s.heading || 'section'}
                  </button>
                </>
              )}
            </fieldset>
          ))}

          <div className="off-row">
            <span className="muted small">Add a section:</span>
            <button className="btn outline" onClick={() => addSection('entries')}>
              <Plus size={14} strokeWidth={1.75} /> Entries
            </button>
            <button className="btn outline" onClick={() => addSection('list')}>
              <Plus size={14} strokeWidth={1.75} /> List
            </button>
            <button className="btn outline" onClick={() => addSection('text')}>
              <Plus size={14} strokeWidth={1.75} /> Paragraph
            </button>
          </div>

          <fieldset>
            <legend>Look</legend>
            <div className="off-row">
              <Seg
                label="Paper size"
                value={r.paper}
                onChange={(v) => set('paper', v)}
                options={[
                  { id: 'a4', label: 'A4' },
                  { id: 'letter', label: 'Letter' },
                ]}
              />
              <ColorField label="Accent color" value={r.accent} onChange={(v) => set('accent', v)} />
            </div>
          </fieldset>
          <SavedNote failed={saveFailed} />
        </div>

        <div className="off-preview" aria-label="Resume preview">
          <ResumeSheet r={r} />
        </div>
      </div>
      <Privacy>Your resume stays on this device. It is saved in this browser and the PDF is made here, not on a server.</Privacy>
      {portal}
    </div>
  );
}
