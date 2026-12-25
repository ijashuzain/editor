// The readable part of a landing page (how-to steps, benefits, FAQ, related links)
// and the rules a tool group's pages meet once their content pass is done.
//
// To give another tool group the same treatment: fill its pages in its *Pages.ts
// file (shared answers can live in a file like pdfFaq.ts), then add the group to
// CONTENT_PASS_DONE. content.test.ts then checks every page in it against
// contentGaps(), so later edits can't quietly drop a step or an FAQ.

/** What contentHtml() renders and the FAQPage and HowTo structured data describe. */
export interface PageContent {
  h1: string;
  /** Heading of the how-to steps, when "How to " + the h1 doesn't read well. */
  howTo?: string;
  intro: string;
  steps: string[];
  benefits: string[];
  faq: { q: string; a: string }[];
  related: string[];
}

/** Tool groups (platform categories) whose pages have had the content pass. */
export const CONTENT_PASS_DONE = ['pdf', 'image', 'calc', 'media', 'dev', 'office', 'text', 'everyday', 'design'] as const;

export const CONTENT_RULES = {
  steps: { min: 3, max: 5 },
  faq: { min: 5, max: 7 },
  related: { min: 3, max: 6 },
} as const;

/** Problems with a page's content, empty when it meets CONTENT_RULES. */
export function contentGaps(c: PageContent, exists: (slug: string) => boolean): string[] {
  const gaps: string[] = [];
  const range = (what: keyof typeof CONTENT_RULES, n: number) => {
    const { min, max } = CONTENT_RULES[what];
    if (n < min || n > max) gaps.push(`${n} ${what}, want ${min} to ${max}`);
  };
  range('steps', c.steps.length);
  range('faq', c.faq.length);
  range('related', c.related.length);
  const qs = c.faq.map((f) => f.q.trim().toLowerCase());
  if (new Set(qs).size !== qs.length) gaps.push('repeated FAQ question');
  for (const f of c.faq) if (!f.q.trim().endsWith('?') || f.a.trim().length < 10) gaps.push(`weak FAQ: ${f.q}`);
  for (const s of c.steps) if (!s.trim()) gaps.push('empty step');
  for (const r of c.related) if (!exists(r)) gaps.push(`related page missing: ${r}`);
  if (new Set(c.related).size !== c.related.length) gaps.push('repeated related link');
  return gaps;
}
