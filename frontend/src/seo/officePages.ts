// Landing pages for the office tools: invoice maker, resume builder, CSV viewer,
// Excel to CSV and the Markdown editor. Same rules as pages.ts: titles under ~60
// characters, descriptions under ~155, and answers that match what the tools do.
// Everything runs in the browser. content.test.ts ties the figures quoted here
// (the number of currencies, the workbook size limit) to the code.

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
      'Add each item with its quantity, rate and tax rate.',
      'Set a discount, shipping or an amount already paid if you need them, and check the total in the preview.',
      'Select Download PDF, or Print and save it from the print dialog.',
    ],
    benefits: [
      'Totals, tax per rate, discount and balance due worked out for you',
      '24 currencies with the right symbol and decimals, including ₹, $, €, £ and AED',
      'A real PDF with selectable text, in A4 or US Letter',
      'Your details stay in this browser for the next invoice, and Next invoice moves the number on',
    ],
    faq: [
      {
        q: 'Is my invoice uploaded anywhere?',
        a: 'No. The invoice is made in your browser and kept in this browser’s storage so it’s there when you come back. Nothing you type is sent to a server.',
      },
      { q: 'Is it free, and do I need to sign up?', a: 'It’s free with no signup, no watermark and no limit on invoices.' },
      {
        q: 'Can I add GST or VAT?',
        a: 'Yes. Give each item its tax rate and name the tax (GST, VAT, sales tax). Items with different rates are totalled separately, for example GST 5% and GST 18%. A discount comes off before tax, spread over the items in proportion to their amounts.',
      },
      {
        q: 'Does it split GST into CGST and SGST?',
        a: 'No. Each rate is shown as one line under the tax name you choose, such as GST (18%). To see how an amount splits into CGST and SGST, or IGST, use the GST calculator.',
      },
      {
        q: 'Is this a GST e-invoice?',
        a: 'No. It makes a standard invoice PDF. Businesses that must issue e-invoices with an IRN and QR code have to generate those through the government e-invoice portal.',
      },
      {
        q: 'Can I add my logo and GSTIN?',
        a: 'Yes. Choose Add logo and pick a PNG, JPG, WebP, SVG or GIF image; it appears at the top of the invoice and in the PDF. Type your GSTIN or VAT number under your business details, and the client’s under Bill to.',
      },
      {
        q: 'How do I save the invoice as a PDF?',
        a: 'Select Download PDF for an A4 or US Letter PDF with real text. If your invoice uses letters the PDF font can’t draw, such as Hindi or Malayalam script, the page warns you; use Print and choose Save as PDF to keep them.',
      },
    ],
    related: ['gst-calculator', 'discount-calculator', 'sign-pdf', 'resume-builder', 'csv-viewer'],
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
      'Fill in experience, education and skills, with one point per line under each role.',
      'Add, rename or reorder sections for projects, certifications or languages.',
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
      { q: 'Is it free?', a: 'Yes. No signup, no watermark and no paid templates.' },
      {
        q: 'Is the resume ATS-friendly?',
        a: 'The PDF holds real text in a simple single column with plain headings, which is the layout applicant tracking systems read most reliably. No layout can promise how every system scores a resume, so match your wording to the job too.',
      },
      {
        q: 'Can I add projects, certifications or languages?',
        a: 'Yes. Add a section as a list of entries (like projects), a comma-separated list (like languages) or a paragraph, then give it any heading and move it where you want.',
      },
      {
        q: 'Can I add a photo?',
        a: 'No. The layout is text only, with no photo or icons, which keeps it easy for hiring systems to read. If an employer asks for a photo, send it separately.',
      },
      {
        q: 'How do I keep a copy to edit later?',
        a: 'Your resume is saved in this browser. To move it to another device or keep it safe, select Save backup, and later Open backup to load it again.',
      },
      {
        q: 'Should it fit on one page?',
        a: 'One page suits most people with under ten years of experience. If yours runs to two pages, page breaks and page numbers are handled for you in the PDF.',
      },
    ],
    related: ['word-counter', 'compress-pdf', 'invoice-generator', 'markdown-editor'],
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
    steps: [
      'Drop a CSV, TSV or Excel file, or paste the rows.',
      'Change the separator if the columns look wrong, and untick First row is the header if your file has none.',
      'Search, or select a column heading to sort by it.',
      'Select Download CSV to save the rows you’re looking at.',
    ],
    benefits: [
      'Finds the separator for you: commas, semicolons, tabs or pipes',
      'Handles quoted fields, line breaks inside cells and large files',
      'Number columns sort as numbers, including amounts like ₹12,480',
      'Opens .xlsx workbooks too, one sheet at a time',
    ],
    faq: [
      { q: 'Is my file uploaded?', a: 'No. The file is read by your browser and never leaves your device.' },
      { q: 'Is it free?', a: 'Yes. No signup and no limit on how many files you open.' },
      {
        q: 'Why are all my values in one column?',
        a: 'The file uses a different separator than expected. Pick Semicolon, Tab or Pipe from the separator choices and the columns will split.',
      },
      {
        q: 'How big a file can it open?',
        a: 'Files with hundreds of thousands of rows open fine on most computers. The table shows 100 rows at a time and search and sort work across all of them. Excel sheets with more than 5 million filled cells are too big to open in the browser.',
      },
      {
        q: 'Can it open Excel files?',
        a: 'Yes, .xlsx and .xlsm workbooks, one sheet at a time with a sheet picker. Old .xls and .ods files have to be saved as .xlsx first.',
      },
      {
        q: 'Can I edit the CSV?',
        a: 'This tool is for viewing, searching and sorting. You can download the filtered and sorted rows as a new CSV.',
      },
      {
        q: 'Can I turn a CSV into JSON?',
        a: 'Not here. Paste the rows or open the file in the CSV to JSON converter, which turns each row into an object whose keys come from the first row.',
      },
    ],
    related: ['csv-to-json', 'excel-to-csv', 'json-formatter', 'invoice-generator', 'markdown-editor'],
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
      { q: 'Is it free?', a: 'Yes. No signup and no limit on how many workbooks you convert.' },
      {
        q: 'Does it work with old .xls files?',
        a: 'No. It reads .xlsx and .xlsm, the format Excel has used since 2007. Open an .xls file in Excel or another spreadsheet app and save it as .xlsx first.',
      },
      {
        q: 'What happens to formulas and dates?',
        a: 'Each cell gets the value the formula showed when the workbook was last saved, which is what a CSV can hold. Dates come out as YYYY-MM-DD, with the time added when a cell has one.',
      },
      {
        q: 'Which separator should I pick?',
        a: 'Comma for most apps. Semicolon if the file is for Excel in a country that uses a comma as the decimal mark. Keep the byte-order mark ticked if the CSV will be opened in Excel, so accents and ₹ show correctly.',
      },
      {
        q: 'How big a workbook can it convert?',
        a: 'Each sheet can hold up to 5 million filled cells. Bigger sheets are refused so the browser tab doesn’t run out of memory.',
      },
      {
        q: 'What about hidden sheets?',
        a: 'Hidden sheets are left unticked and out of the list. Select the Show hidden sheets option above the list to see and convert them.',
      },
    ],
    related: ['csv-viewer', 'csv-to-json', 'json-formatter', 'invoice-generator'],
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
      { q: 'Is it free?', a: 'Yes. No signup and no limits.' },
      {
        q: 'Which Markdown does it support?',
        a: 'CommonMark with tables, strikethrough, task lists and links that turn clickable on their own, which covers what most README files and notes use.',
      },
      {
        q: 'How do I convert Markdown to HTML?',
        a: 'Select .html to download a standalone page with its own styles, or Copy HTML to paste the markup somewhere else. HTML tags typed in the text are shown as text, not run.',
      },
      {
        q: 'Why doesn’t a single line break show in the preview?',
        a: 'In Markdown, lines next to each other join into one paragraph. Leave a blank line to start a new paragraph, or end a line with two spaces or a backslash to break it.',
      },
      { q: 'Can I turn Markdown into a PDF?', a: 'Yes. Select Print and choose Save as PDF in the print dialog.' },
    ],
    related: ['word-counter', 'find-and-replace', 'text-compare', 'resume-builder', 'csv-viewer'],
  },
};

export const officeToolPages: Record<string, ToolPageData> = Object.fromEntries(Object.entries(pages).map(([slug, p]) => [slug, { ...p, slug, kind: 'office' as const }]));
