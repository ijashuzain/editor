// Landing pages for the office tools: invoice maker, resume builder, CSV viewer,
// Excel to CSV and the Markdown editor. Same rules as pages.ts: titles under ~60
// characters, descriptions under ~155, and answers that match what the tools do.
// Everything runs in the browser.

import type { ToolPageData } from './pages';

export type OfficeToolId = 'invoice' | 'resume' | 'csv' | 'excel' | 'markdown';

type Page = Omit<ToolPageData, 'slug' | 'kind'> & { office: OfficeToolId };

const pages: Record<string, Page> = {
  'invoice-generator': {
    office: 'invoice',
    group: 'office',
    name: 'Invoice maker',
    title: 'Free Invoice Generator — Download PDF, No Signup | editor',
    description: 'Make a professional invoice with your logo, items, tax and discount, then download a PDF or print it. Any currency, including ₹ with GST. Free, no signup.',
    h1: 'Free invoice generator',
    howTo: 'How to make an invoice',
    intro: 'Fill in who it’s from, who it’s to and what you’re charging for. The totals, tax and balance due add up as you type, and the invoice downloads as a PDF.',
    steps: [
      'Add your business details and logo, and who the invoice is for.',
      'Add each item with its quantity, rate and tax rate. Set a discount, shipping or an amount already paid if you need them.',
      'Select Download PDF, or Print and save it from the print dialog.',
    ],
    benefits: [
      'Totals, tax per rate, discount and balance due worked out for you',
      '25 currencies with the right symbol and decimals, including ₹, $, €, £ and AED',
      'A real PDF with selectable text, in A4 or US Letter',
      'Your details stay in this browser for the next invoice, and Next invoice moves the number on',
    ],
    faq: [
      {
        q: 'Is my invoice uploaded anywhere?',
        a: 'No. The invoice is made in your browser and kept in this browser’s storage so it’s there when you come back. Nothing you type is sent to a server.',
      },
      {
        q: 'Can I add GST or VAT?',
        a: 'Yes. Give each item its tax rate and name the tax (GST, VAT, sales tax). Items with different rates are totalled separately, for example GST 5% and GST 18%.',
      },
      {
        q: 'Is this a GST e-invoice?',
        a: 'No. It makes a standard invoice PDF. Businesses that must issue e-invoices with an IRN and QR code have to generate those through the government e-invoice portal.',
      },
      {
        q: 'How do I make the next invoice?',
        a: 'Select Next invoice. Your business details, logo, colour and terms stay, the number goes up by one and the items are cleared.',
      },
      {
        q: 'Can I add my logo?',
        a: 'Yes. Choose Add logo and pick an image. It appears at the top of the invoice and in the PDF.',
      },
      { q: 'Is it free?', a: 'Yes. No signup, no watermark and no limit on invoices.' },
    ],
    related: ['resume-builder', 'markdown-editor', 'csv-viewer', 'sign-pdf'],
  },

  'resume-builder': {
    office: 'resume',
    group: 'office',
    name: 'Resume builder',
    title: 'Free Resume Builder — Clean PDF Resume, No Signup | editor',
    description: 'Write your resume in simple sections and download a clean, one-column PDF that reads well for people and hiring systems. Free, private, no signup.',
    h1: 'Free resume builder',
    howTo: 'How to build your resume',
    intro: 'Fill in your details, experience, education and skills, and see the resume take shape beside the form. Download it as a PDF with real, selectable text.',
    steps: [
      'Add your name, headline and contact details, and a short summary.',
      'Fill in experience, education and skills. Add, remove or reorder sections as you need.',
      'Choose a colour and paper size, then select Download PDF.',
    ],
    benefits: [
      'A clean one-column layout that applicant tracking systems can read',
      'Real text in the PDF, so it can be searched and copied',
      'Sections you can rename, reorder or add, for projects, languages or anything else',
      'Saved in this browser, with a backup file you can open again later',
    ],
    faq: [
      {
        q: 'Is my resume uploaded?',
        a: 'No. Everything stays in your browser. The PDF is made on your device and your details are saved in this browser only.',
      },
      {
        q: 'Will hiring software be able to read it?',
        a: 'The PDF holds real text in a simple single column with plain headings, which is the layout these systems read most reliably. No layout can promise how every system scores a resume.',
      },
      {
        q: 'How do I keep a copy to edit later?',
        a: 'Your resume is saved in this browser. To move it to another device or keep it safe, select Save backup, and later Open backup to load it again.',
      },
      {
        q: 'Should it fit on one page?',
        a: 'One page suits most people with under ten years of experience. If yours runs to two pages, page breaks are handled for you in the PDF.',
      },
      { q: 'Is it free?', a: 'Yes. No signup, no watermark and no paid templates.' },
    ],
    related: ['invoice-generator', 'markdown-editor', 'word-counter', 'compress-pdf'],
  },

  'csv-viewer': {
    office: 'csv',
    group: 'office',
    name: 'CSV viewer',
    title: 'CSV Viewer Online — Open, Search and Sort CSV Files | editor',
    description: 'Open a CSV, TSV or Excel file as a table you can search and sort, then download the rows you filtered. Runs in your browser; nothing is uploaded.',
    h1: 'CSV viewer',
    howTo: 'How to view a CSV file',
    intro: 'Drop a CSV file to see it as a clean table. Search across every column, sort by any column, and download just the rows you need.',
    steps: ['Drop a CSV, TSV or Excel file, or paste the rows.', 'Search, sort by a column, or change the separator if the columns look wrong.', 'Select Download CSV to save the rows you’re looking at.'],
    benefits: [
      'Finds the separator for you: commas, semicolons, tabs or pipes',
      'Handles quoted fields, line breaks inside cells and large files',
      'Number columns sort as numbers, including amounts like ₹12,480',
      'Opens .xlsx workbooks too, one sheet at a time',
    ],
    faq: [
      { q: 'Is my file uploaded?', a: 'No. The file is read by your browser and never leaves your device.' },
      {
        q: 'Why are all my values in one column?',
        a: 'The file uses a different separator than expected. Pick Semicolon, Tab or Pipe from the separator choices and the columns will split.',
      },
      {
        q: 'How big a file can it open?',
        a: 'Files with hundreds of thousands of rows open fine on most computers. The table shows 100 rows at a time and search and sort work across all of them.',
      },
      {
        q: 'Can I edit the CSV?',
        a: 'This tool is for viewing, searching and sorting. You can download the filtered and sorted rows as a new CSV.',
      },
    ],
    related: ['excel-to-csv', 'invoice-generator', 'json-formatter', 'markdown-editor'],
  },

  'excel-to-csv': {
    office: 'excel',
    group: 'office',
    name: 'Excel to CSV',
    title: 'Excel to CSV Converter — Every Sheet, Free | editor',
    description: 'Convert an Excel .xlsx file to CSV in your browser. Pick the sheets you want, download one CSV or a ZIP of all of them. Dates and formulas handled.',
    h1: 'Excel to CSV converter',
    howTo: 'How to convert Excel to CSV',
    intro: 'Drop an .xlsx workbook and see a preview of each sheet. Download one sheet as CSV, or every sheet you pick in one ZIP.',
    steps: ['Drop an Excel .xlsx file.', 'Tick the sheets you want and choose the separator.', 'Select Download CSV, or Download as ZIP for several sheets.'],
    benefits: [
      'Converts every sheet, not only the first one',
      'Dates come out as YYYY-MM-DD and formulas as their saved results',
      'Comma, semicolon, tab or pipe separators',
      'Optional byte-order mark so Excel reopens accents and ₹ correctly',
    ],
    faq: [
      { q: 'Is my workbook uploaded?', a: 'No. The file is converted by your browser and never leaves your device.' },
      {
        q: 'Does it work with old .xls files?',
        a: 'No. It reads .xlsx and .xlsm, the format Excel has used since 2007. Open an .xls file in Excel or another spreadsheet app and save it as .xlsx first.',
      },
      {
        q: 'What happens to formulas?',
        a: 'Each cell gets the value the formula showed when the workbook was last saved, which is what a CSV can hold.',
      },
      {
        q: 'Which separator should I pick?',
        a: 'Comma for most apps. Semicolon if the file is for Excel in a country that uses a comma as the decimal mark.',
      },
    ],
    related: ['csv-viewer', 'resume-builder', 'invoice-generator', 'pdf-to-jpg'],
  },

  'markdown-editor': {
    office: 'markdown',
    group: 'office',
    name: 'Markdown editor',
    title: 'Markdown Editor Online — Live Preview, Free | editor',
    description: 'Write Markdown with a live preview side by side. Tables, task lists and code blocks. Download .md or .html, copy HTML or print. Saved in your browser.',
    h1: 'Online Markdown editor',
    howTo: 'How to use the Markdown editor',
    intro: 'Write on the left and see the formatted page on the right as you type. Your text is saved in this browser, and you can download it as Markdown or HTML.',
    steps: ['Type or paste Markdown, or open a .md file.', 'Use the toolbar or Ctrl+B, Ctrl+I and Ctrl+K for bold, italic and links.', 'Download it as .md or .html, copy the HTML, or print it.'],
    benefits: [
      'Live preview with GitHub-style tables, task lists and code blocks',
      'Saved as you type, in this browser only',
      'Download a standalone HTML page with clean styles',
      'Raw HTML in the text is shown as text, so pasted content can’t run scripts',
    ],
    faq: [
      { q: 'Is my text saved?', a: 'Yes, in this browser, a moment after each change. It isn’t uploaded, so it won’t appear on another device. Download the .md file to keep a copy.' },
      {
        q: 'Which Markdown does it support?',
        a: 'CommonMark with tables, strikethrough, task lists and links that turn clickable on their own, which covers what most README files and notes use.',
      },
      { q: 'Can I turn Markdown into a PDF?', a: 'Yes. Select Print and choose Save as PDF in the print dialog.' },
      { q: 'Is it free?', a: 'Yes. No signup and no limits.' },
    ],
    related: ['word-counter', 'csv-viewer', 'resume-builder', 'excel-to-csv'],
  },
};

export const officeToolPages: Record<string, ToolPageData> = Object.fromEntries(Object.entries(pages).map(([slug, p]) => [slug, { ...p, slug, kind: 'office' as const }]));
