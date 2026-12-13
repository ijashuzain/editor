// Landing pages for the PDF page tools (split, rotate, reorder, PDF to image, page
// numbers, watermark). Same rules as pages.ts: titles under ~60 characters,
// descriptions under ~155, and answers that match what the tool really does.

import type { ToolPageData } from './pages';

export type PdfToolId = 'split' | 'rotate' | 'reorder' | 'to-image' | 'page-numbers' | 'watermark';

const PRIVATE = {
  q: 'Are my files uploaded?',
  a: 'No. Your PDF is opened and changed in your browser and never leaves your device, so it works with private documents too.',
};
const FREE = { q: 'Is it free?', a: 'Yes. No signup, no watermark of ours, and no limit on how often you use it.' };
const LOCKED = { q: 'Can I use a password-protected PDF?', a: 'Not yet. Remove the password first, then open the PDF here.' };

type Page = Omit<ToolPageData, 'slug' | 'kind' | 'group'>;

const pages: Record<string, Page> = {
  'split-pdf': {
    pdfTool: 'split',
    name: 'Split PDF',
    title: 'Split PDF Online Free — Extract Pages or Ranges | editor',
    description:
      'Split a PDF into several files by page ranges, every page or every few pages, or pull out the pages you pick. Free, no upload, no signup.',
    h1: 'Split a PDF',
    intro: 'Cut a long PDF into smaller files, or take out just the pages you need. Everything happens in your browser.',
    steps: [
      'Drop your PDF here or choose a file.',
      'Choose how to split it: page ranges, every page, every few pages, or pages you pick.',
      'Select Split PDF. One file downloads as a PDF, several as a ZIP.',
    ],
    benefits: [
      'Ranges like 1-3, 4, 5-8, each one its own PDF',
      'Pick pages from pictures of every page',
      'Pages are copied as they are, with no loss of quality',
      'Nothing is uploaded',
    ],
    faq: [
      {
        q: 'How do I take a few pages out of a PDF?',
        a: 'Choose Pick pages, click the pages you want, then select Split PDF. You get one PDF with only those pages, or one PDF per page if you tick that box.',
      },
      { q: 'How do I split a PDF into single pages?', a: 'Choose Every page. Each page becomes its own PDF, and they download together in a ZIP file.' },
      { q: 'Does splitting lower the quality?', a: 'No. Pages are copied into the new files exactly as they are; nothing is redrawn or compressed.' },
      PRIVATE,
      LOCKED,
    ],
    related: ['merge-pdf', 'reorder-pdf', 'rotate-pdf', 'pdf-to-image', 'compress-pdf', 'edit-pdf'],
  },

  'rotate-pdf': {
    pdfTool: 'rotate',
    name: 'Rotate PDF',
    title: 'Rotate PDF Online Free — Turn Pages and Save | editor',
    description:
      'Turn one page or every page of a PDF left or right and save it the right way up. See every page as you go. Free, no upload, no signup.',
    h1: 'Rotate PDF pages',
    intro: 'Fix scans and pages that open sideways or upside down. Turn single pages or the whole file, then save.',
    steps: ['Drop your PDF here or choose a file.', 'Click a page to turn it right, or use All left and All right.', 'Select Save rotated PDF.'],
    benefits: ['Turn single pages or all of them at once', 'See each page as you turn it', 'The page itself is turned, so it opens the right way everywhere', 'Nothing is uploaded'],
    faq: [
      {
        q: 'Will the page stay rotated when I open it elsewhere?',
        a: 'Yes. The turn is saved in the PDF, so the page shows the right way up in any PDF reader, on any device.',
      },
      { q: 'Can I rotate only some pages?', a: 'Yes. Click a page, or use its arrows, to turn just that page. Other pages stay as they are.' },
      { q: 'Does rotating lower the quality?', a: 'No. Text and pictures are kept exactly as they are; only the direction of the page changes.' },
      PRIVATE,
      LOCKED,
    ],
    related: ['reorder-pdf', 'split-pdf', 'merge-pdf', 'add-page-numbers', 'edit-pdf', 'rotate-image'],
  },

  'reorder-pdf': {
    pdfTool: 'reorder',
    name: 'Reorder pages',
    title: 'Reorder PDF Pages Online Free — Rearrange, Delete | editor',
    description:
      'Rearrange the pages of a PDF by dragging them into order, reverse them, or remove pages you don’t need. Free, no upload, no signup.',
    h1: 'Reorder PDF pages',
    howTo: 'How to rearrange PDF pages',
    intro: 'Put the pages of a PDF in the right order. Drag them, use the arrows, or reverse the whole file, and take out pages you don’t need.',
    steps: ['Drop your PDF here or choose a file.', 'Drag pages into place, or use the arrows. Use the bin to remove a page.', 'Select Save reordered PDF.'],
    benefits: ['Drag and drop with a mouse, or arrows on a phone', 'Reverse the order in one click', 'Remove pages you don’t need', 'Nothing is uploaded'],
    faq: [
      {
        q: 'How do I move pages on a phone?',
        a: 'Use the arrows under each page to move it one place earlier or later. Dragging works with a mouse or trackpad.',
      },
      { q: 'Can I delete pages too?', a: 'Yes. Select the bin under a page to take it out. Reset brings every page back in its first order.' },
      {
        q: 'Can I add pages from another PDF?',
        a: 'Use Merge PDF to join the files first, then reorder the pages here. The PDF editor can also insert pages from another file.',
      },
      PRIVATE,
      LOCKED,
    ],
    related: ['split-pdf', 'rotate-pdf', 'merge-pdf', 'add-page-numbers', 'edit-pdf', 'compress-pdf'],
  },

  'pdf-to-image': {
    pdfTool: 'to-image',
    name: 'PDF to image',
    title: 'PDF to Image Online Free — JPG or PNG, Every Page | editor',
    description:
      'Save the pages of a PDF as JPG or PNG images at 72, 150 or 300 dpi. All pages or just some. Free, no upload, no signup.',
    h1: 'Convert PDF to images',
    intro: 'Turn PDF pages into pictures you can post, share or put in slides. Choose JPG or PNG and how sharp they should be.',
    steps: ['Drop your PDF here or choose a file.', 'Pick JPG or PNG, a quality, and which pages.', 'Select Save. One page downloads as an image, several as a ZIP.'],
    benefits: ['JPG for small files, PNG for sharp text', 'Up to 300 dpi for printing', 'All pages, or just the ones you name', 'Nothing is uploaded'],
    faq: [
      {
        q: 'Which quality should I pick?',
        a: 'Medium (150 dpi) is sharp on screens and fine to print. Pick High (300 dpi) for printing posters or reading small text, and Low (72 dpi) for the smallest files.',
      },
      { q: 'JPG or PNG?', a: 'JPG files are smaller and suit pages with photos. PNG keeps text and lines perfectly sharp, but the files are bigger.' },
      {
        q: 'Is there a size limit?',
        a: 'Very large pages are made smaller so that browsers, especially on phones, can draw them; the image is at most about 16 megapixels.',
      },
      PRIVATE,
      LOCKED,
    ],
    related: ['pdf-to-jpg', 'pdf-to-png', 'image-to-pdf', 'split-pdf', 'compress-image', 'edit-pdf'],
  },

  'pdf-to-jpg': {
    pdfTool: 'to-image',
    imageFormat: 'jpeg',
    name: 'PDF to JPG',
    title: 'PDF to JPG Online Free — Convert Every Page | editor',
    description: 'Convert PDF pages to JPG images in your browser, at 72, 150 or 300 dpi. All pages or just some, in one ZIP. Free, no upload.',
    h1: 'Convert PDF to JPG',
    intro: 'Save each page of a PDF as a JPG picture, ready to post, send or put in a presentation.',
    steps: ['Drop your PDF here or choose a file.', 'Pick a quality and which pages.', 'Select Save. Several pages download together as a ZIP.'],
    benefits: ['Small JPG files that open anywhere', 'Up to 300 dpi for printing', 'Every page or just a few', 'Nothing is uploaded'],
    faq: [
      { q: 'How do I convert just one page?', a: 'Choose Some pages and type its number, such as 3. You get a single JPG instead of a ZIP.' },
      { q: 'Can I get PNG instead?', a: 'Yes. Pick PNG as the format; PNG keeps text sharper but the files are bigger.' },
      PRIVATE,
      FREE,
    ],
    related: ['pdf-to-png', 'pdf-to-image', 'image-to-pdf', 'compress-image', 'split-pdf'],
  },

  'pdf-to-png': {
    pdfTool: 'to-image',
    imageFormat: 'png',
    name: 'PDF to PNG',
    title: 'PDF to PNG Online Free — Sharp Page Images | editor',
    description: 'Convert PDF pages to PNG images with sharp text, at 72, 150 or 300 dpi. All pages or just some. Free, no upload, no signup.',
    h1: 'Convert PDF to PNG',
    intro: 'Save PDF pages as PNG pictures that keep text and lines crisp, for slides, documents and websites.',
    steps: ['Drop your PDF here or choose a file.', 'Pick a quality and which pages.', 'Select Save. Several pages download together as a ZIP.'],
    benefits: ['Lossless PNG keeps text crisp', 'Up to 300 dpi for printing', 'Every page or just a few', 'Nothing is uploaded'],
    faq: [
      { q: 'Are the PNGs transparent?', a: 'No. Pages get a white background, as they look in a PDF reader.' },
      { q: 'Why are PNG files bigger than JPG?', a: 'PNG keeps every pixel exactly, which is why text stays sharp. Pick JPG for smaller files.' },
      PRIVATE,
      FREE,
    ],
    related: ['pdf-to-jpg', 'pdf-to-image', 'image-to-pdf', 'compress-image', 'split-pdf'],
  },

  'add-page-numbers': {
    pdfTool: 'page-numbers',
    name: 'Add page numbers',
    title: 'Add Page Numbers to PDF Online Free | editor',
    description:
      'Number the pages of a PDF: top or bottom, left, centre or right, as “1”, “Page 1” or “Page 1 of 10”. Skip the cover. Free, no upload.',
    h1: 'Add page numbers to a PDF',
    intro: 'Put page numbers on a report, thesis or contract in a few clicks. Choose where they go and how they look, and see a preview first.',
    steps: [
      'Drop your PDF here or choose a file.',
      'Pick a position and a style, and the page to start numbering from.',
      'Check the preview, then select Add page numbers.',
    ],
    benefits: ['Six positions and four styles, including “Page 1 of 10”', 'Skip a cover page, or start from any number', 'Size, colour and distance from the edge', 'Nothing is uploaded'],
    faq: [
      {
        q: 'How do I leave the cover page without a number?',
        a: 'Set “Number from page” to 2. The cover stays blank and the second page gets the first number, which you can set to 1 or any other number.',
      },
      {
        q: 'What about pages that are turned sideways?',
        a: 'Numbers are placed where you see the edge of each page, so a page that opens sideways still gets its number at the bottom as you read it.',
      },
      { q: 'Which font is used?', a: 'Helvetica, a clean standard font that every PDF reader shows the same way. You can make it bold and pick any colour.' },
      PRIVATE,
      LOCKED,
    ],
    related: ['watermark-pdf', 'reorder-pdf', 'split-pdf', 'add-text-to-pdf', 'merge-pdf', 'edit-pdf'],
  },

  'watermark-pdf': {
    pdfTool: 'watermark',
    name: 'Watermark PDF',
    title: 'Add Watermark to PDF Online Free — Text or Logo | editor',
    description:
      'Stamp a PDF with text like CONFIDENTIAL or with your logo. Pick the angle, size, colour, see-through level and pages. Free, no upload.',
    h1: 'Add a watermark to a PDF',
    intro: 'Mark a PDF as a draft, confidential, or yours. Use text or a logo, place it in the middle, a corner, or across the whole page.',
    steps: [
      'Drop your PDF here or choose a file.',
      'Type your text or choose an image, then set the position, angle and see-through level.',
      'Check the preview, then select Add watermark.',
    ],
    benefits: ['Text or an image such as your logo', 'Centre, corners, or repeated across the page', 'Choose all pages or only some', 'Nothing is uploaded'],
    faq: [
      {
        q: 'Can I use my logo?',
        a: 'Yes. Choose Image or logo and pick a picture. A PNG with a transparent background looks best. Set its width as a share of the page.',
      },
      {
        q: 'Can someone remove the watermark?',
        a: 'The watermark is drawn onto each page of the PDF, so it shows in every reader and when printed. Like any watermark, someone with editing software could still cover or remove it.',
      },
      {
        q: 'Can I write in other languages?',
        a: 'Yes. Western European text is added as real text. Other scripts, such as Malayalam, Hindi or Arabic, are drawn by your browser and added as a picture of the text.',
      },
      PRIVATE,
      LOCKED,
    ],
    related: ['add-page-numbers', 'sign-pdf', 'add-text-to-pdf', 'watermark-image', 'compress-pdf', 'edit-pdf'],
  },
};

export const pdfToolPages: Record<string, ToolPageData> = Object.fromEntries(
  Object.entries(pages).map(([slug, p]) => [slug, { ...p, slug, kind: 'pdftool', group: 'pdf' } as ToolPageData]),
);
