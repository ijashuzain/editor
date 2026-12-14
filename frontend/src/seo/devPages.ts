// Landing pages for the developer tools. Same rules as pages.ts: titles under ~60
// characters, descriptions under ~155, and answers that match what the tools
// really do. Every tool runs in the browser; nothing typed is sent anywhere.

import type { ToolPageData } from './pages';

export type DevToolId = 'json' | 'base64' | 'url' | 'uuid' | 'regex' | 'color';

const PRIVATE = {
  q: 'Is what I paste sent anywhere?',
  a: 'No. Everything runs in your browser on this device. Nothing you type, paste or open is uploaded or saved on a server.',
};
const FREE = { q: 'Is it free?', a: 'Yes. No signup, no limits and no watermark. It also works offline once the page has loaded.' };

export const devToolPages: Record<string, ToolPageData> = {
  'json-formatter': {
    slug: 'json-formatter',
    kind: 'dev',
    dev: 'json',
    group: 'dev',
    name: 'JSON formatter',
    title: 'JSON Formatter and Validator — Beautify, Minify | editor',
    description:
      'Format, validate and minify JSON in your browser. Finds the exact line and column of errors, sorts keys, and never uploads your data. Free, no signup.',
    h1: 'JSON formatter and validator',
    howTo: 'How to format JSON',
    intro: 'Paste JSON to make it readable, check it for errors or shrink it to one line. It runs in your browser, so private data stays on your device.',
    steps: [
      'Paste your JSON, or open a .json file.',
      'Choose Format for readable JSON or Minify for one line, with 2 spaces, 4 spaces or tabs.',
      'Copy the result or download it as a file.',
    ],
    benefits: [
      'Shows the line and column of a mistake, and jumps to it',
      'Sort keys A to Z to compare two files easily',
      'Handles files of many megabytes',
      'Nothing leaves your browser',
    ],
    faq: [
      {
        q: 'How do I find the error in my JSON?',
        a: 'Paste it and the tool says what is wrong and where, as a line and column. Select Go to error to put the cursor there. Common causes are a comma after the last item, single quotes instead of double quotes, and keys without quotes.',
      },
      {
        q: 'What is the difference between Format and Minify?',
        a: 'Format puts each value on its own line with indentation, which is easier to read. Minify removes every space and line break, which makes the file smaller for sending or storing.',
      },
      { q: 'Does it change my data?', a: 'No. Values stay exactly the same. Only spacing changes, and the order of keys if you turn on Sort keys.' },
      PRIVATE,
      FREE,
    ],
    related: ['base64', 'url-encode', 'regex-tester', 'uuid-generator'],
  },

  base64: {
    slug: 'base64',
    kind: 'dev',
    dev: 'base64',
    group: 'dev',
    name: 'Base64',
    title: 'Base64 Encode and Decode Online — Text and Files | editor',
    description:
      'Encode text or files to Base64 and decode Base64 back, with full UTF-8 and URL-safe support. Runs in your browser, free and private.',
    h1: 'Base64 encode and decode',
    intro: 'Turn text or a file into Base64, or decode Base64 back to text or a file. Works with emoji and every language, and with URL-safe Base64 from JWTs.',
    steps: [
      'Choose Encode or Decode.',
      'Type or paste your text, or open a file to encode.',
      'Copy the result, or download the decoded file.',
    ],
    benefits: [
      'Full UTF-8, so accents, emoji and non-Latin scripts survive',
      'URL-safe mode (- and _ instead of + and /, no padding)',
      'Encode any file, or get a data: URL ready for HTML and CSS',
      'Decoded images and PDFs are recognised and can be downloaded',
    ],
    faq: [
      {
        q: 'What is Base64?',
        a: 'A way to write any data using only letters, digits, + and /. It is used to put files in emails, images in HTML or CSS, and data in JSON or URLs. It makes data about a third larger.',
      },
      { q: 'Is Base64 encryption?', a: 'No. Anyone can decode it. Do not use it to hide passwords or secrets.' },
      {
        q: 'What is URL-safe Base64?',
        a: 'The same thing with - and _ in place of + and /, usually without the = at the end, so it can go in a web address. JWTs use it. The decoder reads both kinds.',
      },
      { q: 'Why does my decoded text look broken?', a: 'The Base64 probably holds a file, not text. The tool says when that is the case and lets you download the file instead.' },
      PRIVATE,
    ],
    related: ['url-encode', 'json-formatter', 'image-to-pdf', 'color-converter'],
  },

  'url-encode': {
    slug: 'url-encode',
    kind: 'dev',
    dev: 'url',
    group: 'dev',
    name: 'URL encode',
    title: 'URL Encode and Decode Online — Percent-Encoding | editor',
    description:
      'Percent-encode text for URLs and query strings, or decode %20-style URLs back to text. Also splits a link into its parts and parameters. Free.',
    h1: 'URL encode and decode',
    intro: 'Make text safe to put in a web address, or turn %-codes back into readable text. Paste a full link to see its parts and query parameters.',
    steps: ['Choose Encode or Decode.', 'Pick One value for a query parameter, or Whole URL to keep / ? & = as they are.', 'Copy the result.'],
    benefits: [
      'Two modes: one value (encodeURIComponent) or a whole URL (encodeURI)',
      'Optional + for spaces, as HTML forms send them',
      'Lists the host, path and every query parameter of a pasted link',
      'Says exactly what is wrong with a broken %-code',
    ],
    faq: [
      {
        q: 'What is URL encoding?',
        a: 'Web addresses may only contain some characters. URL encoding, also called percent-encoding, writes the rest as % followed by two hex digits; a space becomes %20 and é becomes %C3%A9.',
      },
      {
        q: 'Which mode should I use?',
        a: 'Use One value for anything going inside a URL, such as a search term or a parameter value; it also encodes / ? & and =. Use Whole URL to clean up a full address while keeping its structure.',
      },
      { q: 'Should a space be %20 or +?', a: 'Both mean a space in a query string, where HTML forms use +. In the path of a URL only %20 works. Turn on + for spaces when you need form-style encoding.' },
      PRIVATE,
    ],
    related: ['base64', 'json-formatter', 'regex-tester'],
  },

  'uuid-generator': {
    slug: 'uuid-generator',
    kind: 'dev',
    dev: 'uuid',
    group: 'dev',
    name: 'UUID generator',
    title: 'UUID Generator Online — v4 and v7, Bulk | editor',
    description:
      'Generate random v4 or time-ordered v7 UUIDs, up to 1,000 at a time, with your choice of case and format. Check any UUID’s version and time.',
    h1: 'UUID generator',
    intro: 'Make unique ids for databases, tests and code. Pick a version and a format, then copy one id or a whole list.',
    steps: ['Choose version 4 (random) or version 7 (sortable by time).', 'Set how many you need and the format.', 'Copy them or download them as a text file.'],
    benefits: [
      'Version 4 and version 7 (RFC 9562)',
      'Up to 1,000 ids at once',
      'Uppercase, without hyphens or in braces',
      'Paste any UUID to see its version, variant and the time inside it',
    ],
    faq: [
      {
        q: 'Should I use version 4 or version 7?',
        a: 'Version 4 is fully random and the most common. Version 7 starts with the current time, so new ids sort after older ones, which keeps database indexes fast. Both are safe to use as unique ids.',
      },
      {
        q: 'Are these UUIDs really unique?',
        a: 'They are made with your browser’s secure random number generator. The chance of two version 4 UUIDs ever being the same is so small it can be ignored.',
      },
      { q: 'What is the difference between a UUID and a GUID?', a: 'None in practice. GUID is Microsoft’s name for the same 128-bit id, often written in uppercase and in braces, which you can choose here.' },
      PRIVATE,
    ],
    related: ['json-formatter', 'regex-tester', 'base64'],
  },

  'regex-tester': {
    slug: 'regex-tester',
    kind: 'dev',
    dev: 'regex',
    group: 'dev',
    name: 'Regex tester',
    title: 'Regex Tester Online — Test JavaScript Regex Live | editor',
    description:
      'Test regular expressions live: see every match highlighted, capture groups, named groups and a replace preview. JavaScript flavour, free.',
    h1: 'Regex tester',
    intro: 'Write a regular expression and see what it matches as you type, with every group listed. Try a replacement before you put it in your code.',
    steps: ['Type your pattern and pick flags such as g (all matches) and i (ignore case).', 'Paste the text to test it on; matches light up as you type.', 'Open Replace to preview the result with $1 or $<name>.'],
    benefits: [
      'Live highlighting of every match',
      'Numbered and named capture groups for each match',
      'Replace preview, ready to copy',
      'A pattern that runs too long is stopped, so the page never freezes',
    ],
    faq: [
      {
        q: 'Which regex flavour does this use?',
        a: 'JavaScript, as in modern browsers and Node.js. Most patterns work the same in Python, Java, PHP and Go, but some features such as lookbehind and named groups are written differently there.',
      },
      {
        q: 'What do the flags mean?',
        a: 'g finds every match instead of the first, i ignores upper and lower case, m makes ^ and $ match at each line, s lets . match line breaks, u turns on full Unicode, and y matches only at the current position.',
      },
      {
        q: 'Why does it say my pattern took too long?',
        a: 'Some patterns, such as (a+)+ on long text, try a huge number of ways to match. The tester stops after two seconds. Make the repeated parts more specific to fix it.',
      },
      PRIVATE,
    ],
    related: ['json-formatter', 'url-encode', 'uuid-generator'],
  },

  'color-converter': {
    slug: 'color-converter',
    kind: 'dev',
    dev: 'color',
    group: 'dev',
    name: 'Color converter',
    title: 'Color Converter — HEX to RGB, HSL, OKLCH, CMYK | editor',
    description:
      'Convert colors between HEX, RGB, HSL, HWB, OKLCH, HSV and CMYK, check text contrast for accessibility, and get lighter and darker shades. Free.',
    h1: 'Color converter',
    intro: 'Type a color in any format, or pick one, and get every other format ready to copy, with its contrast on white and black and a scale of shades.',
    steps: ['Type or paste a color such as #2383e2, rgb(35 131 226) or a name like teal, or use the picker.', 'Copy the format you need.', 'Check the contrast and pick a lighter or darker shade if you need one.'],
    benefits: [
      'HEX, RGB, HSL, HWB, OKLCH, HSV and CMYK, with transparency',
      'WCAG contrast ratio on white and on black, with AA and AAA grades',
      'Nine shades from light to dark for a palette',
      'Pick a color from anywhere on screen in Chrome and Edge',
    ],
    faq: [
      {
        q: 'How do I convert HEX to RGB?',
        a: 'Type the HEX code, with or without #, and the RGB value appears below it. Each pair of hex digits is one channel: in #2383e2, 23 is red (35), 83 is green (131) and e2 is blue (226).',
      },
      {
        q: 'What does the contrast ratio mean?',
        a: 'It compares how light two colors are, from 1:1 to 21:1. Normal text needs at least 4.5:1 to pass WCAG AA and 7:1 for AAA. Large text needs 3:1.',
      },
      {
        q: 'How accurate is the CMYK value?',
        a: 'It is the plain mathematical conversion. Printers use colour profiles that change the numbers, so ask your print shop for exact values.',
      },
      { q: 'Can I get a color from an image?', a: 'Yes. Use the Color picker image tool to click any pixel of a photo or screenshot.' },
      PRIVATE,
    ],
    related: ['color-picker', 'json-formatter', 'base64', 'uuid-generator'],
  },
};
