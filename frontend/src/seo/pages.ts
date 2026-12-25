// Copy for the per-tool landing pages. Each entry is served at /<slug>, prerendered
// at build time so search engines get real HTML. Keep titles under ~60 characters
// and descriptions under ~155. Answers must match what the editor actually does.

export const SITE_URL = ((import.meta.env?.VITE_SITE_URL as string | undefined) ?? 'https://editor.is-live.dev').replace(/\/$/, '');
export const BRAND = 'editor';

import { FREE, LOCKED, PHONE, SIZE_EDITOR } from './pdfFaq';
import type { PageContent } from './content';
import { imageToolPages } from './imagePages';
import { drawToolPages } from './drawPages';
import { mediaToolPages } from './mediaPages';
import { pdfToolPages } from './pdfToolPages';
import type { PdfToolId } from './pdfToolPages';
import { everydayToolPages } from './everydayPages';
import type { EverydayToolId } from './everydayPages';
import type { ImageToolId } from './imagePages';
import type { MediaToolId } from './mediaPages';
import { textToolPages } from './textPages';
import type { TextToolId } from './textPages';
import { devToolPages } from './devPages';
import type { DevToolId } from './devPages';
import { calcToolPages } from './calcPages';
import type { CalcToolId } from './calcPages';
import { webToolPages } from './webPages';
import type { WebToolId } from './webPages';
import { officeToolPages } from './officePages';
import type { OfficeToolId } from './officePages';
import { designToolPages } from './designPages';
import type { DesignToolId } from './designPages';

export type StartTool = 'edit-text' | 'text' | 'signature' | 'image' | 'ink';

export interface ToolPageData {
  slug: string;
  /** What the page hosts: the editor (opened in a given tool), or one of the file tools. */
  kind: 'editor' | 'merge' | 'compress' | 'image' | 'whiteboard' | 'pdftool' | 'text' | 'dev' | 'media' | 'everyday' | 'calc' | 'web' | 'office' | 'design';
  tool?: StartTool;
  /** For image pages: which image tool the page opens. */
  image?: ImageToolId;
  /** For the PDF page tools (split, rotate, …): which one the page opens. */
  pdfTool?: PdfToolId;
  /** For PDF to image pages: the image format chosen when the page opens. */
  imageFormat?: 'jpeg' | 'png';
  /** For text pages: which text tool the page opens. */
  text?: TextToolId;
  /** For video and audio pages: which tool the page opens. */
  media?: MediaToolId;
  /** For developer tool pages: which developer tool the page opens. */
  dev?: DevToolId;
  /** For the everyday tool pages: which tool the page opens. */
  everyday?: EverydayToolId;
  /** For the calculator pages: which calculator the page opens. */
  calc?: CalcToolId;
  /** For the web and SEO tool pages: which tool the page opens. */
  web?: WebToolId;
  /** For the office tool pages: which tool the page opens. */
  office?: OfficeToolId;
  /** For the design and color tool pages: which tool the page opens. */
  design?: DesignToolId;
  /** For the converter pages: the format chosen when the page opens. */
  convertTo?: 'jpeg' | 'png' | 'webp' | 'avif' | 'bmp' | 'ico';
  /** Which family the page belongs to, for its "More … tools" links. Defaults to pdf. */
  group?: 'pdf' | 'image' | 'draw' | 'text' | 'dev' | 'media' | 'everyday' | 'calc' | 'web' | 'office' | 'design';
  /** Short name for links and navigation. */
  name: string;
  title: string;
  description: string;
  h1: string;
  /** Heading of the how-to steps, when "How to " + the h1 doesn't read well. */
  howTo?: string;
  intro: string;
  steps: string[];
  benefits: string[];
  faq: { q: string; a: string }[];
  related: string[];
}

/** The platform home page at /, which lists every tool. */
export const HOME = {
  title: 'Free Online PDF, Image and Whiteboard Tools | editor',
  h1: 'Simple tools for everyday work.',
  lead: 'Free PDF, image and drawing tools that run in your browser. No signup, no watermark.',
  description:
    'Free tools in your browser: edit, sign, merge and compress PDFs; resize, convert and compress images; remove backgrounds; draw on a whiteboard. No signup.',
};

/** The PDF editor's own home page, at /pdf (it used to be the site root). */
export const PDF_HOME: PageContent & { slug: string; name: string; title: string; description: string } = {
  slug: 'pdf',
  name: 'PDF editor',
  h1: 'Edit any PDF',
  howTo: 'How to edit a PDF',
  intro: 'Change text, sign, highlight and rearrange pages of a PDF in your browser, then download it.',
  steps: [
    'Drop your PDF here or choose a file. You can also start with a blank page.',
    'Pick a tool in the toolbar: Edit text, Add text, Signature, Draw, Image or White-out, then click on the page.',
    'Use the page list to drag, rotate or delete pages.',
    'Select Download to save your PDF.',
  ],
  benefits: [
    'Change the PDF’s own text, not just type on top of it',
    'Sign, highlight, draw and add images in one place',
    'Your work is kept in this browser, so you can come back to it',
    'No account, no email, no watermark',
  ],
  faq: [
    {
      q: 'Are my files uploaded?',
      a: 'Your PDF is opened and edited in your browser. Only when you change text that was already in the PDF is the file sent to our server once to replace it, then deleted. Nothing is stored.',
    },
    FREE,
    PHONE,
    SIZE_EDITOR,
    { q: 'Can I edit a password-protected PDF?', a: 'Not yet. Remove the password first, then open the PDF in editor.' },
    {
      q: 'What if I close the tab before downloading?',
      a: 'Your last edits are kept in this browser. Open the PDF editor again and choose Continue editing, or Discard to start over.',
    },
  ],
  related: ['merge-pdf', 'compress-pdf', 'split-pdf', 'image-to-pdf'],
  title: 'Edit PDF Online Free — Edit Text, Sign, Merge, Compress | editor',
  description:
    'Free online PDF editor. Change existing text, sign, add images, draw, merge and compress PDFs. No signup, no watermark, works on phone and desktop.',
};

const PRIVACY_EDIT =
  'Adding text, images, signatures and drawings happens in your browser. When you change text that was already in the PDF, the file is sent to our server once to replace it, then deleted. Nothing is stored.';

export const toolPages: Record<string, ToolPageData> = {
  'edit-pdf': {
    slug: 'edit-pdf',
    kind: 'editor',
    tool: 'edit-text',
    name: 'Edit PDF text',
    title: 'Edit PDF Text Online Free — Change Words in a PDF | editor',
    description:
      'Change the existing text in a PDF: click a line and type, keeping the original font where possible. Free, no signup, no watermark.',
    h1: 'Edit the text in a PDF',
    intro:
      'Click any line in your PDF and type to change it, or add text, images, signatures and drawings. No account, no watermark, and nothing to install.',
    steps: [
      'Drop your PDF here or choose a file.',
      'Click a line of text to change it, or pick a tool such as Add text, Image or Signature and click on the page.',
      'Select Download to save your edited PDF.',
    ],
    benefits: [
      'Change the PDF’s own text, not just type on top of it',
      'Keeps the original font when it can, or a matching Google font',
      'No account, no email, no watermark',
      'Works on phone, tablet and desktop',
    ],
    faq: [
      { q: 'Is it really free to edit a PDF here?', a: 'Yes. Editing and downloading are free, with no watermark and no signup.' },
      {
        q: 'Can I change text that is already in the PDF?',
        a: 'Yes. Choose Edit text, click a line and type. On download the old words are removed from the file and your new text is drawn in the same place, in the original font when it has the characters you typed, otherwise in the same or a matching Google font. This works on PDFs of up to 5 pages; on longer files the edited line is covered instead.',
      },
      { q: 'Are my files uploaded anywhere?', a: PRIVACY_EDIT },
      { q: 'Can I edit a PDF on my phone?', a: 'Yes. editor works in mobile browsers on iPhone and Android, with no app to install.' },
      {
        q: 'Will editing change my PDF’s quality?',
        a: 'No. Your pages are kept as they are. Only the lines you change are redrawn, and anything you add is saved into the same file.',
      },
      SIZE_EDITOR,
      { q: 'Can I edit a password-protected PDF?', a: 'Not yet. Remove the password first, then open the PDF in editor.' },
    ],
    related: ['add-text-to-pdf', 'sign-pdf', 'add-image-to-pdf', 'draw-on-pdf', 'merge-pdf', 'compress-pdf'],
  },

  'sign-pdf': {
    slug: 'sign-pdf',
    kind: 'editor',
    tool: 'signature',
    name: 'Sign PDF',
    title: 'Sign PDF Online Free — Draw, Type or Upload | editor',
    description:
      'Sign a PDF in seconds. Draw, type or upload your signature and place it anywhere. Free, no signup, and your signature stays on your device.',
    h1: 'Sign a PDF online for free',
    intro:
      'Add your signature to contracts, forms and letters without printing or scanning. Draw it, type it, or use a photo of your signature, then place it on the page.',
    steps: [
      'Drop your PDF here or choose a file.',
      'Draw, type or upload your signature.',
      'Drag and resize it on the page, then download the signed PDF.',
    ],
    benefits: [
      'No printing, scanning or app install',
      'Photos of signatures have their paper background removed automatically',
      'Save signatures on this device to reuse them',
      'Sign with your finger on a phone or with a mouse on desktop',
    ],
    faq: [
      {
        q: 'How do I sign a PDF on my phone?',
        a: 'Open the PDF in editor in your mobile browser, draw your signature with your finger, and place it on the page.',
      },
      {
        q: 'Are my PDF and signature uploaded?',
        a: 'No. Your signature is created and placed on the PDF in your browser. If you choose to save it for next time, it is kept only in this browser on this device.',
      },
      { q: 'Can I use a photo of my signature?', a: 'Yes. Choose Upload and pick a photo or scan. editor removes the light paper background so only the ink is placed.' },
      { q: 'Can I add the date next to my signature?', a: 'Yes. Use Add text to type the date or your name anywhere near the signature.' },
      {
        q: 'Is this a legally binding e-signature?',
        a: 'A drawn or typed signature is accepted for many everyday documents, but some contracts need a certified digital signature. Check what the recipient requires.',
      },
      FREE,
      LOCKED,
    ],
    related: ['edit-pdf', 'add-text-to-pdf', 'add-image-to-pdf', 'merge-pdf'],
  },

  'add-text-to-pdf': {
    slug: 'add-text-to-pdf',
    kind: 'editor',
    tool: 'text',
    name: 'Add text to PDF',
    title: 'Add Text to PDF Online Free — Type on Any PDF | editor',
    description:
      'Type on any PDF for free. Fill in forms, add notes or labels, and choose from 1,900+ Google Fonts, any size and colour. No signup, no watermark.',
    h1: 'Add text to a PDF',
    intro:
      'Type anywhere on a PDF: fill in a form that isn’t fillable, add a note or label a page. Pick a font, size and colour to match the document.',
    steps: ['Drop your PDF here or choose a file.', 'Click where you want to type.', 'Adjust font, size and colour, then download your PDF.'],
    benefits: [
      'Fill in PDF forms that aren’t fillable',
      'Over 1,900 Google Fonts with every weight, plus standard PDF fonts',
      'Any colour, bold, italic and alignment',
      'Text you add is drawn in your browser',
    ],
    faq: [
      {
        q: 'How do I type on a PDF that isn’t a fillable form?',
        a: 'Use Add text and click anywhere on the page, including on top of form lines and boxes, then type.',
      },
      {
        q: 'Can I change the font and colour?',
        a: 'Yes. Select your text to choose a font (standard PDF fonts or any Google Font, with its weights), size, colour, bold, italic and alignment.',
      },
      {
        q: 'Are my files uploaded?',
        a: 'Text you add is drawn in your browser, so your PDF stays on your device. The exception is text in scripts such as Malayalam, Hindi or Arabic, which is sent to our server on download so the letters join correctly, then deleted.',
      },
      {
        q: 'Can I type in Malayalam, Hindi or Arabic?',
        a: 'Yes. Text in scripts like these is sent to our server on download so the letters are joined correctly, then the file is deleted.',
      },
      { q: 'Does adding text leave a watermark?', a: 'No. Downloads are clean, with no watermark.' },
      PHONE,
      LOCKED,
    ],
    related: ['edit-pdf', 'sign-pdf', 'draw-on-pdf', 'add-image-to-pdf'],
  },

  'add-image-to-pdf': {
    slug: 'add-image-to-pdf',
    kind: 'editor',
    tool: 'image',
    name: 'Add image to PDF',
    title: 'Add Image to PDF Online Free — JPG, PNG, SVG | editor',
    description:
      'Insert JPG, PNG, WebP or SVG images into any PDF page. Add a logo, stamp, photo or signature. Free, no signup, and done in your browser.',
    h1: 'Add an image to a PDF',
    intro: 'Insert a logo, photo, stamp or scanned signature into any page of your PDF. Resize and position it exactly where you need it.',
    steps: [
      'Drop your PDF here or choose a file.',
      'Choose Image in the toolbar and pick a picture from your device.',
      'Drag and resize it on the page, then download.',
    ],
    benefits: [
      'JPG, PNG, WebP, SVG and GIF',
      'Transparent PNGs keep their transparency',
      'Add logos and stamps to invoices and letters',
      'Images and the PDF are combined in your browser',
    ],
    faq: [
      {
        q: 'Which image formats can I add?',
        a: 'JPG, PNG, WebP, SVG and GIF. Transparent PNGs (and SVGs) keep their transparency, which works well for logos and stamps. Very large images are scaled down to 2,400 pixels on the longest side.',
      },
      { q: 'Can I add an image to a specific page?', a: 'Yes. Scroll to the page you want and add the image; it is placed in the middle of that page, ready to move.' },
      {
        q: 'Can I add my company logo to every page?',
        a: 'Yes. Add it once, copy it with Ctrl+C (Cmd+C on a Mac), then go to each page and paste with Ctrl+V. It lands in the same position.',
      },
      { q: 'Are my images uploaded?', a: 'No. Images and the PDF are combined in your browser.' },
      FREE,
      PHONE,
      LOCKED,
    ],
    related: ['edit-pdf', 'sign-pdf', 'add-text-to-pdf', 'compress-pdf', 'resize-image'],
  },

  'draw-on-pdf': {
    slug: 'draw-on-pdf',
    kind: 'editor',
    tool: 'ink',
    name: 'Draw on PDF',
    title: 'Draw on PDF Online Free — Pen, Shapes & Arrows | editor',
    description:
      'Draw on a PDF for free with a pen, highlighter, rectangles, circles, lines and arrows. No signup, works with touch on phones and tablets.',
    h1: 'Draw on a PDF',
    intro:
      'Mark up a PDF freehand or with rectangles, circles, lines and arrows. Highlight passages, point out changes, or cover content with a white box.',
    steps: [
      'Drop your PDF here or choose a file.',
      'Draw with the pen, or choose Highlight, Rectangle, Ellipse, Line or Arrow in the toolbar.',
      'Set colour and thickness, then download.',
    ],
    benefits: [
      'Freehand pen, highlighter, shapes and arrows',
      'Colour, fill, line thickness and opacity',
      'Works with touch on phones and tablets',
      'Everything is drawn in your browser',
    ],
    faq: [
      { q: 'Can I draw freehand on a PDF?', a: 'Yes. Use Draw (the pen) and draw with your mouse, trackpad or finger. Strokes are smoothed automatically.' },
      { q: 'Can I highlight text?', a: 'Yes. Use Highlight and drag across the text. You can choose from several highlighter colours.' },
      {
        q: 'Can I cover or hide text with a shape?',
        a: 'You can place White-out or a filled shape over content to hide it visually. This does not remove the text underneath, so don’t use it for sensitive data that must be deleted.',
      },
      { q: 'Are my files uploaded?', a: 'No. Everything is drawn in your browser, and your PDF never leaves your device.' },
      { q: 'Does it work on mobile?', a: 'Yes. Draw with your finger in any mobile browser.' },
      FREE,
      LOCKED,
    ],
    related: ['edit-pdf', 'add-text-to-pdf', 'sign-pdf', 'add-image-to-pdf'],
  },

  'merge-pdf': {
    slug: 'merge-pdf',
    kind: 'merge',
    name: 'Merge PDF',
    title: 'Merge PDF Online Free — Combine PDF Files | editor',
    description:
      'Combine several PDFs into one file in any order. Free, no signup, no watermark, and your files are merged in your browser, never uploaded.',
    h1: 'Merge PDF files',
    intro: 'Combine PDFs into a single file in the order you choose. Drag files to reorder them, then download one PDF.',
    steps: ['Drop the PDFs you want to combine.', 'Drag them, or use the arrows, to put them in order.', 'Select Merge and download.'],
    benefits: ['Files are merged in your browser and never uploaded', 'No limit on the number of files or pages', 'Open the merged file in the editor to keep working'],
    faq: [
      { q: 'Are my files uploaded when I merge?', a: 'No. Merging happens entirely in your browser.' },
      { q: 'Is there a limit on files or size?', a: 'No fixed limit. Very large files depend on your device’s memory.' },
      { q: 'Can I change the order of pages too?', a: 'Yes. Choose Merge and edit to open the combined file in the editor, where you can drag, rotate and delete individual pages.' },
      {
        q: 'Are bookmarks and links kept?',
        a: 'Web links on the pages keep working. Bookmarks (the outline in a PDF reader’s side panel) are not copied into the merged file, and links that jump to another page of the same PDF may stop working.',
      },
      { q: 'Can I merge password-protected PDFs?', a: 'Not yet. Remove the password first.' },
      FREE,
      PHONE,
    ],
    related: ['compress-pdf', 'edit-pdf', 'sign-pdf', 'image-to-pdf'],
  },

  'compress-pdf': {
    slug: 'compress-pdf',
    kind: 'compress',
    name: 'Compress PDF',
    title: 'Compress PDF Online Free — Reduce PDF Size | editor',
    description:
      'Make a PDF smaller for email and upload limits. Three levels, text stays selectable, and files are deleted right after. Free, no signup.',
    h1: 'Compress a PDF',
    intro: 'Reduce a PDF’s file size for email and upload limits. Choose how much to compress; text stays selectable and searchable.',
    steps: ['Drop the PDF you want to make smaller.', 'Choose Light, Recommended or Strong.', 'Select Compress PDF, then download the smaller file.'],
    benefits: [
      'Text stays selectable and searchable; pages are not turned into images',
      'Never returns a file larger than the original',
      'Files are deleted from our server right after compressing',
    ],
    faq: [
      {
        q: 'How much smaller will my PDF get?',
        a: 'It depends on what is inside. PDFs with photos or scans shrink the most: Recommended (150 dpi images) often saves around half, Strong (96 dpi) more. PDFs that are mostly text are usually small already.',
      },
      {
        q: 'Are my files uploaded or stored?',
        a: 'Compressing happens on our server, so the PDF is uploaded, compressed, returned to you and deleted. Nothing is kept.',
      },
      {
        q: 'Does compressing lower the quality?',
        a: 'Light changes nothing you can see: it only removes unused data and shrinks fonts. Recommended and Strong save large photos and scans at 150 or 96 dpi, which looks the same on screen but can look softer when zoomed in or printed. Text and links are kept, so you can still select and search the text.',
      },
      { q: 'Is there a size limit?', a: 'Yes. Compression works on PDFs up to 30 MB and 100 pages.' },
      { q: 'Can I compress a password-protected PDF?', a: 'Not yet. Remove the password first, then compress it.' },
      { q: 'Is it free?', a: 'Yes. No signup and no watermark.' },
      PHONE,
    ],
    related: ['merge-pdf', 'edit-pdf', 'add-image-to-pdf', 'compress-image'],
  },
};

Object.assign(toolPages, imageToolPages, drawToolPages, pdfToolPages, textToolPages, devToolPages, mediaToolPages, everydayToolPages);
Object.assign(toolPages, calcToolPages);
Object.assign(toolPages, webToolPages);
Object.assign(toolPages, officeToolPages);
Object.assign(toolPages, designToolPages);

export const pageList = Object.values(toolPages);
