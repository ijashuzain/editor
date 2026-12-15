// The resume builder's data. Kept in this browser only (localStorage), and in a
// JSON file the visitor downloads themselves if they want a backup.

import type { Paper } from './invoice';

export interface Entry {
  id: string;
  /** Job title, degree or project name. */
  title: string;
  /** Company, school or link. */
  org: string;
  location: string;
  start: string;
  end: string;
  /** One point per line; shown as bullets. */
  details: string;
}

export interface Section {
  id: string;
  kind: 'entries' | 'list' | 'text';
  heading: string;
  entries: Entry[];
  /** For list sections (skills, languages): comma or line separated. For text sections: a paragraph. */
  text: string;
}

export interface Resume {
  name: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  links: string;
  summary: string;
  sections: Section[];
  accent: string;
  paper: Paper;
}

let seq = 0;
export const rid = () => `r${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const blankEntry = (): Entry => ({ id: rid(), title: '', org: '', location: '', start: '', end: '', details: '' });

export function blankResume(): Resume {
  return {
    name: '',
    headline: '',
    email: '',
    phone: '',
    location: '',
    links: '',
    summary: '',
    sections: [
      { id: rid(), kind: 'entries', heading: 'Experience', entries: [blankEntry()], text: '' },
      { id: rid(), kind: 'entries', heading: 'Education', entries: [blankEntry()], text: '' },
      { id: rid(), kind: 'list', heading: 'Skills', entries: [], text: '' },
    ],
    accent: '#1f2937',
    paper: typeof navigator !== 'undefined' && /^en-(US|CA)$/i.test(navigator.language) ? 'letter' : 'a4',
  };
}

/** A filled-in example, so people can see what a finished resume looks like. */
export function sampleResume(): Resume {
  return {
    ...blankResume(),
    name: 'Asha Menon',
    headline: 'Product designer',
    email: 'asha@example.com',
    phone: '+91 98765 43210',
    location: 'Kochi, India',
    links: 'asha.design · linkedin.com/in/asha',
    summary: 'Product designer with six years of experience shaping web and mobile apps, from early research to polished, accessible interfaces.',
    sections: [
      {
        id: rid(),
        kind: 'entries',
        heading: 'Experience',
        text: '',
        entries: [
          {
            id: rid(),
            title: 'Senior product designer',
            org: 'Northwind Labs',
            location: 'Remote',
            start: 'Mar 2022',
            end: 'Present',
            details: 'Led the redesign of the checkout flow, lifting completed orders by 18%\nBuilt and documented a design system used by four product teams\nRan weekly research sessions with customers',
          },
          {
            id: rid(),
            title: 'Product designer',
            org: 'Brightside Apps',
            location: 'Bengaluru',
            start: 'Jun 2019',
            end: 'Feb 2022',
            details: 'Designed the first version of a budgeting app with 200,000 users\nWorked with engineers to ship weekly',
          },
        ],
      },
      {
        id: rid(),
        kind: 'entries',
        heading: 'Education',
        text: '',
        entries: [{ id: rid(), title: 'B.Des, Communication design', org: 'National Institute of Design', location: 'Ahmedabad', start: '2015', end: '2019', details: '' }],
      },
      { id: rid(), kind: 'list', heading: 'Skills', entries: [], text: 'Figma, Prototyping, User research, Design systems, Accessibility, HTML and CSS' },
      { id: rid(), kind: 'list', heading: 'Languages', entries: [], text: 'English, Malayalam, Hindi' },
    ],
  };
}

/** Bullet lines of an entry's details, without empty lines or typed bullet marks. */
export const bullets = (details: string) =>
  details
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*([-*•·]|\d+[.)])\s+/, '').trim())
    .filter(Boolean);

/** Items of a list section: split on commas or new lines. */
export const listItems = (text: string) =>
  text
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

/** "Mar 2022 – Present", "2019", or "" when both are empty. */
export function dateRange(start: string, end: string): string {
  const a = start.trim();
  const b = end.trim();
  return a && b ? `${a} – ${b}` : a || b;
}

/** The contact line: email, phone, location and links, joined with dots. */
export function contactParts(r: Resume): string[] {
  return [r.email, r.phone, r.location, ...r.links.split(/\s*[·|\n]\s*/)].map((s) => s.trim()).filter(Boolean);
}

/** A section with nothing filled in is left out of the PDF and the preview. */
export function sectionHasContent(s: Section): boolean {
  if (s.kind !== 'entries') return !!s.text.trim();
  return s.entries.some(entryHasContent);
}
export const entryHasContent = (e: Entry) => !!(e.title.trim() || e.org.trim() || e.details.trim() || e.start.trim() || e.end.trim());

export function normalizeResume(v: unknown): Resume {
  const base = blankResume();
  if (!v || typeof v !== 'object') return base;
  const o = v as Partial<Resume>;
  const str = (x: unknown) => (typeof x === 'string' ? x : '');
  const entry = (e: Partial<Entry> | undefined): Entry => ({
    id: rid(),
    title: str(e?.title),
    org: str(e?.org),
    location: str(e?.location),
    start: str(e?.start),
    end: str(e?.end),
    details: str(e?.details),
  });
  return {
    name: str(o.name),
    headline: str(o.headline),
    email: str(o.email),
    phone: str(o.phone),
    location: str(o.location),
    links: str(o.links),
    summary: str(o.summary),
    sections: Array.isArray(o.sections)
      ? o.sections.slice(0, 30).map((s) => ({
          id: rid(),
          kind: s?.kind === 'list' || s?.kind === 'text' ? s.kind : 'entries',
          heading: str(s?.heading),
          entries: Array.isArray(s?.entries) ? s.entries.slice(0, 50).map(entry) : [],
          text: str(s?.text),
        }))
      : base.sections,
    accent: typeof o.accent === 'string' && /^#[0-9a-f]{6}$/i.test(o.accent) ? o.accent : base.accent,
    paper: o.paper === 'letter' ? 'letter' : o.paper === 'a4' ? 'a4' : base.paper,
  };
}
