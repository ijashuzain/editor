// Landing pages for the drawing and planning tools. Same rules as pages.ts:
// titles under ~60 characters, descriptions under ~155, and answers that match
// what the tool really does.

import type { ToolPageData } from './pages';

export const drawToolPages: Record<string, ToolPageData> = {
  whiteboard: {
    slug: 'whiteboard',
    kind: 'whiteboard',
    group: 'draw',
    name: 'Whiteboard',
    title: 'Free Online Whiteboard — Draw, Sticky Notes | editor',
    description:
      'A free online whiteboard: draw, add shapes, arrows, text, sticky notes and images on an endless canvas. Saved on your device. Export PNG, SVG or PDF.',
    h1: 'Free online whiteboard',
    howTo: 'How to use the online whiteboard',
    intro:
      'Sketch ideas, plan a project or draw a mind map on an endless canvas. Boards save in your browser as you go, with no account and nothing to install.',
    steps: [
      'Select New board.',
      'Pick a tool to draw, add shapes, arrows, text or sticky notes, or paste and drop images.',
      'Select Export to download a PNG, SVG or PDF, or a board file to open again later.',
    ],
    benefits: [
      'Endless canvas that zooms from 10% to 800%',
      'Arrows stay attached to shapes and notes when you move them',
      'Works with a mouse, a trackpad, touch and a stylus, with pen pressure',
      'Saved on this device only; nothing is uploaded',
    ],
    faq: [
      {
        q: 'Is this whiteboard free?',
        a: 'Yes. Every tool and every export is free, with no signup, no watermark and no limit on boards.',
      },
      {
        q: 'Where are my boards saved?',
        a: 'In this browser on this device, every time you change something. They are never sent to a server. To move a board to another device or keep a backup, use Export and choose Board file, then open that file here.',
      },
      {
        q: 'Can I make a mind map or a flowchart?',
        a: 'Yes. Add shapes or sticky notes, then draw arrows from one to another. Arrows that start or end on a shape stay attached to it when you move it.',
      },
      {
        q: 'Can I use it on a phone or tablet?',
        a: 'Yes. Draw with your finger or a stylus, pinch to zoom and drag with two fingers to move around. When you use a stylus, a resting hand moves the board instead of drawing.',
      },
      {
        q: 'Which formats can I export?',
        a: 'PNG and SVG images, with a white or transparent background, a one-page PDF, and a board file that opens here again with everything still editable. You can also export only what you have selected.',
      },
      {
        q: 'Can several people draw on the same board?',
        a: 'Not at the same time yet. To share a board, export it as a board file and send it; the other person opens it on this page.',
      },
    ],
    related: ['mind-map', 'collage-maker', 'image-to-pdf', 'sign-pdf', 'edit-pdf', 'meme-generator'],
  },
};
