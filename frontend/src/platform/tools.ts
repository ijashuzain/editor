// The tools listed on the platform home page (/). Adding a tool is one entry here:
// give it a category, a name, a one-line description and an icon, then either an
// `href` (live) or `status: 'soon'` (shown greyed out, not a link). Live tools are
// shown in the order they appear, grouped by category; the first live tool in the
// first category is shown wider as the featured tool.

import type { LucideIcon } from 'lucide-react';
import { FilePen, Files, Images, Minimize2, Signature, Workflow } from 'lucide-react';

export interface Category {
  id: string;
  name: string;
}

export interface PlatformTool {
  id: string;
  category: string;
  name: string;
  description: string;
  icon: LucideIcon;
  /** Where the tool lives. Leave out for a tool that is not ready yet. */
  href?: string;
  status?: 'live' | 'soon';
}

export const CATEGORIES: Category[] = [
  { id: 'pdf', name: 'PDF' },
  { id: 'image', name: 'Images' },
  { id: 'draw', name: 'Draw and plan' },
];

export const TOOLS: PlatformTool[] = [
  {
    id: 'pdf-editor',
    category: 'pdf',
    name: 'PDF editor',
    description: 'Change text, sign, highlight, add images and rearrange pages. Works on phone and desktop.',
    icon: FilePen,
    href: '/pdf',
  },
  { id: 'sign-pdf', category: 'pdf', name: 'Sign PDF', description: 'Draw, type or upload your signature.', icon: Signature, href: '/sign-pdf' },
  { id: 'merge-pdf', category: 'pdf', name: 'Merge PDF', description: 'Combine several PDFs into one, in any order.', icon: Files, href: '/merge-pdf' },
  { id: 'compress-pdf', category: 'pdf', name: 'Compress PDF', description: 'Shrink a PDF for email and upload limits.', icon: Minimize2, href: '/compress-pdf' },
  { id: 'image-tools', category: 'image', name: 'Image tools', description: 'Resize, compress and convert images.', icon: Images, status: 'soon' },
  { id: 'whiteboard', category: 'draw', name: 'Whiteboard', description: 'Sketch ideas and mind maps on an open canvas.', icon: Workflow, status: 'soon' },
];

export const isLive = (t: PlatformTool) => t.status !== 'soon' && !!t.href;

/** Live tools grouped by category, in config order; empty categories are left out. */
export function liveSections(tools = TOOLS, categories = CATEGORIES) {
  return categories
    .map((c) => ({ category: c, tools: tools.filter((t) => t.category === c.id && isLive(t)) }))
    .filter((s) => s.tools.length > 0);
}

export const comingSoon = (tools = TOOLS) => tools.filter((t) => !isLive(t));
