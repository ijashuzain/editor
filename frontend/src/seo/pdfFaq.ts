// Answers shared by the PDF pages. Each must stay true of the code:
// - Split, rotate, reorder, PDF to image, page numbers, watermark and merge run in
//   the browser with pdf-lib (pdftools/ops.ts, the merge in ui/Tools.tsx).
// - Compress runs on our server (pdf/server.ts, backend editing/compress.py),
//   limited by EDITOR_COMPRESS_MAX_PAGES and EDITOR_COMPRESS_MAX_BYTES.
// - Password-protected files are refused when opened (loadPdf, getDoc, compress.py).
// - Only the producer field says "editor"; nothing is drawn on the pages.

export const PRIVATE = {
  q: 'Are my files uploaded?',
  a: 'No. Your PDF is opened and changed in your browser and never leaves your device, so it works with private documents too.',
};

export const FREE = { q: 'Is it free?', a: 'Yes. No signup, no watermark of ours, and no limit on how often you use it.' };

export const LOCKED = { q: 'Can I use a password-protected PDF?', a: 'Not yet. Remove the password first, then open the PDF here.' };

export const PHONE = {
  q: 'Does it work on my phone?',
  a: 'Yes. It works in the browser on iPhone and Android phones and tablets, with no app to install.',
};

/** For the tools that work on the device: no fixed cap, only the device's memory. */
export const SIZE_LOCAL = {
  q: 'Is there a file size limit?',
  a: 'There is no fixed limit, because the work happens on your device. Very large files depend on how much memory your phone or computer has.',
};

/** For the editor, where only replacing existing text goes through the server. */
export const SIZE_EDITOR = {
  q: 'Is there a file size or page limit?',
  a: 'Adding text, images, signatures and drawings has no fixed limit. Changing text that was already in the PDF works on files of up to 5 pages and 15 MB; on bigger files the edited line is covered with your new text instead.',
};
