// What the report / support / request form offers: the kinds of message, the apps
// and each app's tools. editor's tools come from platform/tools.ts, so a new tool
// shows up in the form by itself. The server keeps the same list in
// backend/feedback/catalog.json (feedback.test.ts fails when the two differ).

import { CATEGORIES, TOOLS } from '../platform/tools';
import type { ToolPageData } from '../seo/pages';
import { pageList } from '../seo/pages';

export type FeedbackType = 'bug' | 'support' | 'feature' | 'other';

export interface FeedbackKind {
  id: FeedbackType;
  /** Page address that opens the form on this kind. */
  slug: string;
  /** Short label for the kind picker. */
  label: string;
  h1: string;
  lead: string;
  titlePlaceholder: string;
  detailsLabel: string;
  detailsPlaceholder: string;
}

export const KINDS: FeedbackKind[] = [
  {
    id: 'bug',
    slug: 'report',
    label: 'Report a problem',
    h1: 'Report a problem',
    lead: 'Something broken or not working as it should? Tell us and we’ll look into it.',
    titlePlaceholder: 'For example: Resize makes my photo blurry',
    detailsLabel: 'What happened?',
    detailsPlaceholder: 'What did you do, what did you expect, and what happened instead?',
  },
  {
    id: 'support',
    slug: 'support',
    label: 'Get help',
    h1: 'Get help',
    lead: 'Stuck on something? Ask a question and we’ll help you out.',
    titlePlaceholder: 'For example: How do I sign a PDF on my phone?',
    detailsLabel: 'Your question',
    detailsPlaceholder: 'What are you trying to do, and where did you get stuck?',
  },
  {
    id: 'feature',
    slug: 'request',
    label: 'Request a feature',
    h1: 'Request a feature',
    lead: 'Missing a tool or an option? Tell us what would make your work easier.',
    titlePlaceholder: 'For example: Add page numbers to PDFs',
    detailsLabel: 'What would you like?',
    detailsPlaceholder: 'What should it do, and how would you use it?',
  },
  {
    id: 'other',
    slug: 'feedback',
    label: 'Other feedback',
    h1: 'Send feedback',
    lead: 'Anything else on your mind? We read every message.',
    titlePlaceholder: 'A short summary',
    detailsLabel: 'Your message',
    detailsPlaceholder: 'Tell us more.',
  },
];

export const kindBySlug = (slug: string) => KINDS.find((k) => k.slug === slug);
export const kindById = (id: string | null | undefined) => KINDS.find((k) => k.id === id);

export interface FeatureGroup {
  name: string;
  features: { id: string; name: string }[];
}

export interface FeedbackApp {
  id: string;
  name: string;
  /** The picker's options: a general choice, the tools grouped, then "Something else". */
  groups: FeatureGroup[];
}

const GENERAL = (name: string) => ({ id: 'general', name });
const OTHER = { id: 'other', name: 'Something else' };

export const APPS: FeedbackApp[] = [
  {
    id: 'editor',
    name: 'editor',
    groups: [
      { name: '', features: [GENERAL('Whole site')] },
      ...CATEGORIES.map((c) => ({
        name: c.name,
        features: TOOLS.filter((t) => t.category === c.id).map((t) => ({ id: t.id, name: t.name })),
      })).filter((g) => g.features.length > 0),
      { name: '', features: [OTHER] },
    ],
  },
  {
    id: 'mdify',
    name: 'mdify',
    groups: [{ name: '', features: [GENERAL('Whole app'), OTHER] }],
  },
];

export const appById = (id: string | null | undefined) => APPS.find((a) => a.id === id);
export const featuresOf = (app: FeedbackApp) => app.groups.flatMap((g) => g.features);

/** Which editor tool a tool page belongs to, for its "Report a problem" link. */
export function featureForPage(page: ToolPageData, pages: ToolPageData[] = pageList): string {
  const direct = TOOLS.find((t) => t.href === `/${page.slug}`);
  if (direct) return direct.id;
  if ((page.kind === 'image' && page.image) || (page.kind === 'pdftool' && page.pdfTool)) {
    // Presets (/heic-to-jpg, /pdf-to-jpg …) belong to the tool page that opens the same tool.
    const same = (p: ToolPageData) => (page.kind === 'image' ? p.image === page.image : p.pdfTool === page.pdfTool);
    const owner = pages.find((p) => p.kind === page.kind && same(p) && TOOLS.some((t) => t.href === `/${p.slug}`));
    const tool = owner && TOOLS.find((t) => t.href === `/${owner.slug}`);
    if (tool) return tool.id;
  }
  if (page.kind === 'editor') return 'pdf-editor';
  return 'general';
}

/** Link to the form, opened on a kind, app and feature; `from` is the page the link sits on. */
export function feedbackHref(kind: FeedbackType, feature = 'general', from = '', app = 'editor') {
  const q = new URLSearchParams({ app });
  if (feature !== 'general') q.set('feature', feature);
  if (from.startsWith('/')) q.set('from', from);
  return `/${kindById(kind)!.slug}?${q.toString()}`;
}
