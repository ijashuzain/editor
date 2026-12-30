// Landing pages for the developer tools. Same rules as pages.ts: titles under ~60
// characters, descriptions under ~155, and answers that match what the tools
// really do. Every tool runs in the browser; nothing typed is sent anywhere.

import type { ToolPageData } from './pages';

export type DevToolId = 'json' | 'base64' | 'url' | 'uuid' | 'regex' | 'color' | 'jwt' | 'hash' | 'timestamp' | 'cron' | 'csv' | 'sql' | 'yaml' | 'base' | 'bytes' | 'beautify' | 'cssmin' | 'jsmin';

const PRIVATE = {
  q: 'Is what I paste sent anywhere?',
  a: 'No. Everything runs in your browser on this device. Nothing you type, paste or open is uploaded or saved on a server.',
};
const FREE = { q: 'Is it free?', a: 'Yes. No signup, no usage limits and no watermark. It also works offline once the page has loaded.' };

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
      {
        q: 'Does it change my data?',
        a: 'Almost never. Only spacing changes, and the order of keys if you turn on Sort keys. Like every JavaScript tool, it rounds whole numbers above 9,007,199,254,740,991, such as some 64-bit ids, writes 1.0 as 1, and keeps only the last of two keys with the same name. Store long ids as strings to be safe.',
      },
      {
        q: 'Does it accept comments or trailing commas?',
        a: 'No. It checks strict JSON, exactly what JSON.parse in browsers and Node.js accepts, so comments, a comma after the last item and single quotes are shown as errors with their line and column. Remove them before you use the file as JSON.',
      },
      { q: 'How big a file can it open?', a: 'Files up to 50 MB. Very large files take a few seconds to format, depending on your device.' },
      PRIVATE,
      FREE,
    ],
    related: ['base64', 'url-encode', 'regex-tester', 'uuid-generator', 'csv-to-json', 'yaml-to-json'],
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
    howTo: 'How to encode and decode Base64',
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
      {
        q: 'How do I turn an image into a data URL?',
        a: 'Choose Encode, open the image and tick As data: URL. The result starts with data:image/png;base64, or the type of your file, ready for an img tag or a CSS background. Files up to 25 MB can be encoded.',
      },
      PRIVATE,
      FREE,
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
    howTo: 'How to encode or decode a URL',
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
      {
        q: 'Why can my URL not be decoded?',
        a: 'Either a % is not followed by two hex digits, such as a lone % in 50% off, or the %-codes do not spell valid UTF-8 text, which happens with links made by old systems that used another encoding. The tool says which of the two it found.',
      },
      PRIVATE,
      FREE,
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
    howTo: 'How to generate UUIDs',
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
      {
        q: 'Can I tell when a UUID was made?',
        a: 'Only for versions 1, 6 and 7, which carry a time. Paste the UUID into the checker and it shows the date and time inside it. Version 4 is random, so it holds no time at all.',
      },
      PRIVATE,
      FREE,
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
    howTo: 'How to test a regular expression',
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
      {
        q: 'How do I use a captured group in the replacement?',
        a: 'Write $1 for the first group, $2 for the second and so on, or $<name> for a named group. $& puts back the whole match. The preview shows the result as you type.',
      },
      PRIVATE,
      FREE,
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
    howTo: 'How to convert a color',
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
      FREE,
    ],
    related: ['color-picker', 'json-formatter', 'base64', 'uuid-generator'],
  },

  'jwt-decoder': {
    slug: 'jwt-decoder',
    kind: 'dev',
    dev: 'jwt',
    group: 'dev',
    name: 'JWT decoder',
    title: 'JWT Decoder Online — Read Token Header and Claims | editor',
    description:
      'Decode a JSON Web Token to read its header, payload and claims, and see when it expires. Runs in your browser; the token is never sent anywhere.',
    h1: 'JWT decoder',
    howTo: 'How to decode a JWT',
    intro: 'Paste a JSON Web Token to see what is inside: the algorithm, the user it belongs to, its scopes and when it expires. Decoding happens on this device.',
    steps: ['Paste the token, with or without the word Bearer.', 'Read the header and payload, and the claims explained in plain words.', 'Check the times to see whether it has expired.'],
    benefits: [
      'Header and payload as formatted JSON, ready to copy',
      'Expiry, issued-at and not-before times shown in your time zone',
      'Common claims such as sub, aud and scope explained',
      'The token stays in your browser: nothing is uploaded or logged',
    ],
    faq: [
      {
        q: 'Is it safe to paste my token here?',
        a: 'The token is decoded by code running in your browser and is never sent to a server. Even so, treat live tokens like passwords: anyone who has one can use it until it expires.',
      },
      {
        q: 'Does this check the signature?',
        a: 'No. The signature can only be checked with the issuer’s secret or public key, which belongs on your server. Decoding shows what a token says, not whether it is genuine.',
      },
      {
        q: 'What are exp, iat and nbf?',
        a: 'They are times in seconds since 1 January 1970. exp is when the token expires, iat is when it was issued and nbf is the time before which it must not be accepted. The tool shows each as a date.',
      },
      { q: 'Why can I only see the header of some tokens?', a: 'Tokens with five parts are encrypted (JWE). Their payload can only be read with the decryption key.' },
      {
        q: 'Why does it say my token is not valid?',
        a: 'A JWT is three parts of Base64URL joined by dots, and the first part must be JSON. Most often the token was cut short when it was copied, or it is an opaque access token that is not a JWT at all. The words Bearer and Authorization:, quotes and line breaks are removed for you.',
      },
      FREE,
    ],
    related: ['base64', 'json-formatter', 'timestamp-converter', 'hash-generator'],
  },

  'hash-generator': {
    slug: 'hash-generator',
    kind: 'dev',
    dev: 'hash',
    group: 'dev',
    name: 'Hash generator',
    title: 'Hash Generator — MD5, SHA-256, SHA-512, File Checksum | editor',
    description:
      'Make MD5, SHA-1, SHA-256, SHA-384, SHA-512 and CRC-32 hashes of text or files, with HMAC, and compare a checksum. In your browser, free.',
    h1: 'Hash generator',
    howTo: 'How to make a hash or check a checksum',
    intro: 'Get every common hash of a text or a file at once, and check a download against the checksum its site publishes. Files are read on your device, never uploaded.',
    steps: ['Type or paste text, or open a file.', 'Copy the hash you need, in hex or Base64.', 'To check a download, paste its published checksum into Compare.'],
    benefits: [
      'MD5, SHA-1, SHA-256, SHA-384, SHA-512 and CRC-32 side by side',
      'HMAC with a secret key for SHA algorithms',
      'Checksums of files up to 500 MB, read on your device',
      'Paste an expected hash and see at once whether it matches',
    ],
    faq: [
      {
        q: 'How do I check a file’s checksum?',
        a: 'Open the file, then paste the checksum from the download page into Compare with a hash. The matching algorithm lights up. If nothing matches, the file is different from the one the site published.',
      },
      {
        q: 'Which hash should I use?',
        a: 'Use SHA-256 for checksums and anything new. MD5, SHA-1 and CRC-32 are fine for spotting accidental changes but can be faked on purpose, so do not rely on them for security.',
      },
      {
        q: 'Can I use this to store passwords?',
        a: 'No. Plain hashes are too fast for passwords. Use a password hashing scheme such as Argon2, bcrypt or scrypt in your app.',
      },
      { q: 'Why is my hash different from another tool’s?', a: 'Text here is hashed as UTF-8 exactly as typed. A trailing line break or space, or another text encoding, changes the hash completely.' },
      PRIVATE,
      FREE,
    ],
    related: ['base64', 'uuid-generator', 'jwt-decoder', 'password-generator'],
  },

  'timestamp-converter': {
    slug: 'timestamp-converter',
    kind: 'dev',
    dev: 'timestamp',
    group: 'dev',
    name: 'Timestamp converter',
    title: 'Unix Timestamp Converter — Epoch to Date and Back | editor',
    description:
      'Convert Unix timestamps in seconds, milliseconds, microseconds or nanoseconds to dates in any time zone, and dates back to timestamps. Free.',
    h1: 'Unix timestamp converter',
    howTo: 'How to convert a Unix timestamp',
    intro: 'Paste an epoch time to see the date it stands for, or type a date to get its timestamp. The unit is detected from the number of digits.',
    steps: ['Type or paste a timestamp, or a date such as 2026-12-15 10:30.', 'Pick a time zone if you need one other than yours.', 'Copy the date, ISO 8601 text or timestamp you need.'],
    benefits: [
      'Seconds, milliseconds, microseconds and nanoseconds, detected for you',
      'Any time zone, with summer time handled',
      'ISO 8601, UTC, HTTP date, week number and day of the year',
      'The current timestamp, ticking, one click to copy',
    ],
    faq: [
      {
        q: 'What is a Unix timestamp?',
        a: 'The number of seconds since 00:00:00 UTC on 1 January 1970, also called epoch time. JavaScript and Java often use milliseconds instead, which gives a 13-digit number.',
      },
      {
        q: 'How do I know if my timestamp is in seconds or milliseconds?',
        a: 'Count the digits. Today’s time is 10 digits in seconds, 13 in milliseconds, 16 in microseconds and 19 in nanoseconds. The tool does this for you, or you can choose the unit.',
      },
      {
        q: 'Which time zone is a date I type read in?',
        a: 'In the time zone you choose, which starts as your own. Add Z or an offset such as +05:30 to the date to give its zone yourself.',
      },
      { q: 'What happens in 2038?', a: 'Systems that store seconds in a signed 32-bit number run out on 19 January 2038. This tool uses 64-bit numbers, so it works far beyond that.' },
      PRIVATE,
      FREE,
    ],
    related: ['cron-expression-builder', 'uuid-generator', 'jwt-decoder', 'json-formatter'],
  },

  'cron-expression-builder': {
    slug: 'cron-expression-builder',
    kind: 'dev',
    dev: 'cron',
    group: 'dev',
    name: 'Cron builder',
    title: 'Cron Expression Builder — Explain and Test Cron | editor',
    description:
      'Build and check cron schedules: see any cron expression in plain English with its next run times. Presets for common jobs. Free, in your browser.',
    h1: 'Cron expression builder',
    howTo: 'How to build a cron expression',
    intro: 'Write a cron schedule, or start from a preset, and see in plain words when it runs and the next dates it will fire, before you put it on a server.',
    steps: ['Type a cron expression, pick a preset or edit one field at a time.', 'Read what it means and check the next run times.', 'Copy the expression into your crontab, CI file or scheduler.'],
    benefits: [
      'Plain-English meaning of any five-field cron expression',
      'The next eight run times, in your time zone or UTC',
      'Clear messages for values out of range and other mistakes',
      'Works with names such as MON-FRI and shortcuts such as @daily',
    ],
    faq: [
      {
        q: 'What do the five fields of a cron expression mean?',
        a: 'In order: minute (0–59), hour (0–23), day of the month (1–31), month (1–12) and day of the week (0–6, where 0 is Sunday). So 30 9 * * 1-5 runs at 09:30 on weekdays.',
      },
      {
        q: 'How do I run a job every 5 minutes?',
        a: 'Use */5 * * * *. The */5 in the minute field means every fifth minute: 0, 5, 10 and so on.',
      },
      {
        q: 'What if I set both the day of the month and the day of the week?',
        a: 'Standard cron runs the job when either one matches. 0 0 13 * 5 runs on the 13th of each month and on every Friday, not only on Friday the 13th.',
      },
      {
        q: 'Does it work for GitHub Actions, Kubernetes and Quartz?',
        a: 'GitHub Actions and Kubernetes CronJobs use standard five-field cron, so yes, and they run in UTC. Quartz and Spring add a seconds field and symbols such as L and #, which this tool does not read.',
      },
      PRIVATE,
      FREE,
    ],
    related: ['timestamp-converter', 'regex-tester', 'json-formatter'],
  },

  'csv-to-json': {
    slug: 'csv-to-json',
    kind: 'dev',
    dev: 'csv',
    group: 'dev',
    name: 'CSV to JSON',
    title: 'CSV to JSON Converter Online — and JSON to CSV | editor',
    description:
      'Convert CSV to JSON with headers, numbers and quoted fields handled, or turn a JSON array back into CSV for Excel. Free, private, no upload.',
    h1: 'CSV to JSON converter',
    howTo: 'How to convert CSV to JSON',
    intro: 'Paste a spreadsheet export or open a .csv file to get clean JSON, or go the other way and turn JSON into CSV that opens in Excel and Google Sheets.',
    steps: ['Paste CSV or open a .csv file. The separator is detected.', 'Choose objects or arrays, and whether to read numbers and true/false.', 'Copy the JSON or download it. Use Swap to go back to CSV.'],
    benefits: [
      'Comma, semicolon, tab and pipe separators, detected for you',
      'Quoted fields with commas, quotes and line breaks read correctly',
      'Keeps leading zeros in ids and phone numbers',
      'JSON to CSV too, with nested values kept as JSON',
    ],
    faq: [
      {
        q: 'How do I convert CSV to JSON?',
        a: 'Paste the CSV or open the file. Each row becomes an object whose keys come from the first row. Copy or download the JSON when it looks right.',
      },
      {
        q: 'Why are some numbers still text?',
        a: 'Values with leading zeros, such as 007 or a phone number, and very long numbers stay as text so nothing is lost. Turn off Numbers and true/false to keep every value as text.',
      },
      {
        q: 'My CSV from Excel uses semicolons. Will it work?',
        a: 'Yes. In many countries Excel saves CSV with semicolons. The separator is detected from the first lines, and you can also pick it yourself.',
      },
      {
        q: 'How do I open the converted CSV in Excel?',
        a: 'Download it and double-click the file. It is saved as UTF-8 with a marker that tells Excel so, which keeps accents and other scripts readable.',
      },
      {
        q: 'What happens to empty or repeated column names?',
        a: 'Every key comes out unique. An empty header becomes column_1, column_2 and so on by its position, and a repeated name gets a number, so two name columns become name and name_2.',
      },
      PRIVATE,
      FREE,
    ],
    related: ['json-formatter', 'sql-formatter', 'find-and-replace', 'yaml-to-json'],
  },

  'sql-formatter': {
    slug: 'sql-formatter',
    kind: 'dev',
    dev: 'sql',
    group: 'dev',
    name: 'SQL formatter',
    title: 'SQL Formatter Online — Beautify and Minify SQL | editor',
    description:
      'Format SQL queries for MySQL, PostgreSQL, SQL Server, Oracle, SQLite, BigQuery and more, or squeeze them onto one line. Free, in your browser.',
    h1: 'SQL formatter',
    howTo: 'How to format SQL',
    intro: 'Turn a long one-line query into readable SQL with clear indentation and keyword case, or minify it for code and logs. Your SQL never leaves your browser.',
    steps: ['Paste your query, or open a .sql file.', 'Pick your database and the keyword case you like.', 'Copy the formatted SQL or download it.'],
    benefits: [
      'Thirteen dialects, from MySQL and PostgreSQL to BigQuery and Snowflake',
      'UPPER, lower or as-typed keywords, with 2 spaces, 4 spaces or tabs',
      'Minify to one line, with or without comments',
      'Strings and quoted names are never changed',
    ],
    faq: [
      {
        q: 'Why does the dialect matter?',
        a: 'Databases differ in their keywords, quotes and operators. Picking yours lets the formatter read things like MySQL backticks, SQL Server square brackets or PostgreSQL dollar-quoted strings correctly.',
      },
      {
        q: 'Which databases does it support?',
        a: 'Standard SQL, PostgreSQL, MySQL, MariaDB, SQLite, SQL Server (T-SQL), Oracle (PL/SQL), BigQuery, Snowflake, Redshift, Spark SQL, Trino and Presto, and IBM Db2. Pick Standard SQL if yours is not listed.',
      },
      {
        q: 'Does formatting change what my query does?',
        a: 'No. Only spaces, line breaks and the case of keywords change. Table names, column names, strings and values stay exactly as you wrote them.',
      },
      {
        q: 'It says there is an error. What now?',
        a: 'The formatter could not read part of the query. Check that the right dialect is chosen, then look near the line and column it names for a missing quote, bracket or comma.',
      },
      PRIVATE,
      FREE,
    ],
    related: ['json-formatter', 'csv-to-json', 'regex-tester'],
  },

  'yaml-to-json': {
    slug: 'yaml-to-json',
    kind: 'dev',
    dev: 'yaml',
    group: 'dev',
    name: 'YAML to JSON',
    title: 'YAML to JSON Converter — And JSON to YAML, Free | editor',
    description:
      'Convert YAML to JSON or JSON to YAML in your browser. Shows the line and column of any error, fills in anchors and merge keys, and copies or downloads it.',
    h1: 'YAML to JSON converter',
    howTo: 'How to convert YAML to JSON',
    intro: 'Paste YAML from a config file, a Kubernetes manifest or a CI pipeline and get clean JSON, or go the other way. Errors point to the exact line.',
    steps: [
      'Choose YAML to JSON or JSON to YAML.',
      'Paste your YAML or JSON in the left box, or select Try a sample.',
      'Pick 2 or 4 spaces for the indent.',
      'Copy or download the result, or select Swap to turn it back.',
    ],
    benefits: [
      'Both ways: YAML to JSON and JSON to YAML',
      'Line and column for every error, with Go to error',
      'Anchors, aliases and << merge keys are filled in',
      'Several YAML documents become one JSON array',
    ],
    faq: [
      {
        q: 'Why did my comments disappear?',
        a: 'JSON has no comments, so YAML comments are left out of the JSON. Going from JSON to YAML there are no comments to keep.',
      },
      {
        q: 'Are dates and words like yes changed?',
        a: 'No. YAML is read with the YAML 1.2 core rules, so 2024-01-01 and yes stay as text. When writing YAML, text that another reader could take for a date, number or true/false is put in quotes.',
      },
      {
        q: 'What happens to anchors and merge keys?',
        a: 'They are filled in. An alias like *defaults is replaced by a copy of what it points to, and <<: *defaults copies those keys into the object, so the JSON shows every value in full.',
      },
      {
        q: 'What if my file has several documents?',
        a: 'Documents split by --- become one JSON array, with one item for each document in order. The status line says how many there were.',
      },
      {
        q: 'Are very large numbers kept exactly?',
        a: `Not always. Whole numbers above ${Number.MAX_SAFE_INTEGER.toLocaleString('en-US')} are rounded, as in JavaScript. Put long IDs in quotes in your YAML to keep every digit.`,
      },
      PRIVATE,
      FREE,
    ],
    related: ['json-formatter', 'csv-to-json', 'number-base-converter', 'text-to-binary'],
  },

  'number-base-converter': {
    slug: 'number-base-converter',
    kind: 'dev',
    dev: 'base',
    group: 'dev',
    name: 'Number base converter',
    title: 'Number Base Converter — Binary, Hex, Octal, Decimal | editor',
    description:
      'Convert numbers between binary, octal, decimal, hexadecimal and any base from 2 to 36 as you type. Works with very large numbers and negative numbers. Free.',
    h1: 'Number base converter',
    howTo: 'How to convert a number to another base',
    intro: 'Type a number in any row, binary, octal, decimal, hex or a base you choose, and every other row updates as you type. Big numbers keep every digit.',
    steps: [
      'Type your number in the row for the base it is written in, for example 255 in Decimal or ff in Hexadecimal.',
      'Read the same number in every other base, or pick any base from 2 to 36 in the Custom row.',
      'Turn on Group digits to make long numbers easier to read.',
      'Select Copy next to the value you need.',
    ],
    benefits: [
      'Binary, octal, decimal and hex side by side, plus any base from 2 to 36',
      'Updates as you type in any row',
      'Exact for numbers of any length, with no rounding',
      'Accepts 0x, 0b and 0o prefixes, minus signs and digit spacing',
    ],
    faq: [
      {
        q: 'How do I convert decimal to binary?',
        a: 'Type the number in the Decimal row and read the Binary row. For example, 10 is 1010 in binary, because it is 8 + 2.',
      },
      {
        q: 'How do I convert hex to decimal?',
        a: 'Type the hex value in the Hexadecimal row, with or without 0x, and read the Decimal row. Each hex digit is worth 16 times the one to its right, so ff is 15 × 16 + 15 = 255.',
      },
      {
        q: 'Which digits does a base above 10 use?',
        a: 'After 0 to 9 come the letters a to z, so a is 10, f is 15 and z is 35. That is why the highest base is 36. Capital and small letters both work.',
      },
      {
        q: 'Can it convert very large numbers?',
        a: 'Yes. Numbers of any length are converted exactly, with no rounding, so 64-bit and 128-bit values work. The status line shows how many bits the number needs.',
      },
      {
        q: 'Does it handle negative numbers or decimals?',
        a: 'Negative numbers are shown with a minus sign in every base, not as two’s complement. Numbers with a decimal point are not converted; only whole numbers work.',
      },
      PRIVATE,
      FREE,
    ],
    related: ['text-to-binary', 'color-converter', 'unit-converter', 'roman-numeral-converter'],
  },

  'text-to-binary': {
    slug: 'text-to-binary',
    kind: 'dev',
    dev: 'bytes',
    group: 'dev',
    name: 'Text to binary',
    title: 'Text to Binary Converter — And Binary to Text, Free | editor',
    description:
      'Turn text into binary, hex, octal or decimal bytes, and turn them back into text. Uses UTF-8, so emoji and every language work. Free and private.',
    h1: 'Text to binary converter',
    howTo: 'How to convert text to binary',
    intro: 'Type any text to see its bytes in binary, hex, octal or decimal, or paste bytes to read the text they hold. Emoji and every language are supported.',
    steps: [
      'Choose Text to code, or Code to text to read bytes back.',
      'Pick Binary, Hex, Octal or Decimal.',
      'Type or paste in the top box.',
      'Copy the result, or select Swap to turn it back the other way.',
    ],
    benefits: [
      'Binary, hex, octal and decimal, both ways',
      'UTF-8, so accents, Indian scripts and emoji work',
      'Reads bytes split by spaces, commas or new lines, or one unbroken run',
      'Clear messages for a wrong digit or a missing byte',
    ],
    faq: [
      {
        q: 'What is “Hi” in binary?',
        a: 'In UTF-8 it is 01001000 01101001. H is 72 and i is 105, and each is one byte of eight bits.',
      },
      {
        q: 'Why does one letter turn into several bytes?',
        a: 'Text is stored as UTF-8. Plain English letters take one byte each, but é takes two, most Indian scripts take three, and an emoji like 😀 takes four.',
      },
      {
        q: 'Can I paste binary without spaces?',
        a: 'Yes. Binary with no spaces is read eight digits at a time, and hex two digits at a time. The number of digits has to divide evenly.',
      },
      {
        q: 'Why does it say the bytes are not valid UTF-8?',
        a: 'Some bytes only make sense together, like the two bytes of é. If one is missing, extra or in the wrong order, the text cannot be read. Check that nothing was cut off when you copied it.',
      },
      {
        q: 'Is binary a way to hide or encrypt text?',
        a: 'No. Anyone can turn the binary back into text in a second. Use it for learning, puzzles and debugging, not to keep anything secret.',
      },
      PRIVATE,
      FREE,
    ],
    related: ['number-base-converter', 'base64', 'url-encode', 'hash-generator'],
  },

  'code-beautifier': {
    slug: 'code-beautifier',
    kind: 'dev',
    dev: 'beautify',
    group: 'dev',
    name: 'Code beautifier',
    title: 'Code Beautifier — Format HTML, CSS and JavaScript | editor',
    description:
      'Format messy or minified HTML, CSS and JavaScript into clean, indented code. Picks the language for you, with 2 spaces, 4 spaces or tabs. Free and private.',
    h1: 'Code beautifier for HTML, CSS and JavaScript',
    howTo: 'How to beautify code',
    intro: 'Paste code that is crammed onto one line or badly indented and get it back laid out neatly. HTML, CSS and JavaScript are recognised as you paste.',
    steps: [
      'Paste your code, or open an .html, .css or .js file.',
      'Leave Language on Auto, or pick HTML, CSS or JavaScript yourself.',
      'Choose the indent, how many blank lines to keep and where to wrap long lines.',
      'Copy the formatted code or download it.',
    ],
    benefits: [
      'HTML, CSS and JavaScript, with the language picked for you',
      'Formats the <style> and <script> inside HTML too',
      '2 spaces, 4 spaces or tabs, and optional line wrapping',
      'Built on js-beautify, the formatter behind beautifier.io',
    ],
    faq: [
      {
        q: 'Does beautifying change what my code does?',
        a: 'No. It changes spaces, indentation and line breaks, not names, values or logic. Text inside <pre> and <textarea> is left exactly as it is, because spacing there shows on the page.',
      },
      {
        q: 'Can it un-minify code?',
        a: 'It lays minified code out so you can read it again. Names a minifier shortened, like a or t, stay short, and comments it removed can’t be brought back.',
      },
      {
        q: 'How does Auto pick the language?',
        a: 'Code that starts with a tag is read as HTML, selectors followed by { property: value } as CSS, and anything else as JavaScript. The bar says what it chose; pick the language yourself if it guessed wrong.',
      },
      {
        q: 'Does it work with JSON, SCSS or TypeScript?',
        a: 'JSON formats as JavaScript, though the JSON formatter also checks it for errors. SCSS and Less usually format well with CSS chosen. TypeScript type annotations often come through fine, but JSX does not, so check the result for those.',
      },
      {
        q: 'How large a file can I open?',
        a: 'Up to 5 MB. Large files can take a few seconds, and the result updates as you type.',
      },
      PRIVATE,
      FREE,
    ],
    related: ['javascript-minifier', 'css-minifier', 'json-formatter', 'sql-formatter', 'html-to-markdown'],
  },

  'css-minifier': {
    slug: 'css-minifier',
    kind: 'dev',
    dev: 'cssmin',
    group: 'dev',
    name: 'CSS minifier',
    title: 'CSS Minifier — Compress CSS Online, Free | editor',
    description:
      'Make CSS files smaller: remove spaces and comments, shorten colors and values, and merge repeated rules. Shows the size saved. Free, in your browser.',
    h1: 'CSS minifier',
    howTo: 'How to minify CSS',
    intro: 'Paste your stylesheet and get a much smaller file that works the same, so pages load faster. You see the size before and after straight away.',
    steps: [
      'Paste your CSS, or open a .css file.',
      'Leave Merge rules on for the smallest file, and choose whether to keep /*! license */ comments.',
      'Check the size saved under the result.',
      'Copy the minified CSS or download it as style.min.css.',
    ],
    benefits: [
      'Removes spaces, line breaks and comments',
      'Shortens colors and values, like #ff0000 to red and 0px to 0',
      'Merges repeated selectors and declarations',
      'Points to the line and column of any error',
    ],
    faq: [
      {
        q: 'Will minified CSS look any different on my site?',
        a: 'No. It is written by csso, which only makes changes that give the same result. If something ever looks different, untick Merge rules: the file is a little bigger, but rules stay in their original order.',
      },
      {
        q: 'What does Merge rules do?',
        a: 'It joins selectors that share the same declarations, like .a and .b both setting color: red, and drops declarations that a later one overrides. This saves the most on large stylesheets.',
      },
      {
        q: 'Which comments are kept?',
        a: 'With Keep /*! license */ comments ticked, comments that start with /*! stay, since that is how licences are marked. Every other comment is removed.',
      },
      {
        q: 'Why does it say my CSS has an error?',
        a: 'Part of it could not be read, often a missing colon, semicolon or brace. Select Go to error to jump to that spot. Sass, Less and nested CSS need compiling to plain CSS first; rather than drop what it can’t read, the minifier stops and says where.',
      },
      {
        q: 'How much smaller will my CSS get?',
        a: 'It depends on how it is written. Neatly formatted CSS with comments often shrinks by a third or more. Your server’s gzip or Brotli compression then makes it smaller still.',
      },
      PRIVATE,
      FREE,
    ],
    related: ['code-beautifier', 'javascript-minifier', 'box-shadow-generator', 'css-gradient-generator'],
  },

  'javascript-minifier': {
    slug: 'javascript-minifier',
    kind: 'dev',
    dev: 'jsmin',
    group: 'dev',
    name: 'JavaScript minifier',
    title: 'JavaScript Minifier — Minify JS Online with Terser | editor',
    description:
      'Minify JavaScript with Terser: shorten names, compress code and drop comments, keeping licences if you like. Modern syntax and ES modules. Free and private.',
    h1: 'JavaScript minifier',
    howTo: 'How to minify JavaScript',
    intro: 'Paste a script and get a much smaller file that runs the same, for faster pages. Errors show the exact line and column.',
    steps: [
      'Paste your JavaScript, or open a .js file.',
      'Leave Shorten names and Compress code on for the smallest file.',
      'Tick ES module if the code uses import or export.',
      'Copy the result or download it as script.min.js.',
    ],
    benefits: [
      'Built on Terser, the minifier most build tools use',
      'Shortens local names and drops code that never runs',
      'Reads modern JavaScript: classes, async, ?. and ??',
      'Keeps /*! and @license comments when you want',
    ],
    faq: [
      {
        q: 'Will the minified code still work?',
        a: 'Yes, it runs the same. Names other code can see, like functions you call from HTML, keep their names unless you tick ES module. Code that reads its own function names or relies on Function.toString may behave differently, so test before you ship.',
      },
      {
        q: 'What do Shorten names and Compress code do?',
        a: 'Shorten names renames local variables and functions to one or two letters. Compress code rewrites code into shorter forms and removes code that can never run, such as an if on a value that is always false.',
      },
      {
        q: 'When should I tick ES module?',
        a: 'When the file uses import or export, or your page loads it with type=module on its script tag. Modules run in strict mode and keep their top-level names to themselves, so those names are shortened too.',
      },
      {
        q: 'Are console.log calls removed?',
        a: 'No. Calls to console are kept, unless they sit in code that can never run. Remove debug logging from your source first if you don’t want it shipped.',
      },
      {
        q: 'Does it support TypeScript, JSX or source maps?',
        a: 'No. Compile TypeScript and JSX to JavaScript first, and use your build tool if you need source maps. Code it can’t read shows an error with the line and column.',
      },
      PRIVATE,
      FREE,
    ],
    related: ['code-beautifier', 'css-minifier', 'json-formatter', 'regex-tester'],
  },
};
