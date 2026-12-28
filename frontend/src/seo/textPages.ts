// Landing pages for the text tools. Same rules as pages.ts: titles under ~60
// characters, descriptions under ~155, and answers that match what the tools do.
// Everything runs in the browser; typed text is never sent anywhere.
// content.test.ts ties the figures and examples quoted here to the code in src/text.

import type { ToolPageData } from './pages';

export type TextToolId = 'count' | 'case' | 'compare' | 'lorem' | 'replace' | 'dedupe' | 'sort' | 'breaks' | 'md2html' | 'html2md';

const PRIVATE = {
  q: 'Is my text sent anywhere?',
  a: 'No. Your text is handled in your browser and never sent to a server. It is kept in this tab so a reload doesn’t lose it, and is cleared when you close the tab.',
};
const FREE = { q: 'Is it free?', a: 'Yes. No signup, no limit and nothing to install. It works in the browser on your phone, tablet or computer.' };

export const textToolPages: Record<string, ToolPageData> = {
  'word-counter': {
    slug: 'word-counter',
    kind: 'text',
    text: 'count',
    group: 'text',
    name: 'Word counter',
    title: 'Word Counter — Count Words and Characters Online | editor',
    description:
      'Count words, characters, sentences and paragraphs as you type. See reading time and your most used words. Free, private, works in any language.',
    h1: 'Word counter',
    howTo: 'How to count words',
    intro: 'Type or paste your text to count words and characters as you go. Handy for essays, posts, ads and meta descriptions with a limit.',
    steps: [
      'Type or paste your text in the box, or open a text file.',
      'Read the counts above the box; they update as you type.',
      'Compare Characters with your limit, such as 160 for one text message.',
      'Look at Most used words to spot repeats.',
    ],
    benefits: [
      'Words, characters with and without spaces, sentences, paragraphs and lines',
      'Reading and speaking time',
      'Most used words, with common words left out',
      'Works for English, Malayalam, Hindi, Arabic, Chinese and other languages',
    ],
    faq: [
      {
        q: 'How are words counted?',
        a: 'A word is a run of letters or numbers. Words joined by an apostrophe, hyphen or dot, like don’t, e-mail or 2.5, count as one. In Chinese and Japanese each character counts as one word, as in word processors.',
      },
      {
        q: 'Do characters include spaces?',
        a: 'Both counts are shown: Characters counts everything, spaces included, and Without spaces leaves out spaces, tabs and line breaks. An emoji or an accented letter counts as one character.',
      },
      { q: 'How is reading time worked out?', a: 'At 238 words a minute, an average silent reading speed for adults. Speaking time, shown under the box, uses 150 words a minute.' },
      {
        q: 'Is this the same as the character count on X (Twitter)?',
        a: 'Not quite. X allows 280 characters in a post on a free account, but it counts every link as 23 characters and each emoji as 2. This page counts them as written, so use the Social media character counter for posts on X.',
      },
      {
        q: 'How many characters fit in a meta description or a text message?',
        a: 'Google shows about 120 to 160 characters of a meta description, so aim for about 155. One SMS holds 160 characters of plain English text, or 70 when it has an emoji or letters such as Malayalam or Hindi; longer messages are sent in parts.',
      },
      PRIVATE,
      FREE,
    ],
    related: ['social-media-character-counter', 'case-converter', 'find-and-replace', 'text-compare'],
  },

  'case-converter': {
    slug: 'case-converter',
    kind: 'text',
    text: 'case',
    group: 'text',
    name: 'Case converter',
    title: 'Case Converter — Upper, Lower, Title, Sentence Case | editor',
    description:
      'Change text to UPPER CASE, lower case, Title Case, Sentence case, camelCase, snake_case and more in one click. Free, private, no signup.',
    h1: 'Case converter',
    howTo: 'How to change the case of text',
    intro: 'Fix text typed with Caps Lock on, make a proper headline, or turn words into variable names. Paste your text and pick a case.',
    steps: [
      'Type or paste your text in the box.',
      'Select the case you want, such as Sentence case or Title Case.',
      'Select Undo if the result isn’t what you wanted, and try another case.',
      'Select Copy, or Download to save a text file.',
    ],
    benefits: [
      'Sentence case, lower, UPPER, Title Case and Capitalize Each Word',
      'camelCase, PascalCase, snake_case, kebab-case and CONSTANT_CASE for code',
      'Title Case keeps short words like “of” and “the” lower case, and keeps NASA-style capitals',
      'Undo the last change in one click',
    ],
    faq: [
      {
        q: 'What is the difference between Title Case and Sentence case?',
        a: 'Title Case is for headlines: every word gets a capital except short words such as a, and, of and the, unless they start or end the title or follow a colon. Sentence case is for ordinary writing: only the first word of each sentence gets a capital.',
      },
      {
        q: 'What is the difference between Title Case and Capitalize Each Word?',
        a: 'Title Case follows headline style and keeps short words like of and the lower case. Capitalize Each Word puts a capital on every word, short ones included.',
      },
      {
        q: 'What does Sentence case do?',
        a: 'It makes everything lower case, then puts a capital at the start of each sentence and each line, and on the word “I”, as in I’m and I’ve. Names need a capital by hand afterwards.',
      },
      {
        q: 'Does Title Case keep acronyms like NASA?',
        a: 'Yes. A word already written all in capitals, such as NASA or PDF, stays that way. If the whole text is in capitals, all of it is changed, since those capitals were most likely from Caps Lock.',
      },
      {
        q: 'What do camelCase, snake_case and kebab-case do?',
        a: 'They turn each line into one name for code: theQuickBrownFox, the_quick_brown_fox and the-quick-brown-fox. Spaces and punctuation are dropped and words already in camelCase are split first, so you can switch between styles. Every other case keeps your line breaks.',
      },
      PRIVATE,
      FREE,
    ],
    related: ['word-counter', 'find-and-replace', 'slug-generator', 'text-compare'],
  },

  'text-compare': {
    slug: 'text-compare',
    kind: 'text',
    text: 'compare',
    group: 'text',
    name: 'Compare text',
    title: 'Compare Text Online — Find the Difference | editor',
    description:
      'Paste two versions of a text to see what was added, removed or changed, down to the word. Free, private diff checker that runs in your browser.',
    h1: 'Compare two texts',
    howTo: 'How to compare two texts',
    intro: 'Find every difference between two versions of a document, an email or some code. Changed lines are marked, and so are the words that changed in them.',
    steps: [
      'Paste the original text on the left and the changed text on the right.',
      'Turn on Ignore capitals or Ignore spacing if those differences don’t matter to you.',
      'Select Compare.',
      'Read the result: removed lines in red, added lines in green, changed words marked.',
    ],
    benefits: [
      'Line by line, with the changed words marked',
      'Can ignore differences in capitals and spacing',
      'Long unchanged parts are folded so you see the changes',
      'Nothing is uploaded, so it is safe for private documents',
    ],
    faq: [
      {
        q: 'How does it show the differences?',
        a: 'Lines only in the original are shown in red with a minus sign, lines only in the changed text in green with a plus sign. When a line was edited, the words that changed are marked inside it.',
      },
      {
        q: 'What do Ignore capitals and Ignore spacing do?',
        a: 'Ignore capitals treats Apple and apple as the same. Ignore spacing skips every difference in spaces and tabs, not only at the ends of lines, so a line that was only indented differently shows as unchanged.',
      },
      { q: 'Can I compare code?', a: 'Yes. Text is compared exactly as written, in a fixed-width font. Turn on Ignore spacing to skip indentation changes.' },
      { q: 'Can I compare Word or PDF files?', a: 'Copy the text out of each document and paste it here. Text files such as .txt, .md, .csv and code files can be opened directly.' },
      {
        q: 'Is there a size limit?',
        a: 'Files you open can be up to 5 MB each. Very long texts that are also very different can take too long to compare in the browser; the page says so, and you can compare them a part at a time. The result shows up to 5,000 lines.',
      },
      PRIVATE,
      FREE,
    ],
    related: ['word-counter', 'find-and-replace', 'case-converter', 'lorem-ipsum-generator'],
  },

  'lorem-ipsum-generator': {
    slug: 'lorem-ipsum-generator',
    kind: 'text',
    text: 'lorem',
    group: 'text',
    name: 'Lorem ipsum generator',
    title: 'Lorem Ipsum Generator — Placeholder Text | editor',
    description:
      'Make Lorem ipsum placeholder text by paragraphs, sentences, words or list items, as plain text or HTML. Copy in one click. Free, no signup.',
    h1: 'Lorem ipsum generator',
    howTo: 'How to make placeholder text',
    intro: 'Fill a design, a mockup or a web page with placeholder text. Choose how much you need and copy it as plain text or HTML.',
    steps: [
      'Choose paragraphs, sentences, words or list items, and how many.',
      'Choose plain text or HTML.',
      'Untick Start with “Lorem ipsum” if you don’t want the classic first line.',
      'Select Copy, or New text for a different mix.',
    ],
    benefits: ['Paragraphs, sentences, words or list items', 'Plain text or HTML with p, ul and li tags', 'Start with “Lorem ipsum dolor sit amet” or not', 'Up to 100 paragraphs or 10,000 words'],
    faq: [
      {
        q: 'What is Lorem ipsum?',
        a: 'Scrambled Latin taken from Cicero’s “On the Ends of Good and Evil”, written in 45 BC. Printers and designers have long used it as filler text because it looks like real text without drawing attention to the words.',
      },
      {
        q: 'Why use placeholder text instead of real words?',
        a: 'So people judge the layout, fonts and spacing without reading the words. Real copy that isn’t final tends to pull comments about what it says rather than how the page looks.',
      },
      { q: 'Can I use it commercially?', a: 'Yes. The words are centuries old and free to use anywhere, in any project.' },
      { q: 'Can I get it as HTML?', a: 'Yes. Choose HTML to get paragraphs wrapped in p tags, or list items in a ul list.' },
      { q: 'How much text can I make at once?', a: 'Up to 100 paragraphs, 500 sentences, 10,000 words or 200 list items. The word count of the result is shown under the box.' },
      { q: 'Is anything sent to a server?', a: 'No. The text is made in your browser, and nothing you choose here is sent anywhere.' },
      FREE,
    ],
    related: ['word-counter', 'case-converter', 'markdown-editor', 'find-and-replace'],
  },

  'find-and-replace': {
    slug: 'find-and-replace',
    kind: 'text',
    text: 'replace',
    group: 'text',
    name: 'Find and replace',
    title: 'Find and Replace Text Online — With Regex | editor',
    description:
      'Find and replace words in any text. Match case, whole words only or regular expressions, with every match highlighted. Free, private, no signup.',
    h1: 'Find and replace text',
    howTo: 'How to find and replace text',
    intro: 'Change a word or phrase everywhere in a text at once. See every match highlighted before you replace, and undo if you change your mind.',
    steps: [
      'Paste your text, or open a text file.',
      'Type what to find and what to put in its place.',
      'Turn on Match case, Whole words only or Regular expression if you need them.',
      'Select Replace all, then copy or download the result.',
    ],
    benefits: [
      'Every match highlighted, with a count',
      'Match case and whole words only',
      'Regular expressions with $1 groups and \\n for new lines',
      'Undo the last replace in one click',
    ],
    faq: [
      { q: 'How do I remove a word everywhere?', a: 'Type the word in Find, leave Replace with empty, and select Replace all.' },
      {
        q: 'Is it case sensitive?',
        a: 'Not unless you turn on Match case. Without it, finding apple also finds Apple and APPLE, and each one is replaced with exactly what you typed in Replace with.',
      },
      {
        q: 'What does Whole words only do?',
        a: 'It matches the word only where it stands alone, so finding cat skips category and scat. Letters, digits and underscores next to it count as part of a word.',
      },
      {
        q: 'How do I use regular expressions?',
        a: 'Turn on Regular expression. Find then takes a JavaScript pattern, such as \\d+ for numbers or ^ for the start of each line. In Replace with, $1 puts back the first group in brackets, $& the whole match, and \\n a new line.',
      },
      { q: 'Can I replace line breaks?', a: 'Yes. Turn on Regular expression, type \\n in Find, and type a space or a comma in Replace with to join lines.' },
      PRIVATE,
      FREE,
    ],
    related: ['word-counter', 'case-converter', 'regex-tester', 'text-compare'],
  },

  'remove-duplicate-lines': {
    slug: 'remove-duplicate-lines',
    kind: 'text',
    text: 'dedupe',
    group: 'text',
    name: 'Remove duplicate lines',
    title: 'Remove Duplicate Lines Online — Keep Unique Lines | editor',
    description:
      'Delete repeated lines from a list and keep the first of each, in the original order. Ignore capitals or spaces if you like. Free, private, no signup.',
    h1: 'Remove duplicate lines',
    intro: 'Clean up a list of emails, names, keywords or links. Paste it and every repeated line is taken out at once, keeping the first time each one appears.',
    steps: [
      'Paste your list, one item per line, or open a text file.',
      'Turn on Ignore capitals if Apple and apple should count as the same line.',
      'Read the result below; it shows how many lines were removed.',
      'Select Copy result, or Download to save a text file.',
    ],
    benefits: [
      'Keeps the first of each line, in the order you pasted them',
      'Can ignore capitals and spaces at the ends of lines',
      'Can remove empty lines too',
      'Handles lists of many thousands of lines in the browser',
    ],
    faq: [
      {
        q: 'Which copy of a repeated line is kept?',
        a: 'The first one. Every later copy is taken out and the remaining lines stay in the order you pasted them. To put them in order as well, use Sort lines.',
      },
      {
        q: 'Are Apple and apple the same line?',
        a: 'Not unless you turn on Ignore capitals. With it on, the first way the line was written is kept, so Apple stays and apple is removed.',
      },
      {
        q: 'What does Ignore spaces at the ends do?',
        a: 'It is on at the start. Spaces and tabs before or after a line are ignored when comparing, and taken off the lines in the result, so “red” and “red ” count as one line. Spaces inside a line still count.',
      },
      {
        q: 'What happens to empty lines?',
        a: 'Empty lines are never counted as duplicates, so paragraphs stay apart. Turn on Remove empty lines to take all of them out.',
      },
      { q: 'Can I remove duplicates from a CSV or Excel column?', a: 'Copy the column and paste it here, one value per line. Whole CSV rows work too: a row is removed only when all of it matches an earlier row.' },
      PRIVATE,
      FREE,
    ],
    related: ['sort-lines', 'remove-line-breaks', 'find-and-replace', 'text-compare'],
  },

  'sort-lines': {
    slug: 'sort-lines',
    kind: 'text',
    text: 'sort',
    group: 'text',
    name: 'Sort lines',
    title: 'Sort Lines Online — Alphabetical, Numeric, Shuffle | editor',
    description:
      'Sort a list A to Z or Z to A, by number or by length, reverse it or shuffle it. Remove empty and repeated lines at the same time. Free and private.',
    h1: 'Sort lines',
    howTo: 'How to sort lines of text',
    intro: 'Put any list in order: names, words, numbers or file names. Paste it, pick an order and copy the sorted list.',
    steps: [
      'Paste your list, one item per line, or open a text file.',
      'Pick an order, such as A to Z, By number or Shuffle.',
      'Turn Ignore capitals, Remove empty lines or Remove duplicates on or off.',
      'Select Copy result, or Download to save a text file.',
    ],
    benefits: [
      'A to Z, Z to A, by number, shortest or longest first',
      'Natural order, so Item 2 comes before Item 10',
      'Reverse the order, or shuffle it at random',
      'Remove empty and repeated lines at the same time',
    ],
    faq: [
      {
        q: 'Does Item 10 come after Item 9?',
        a: 'Yes. A to Z sorts numbers inside lines by their value, so Item 2 comes before Item 10, the way a person would order them. Accented letters are sorted with their plain letters.',
      },
      {
        q: 'How does By number work?',
        a: 'Each line is sorted by the first number in it, such as 12 in “Item 12” or -3.5 in “x = -3.5”. Commas between thousands are understood, so 1,200 comes after 950. Lines with no number go at the end, A to Z.',
      },
      {
        q: 'What does Ignore capitals do?',
        a: 'It is on at the start, so apple, Banana and cherry sort as words. Turn it off to put every line that starts with a capital before the lines that start with a small letter.',
      },
      {
        q: 'How random is Shuffle?',
        a: 'Every order is equally likely: it uses your browser’s secure random numbers. Select Shuffle again for a new order, for example to pick a random winner or a random order of turns.',
      },
      { q: 'Can I sort by a column of a CSV?', a: 'Not here; lines are sorted as whole lines. Open the file in the CSV viewer and select a column heading to sort by it.' },
      PRIVATE,
      FREE,
    ],
    related: ['remove-duplicate-lines', 'remove-line-breaks', 'csv-viewer', 'case-converter'],
  },

  'remove-line-breaks': {
    slug: 'remove-line-breaks',
    kind: 'text',
    text: 'breaks',
    group: 'text',
    name: 'Remove line breaks',
    title: 'Remove Line Breaks and Extra Spaces Online | editor',
    description:
      'Fix text copied from a PDF or an email: join broken lines, keep paragraphs, and remove extra spaces, tabs and empty lines. Free, private, no signup.',
    h1: 'Remove line breaks',
    howTo: 'How to remove line breaks',
    intro: 'Text copied from a PDF, an email or a subtitle file often breaks in the middle of sentences. Paste it here to join the lines back up and tidy the spacing.',
    steps: [
      'Paste your text, or open a text file.',
      'Pick Keep paragraphs to join lines but keep the gaps between paragraphs, or Remove all line breaks for one long line.',
      'Leave Remove extra spaces and tabs on to turn double spaces into one.',
      'Select Copy result, or Download to save a text file.',
    ],
    benefits: [
      'Joins lines broken in the middle of sentences',
      'Keeps paragraphs apart, or makes everything one line',
      'Removes double spaces, tabs and spaces at the ends of lines',
      'Can remove only the empty lines and keep the rest',
    ],
    faq: [
      {
        q: 'What is the difference between the options?',
        a: 'Remove all line breaks makes the whole text one line. Keep paragraphs joins the lines of each paragraph and keeps one empty line between paragraphs. Remove empty lines only keeps every line but takes out the empty ones. Keep line breaks changes only the spacing.',
      },
      {
        q: 'Why does text copied from a PDF have line breaks everywhere?',
        a: 'A PDF stores each line of a page separately, so copying gives you a line break at the end of every line. Keep paragraphs puts the sentences back together, as long as the paragraphs were separated by an empty line.',
      },
      {
        q: 'What counts as extra spaces?',
        a: 'Two or more spaces or tabs in a row, which become one space, and spaces at the start and end of each line, which are removed. Line breaks are handled by the option you pick.',
      },
      {
        q: 'Are lines joined with a space?',
        a: 'Yes, with one space, so the last word of one line and the first word of the next don’t run together. Empty lines are dropped whenever lines are joined.',
      },
      {
        q: 'Does it work with Windows line breaks?',
        a: 'Yes. Windows (CR LF), Mac and Linux line breaks are all understood, and the result uses plain line breaks that work everywhere.',
      },
      PRIVATE,
      FREE,
    ],
    related: ['remove-duplicate-lines', 'sort-lines', 'find-and-replace', 'word-counter'],
  },

  'markdown-to-html': {
    slug: 'markdown-to-html',
    kind: 'text',
    text: 'md2html',
    group: 'text',
    name: 'Markdown to HTML',
    title: 'Markdown to HTML Converter — With Preview | editor',
    description:
      'Convert Markdown to clean HTML in your browser, with tables and task lists. See a preview, copy the code or download a full HTML page. Free, no signup.',
    h1: 'Markdown to HTML converter',
    howTo: 'How to convert Markdown to HTML',
    intro: 'Paste Markdown from a README, a note or a chat and get the HTML for a web page, a blog or an email. Check how it looks in the preview first.',
    steps: [
      'Paste or type Markdown, or open a .md file.',
      'Turn on Line breaks as <br> if single line breaks should stay as new lines.',
      'Switch to Preview to check how it looks.',
      'Select Copy HTML, or Download to save it; turn on Full HTML page for a page you can open in any browser.',
    ],
    benefits: [
      'Headings, lists, links, images, code blocks and quotes',
      'GitHub-style tables, strikethrough and task lists',
      'HTML code and a live preview',
      'Just the HTML to paste, or a full page with simple styles',
    ],
    faq: [
      {
        q: 'Which Markdown does it understand?',
        a: 'CommonMark, the standard Markdown, plus GitHub-style tables, ~~strikethrough~~, task lists written as - [ ] and - [x], and web addresses turned into links. It uses markdown-it, the same converter as the Markdown editor.',
      },
      {
        q: 'What happens to HTML tags in my Markdown?',
        a: 'They are shown as text, not passed through, so the HTML you get can’t contain scripts or other tags pasted in by mistake. Links starting with javascript: are left as plain text too.',
      },
      {
        q: 'Why are my lines joined together?',
        a: 'In standard Markdown, a single line break inside a paragraph is only a space; an empty line starts a new paragraph. Turn on Line breaks as <br> to keep each line break, as GitHub comments do.',
      },
      {
        q: 'What does Full HTML page add?',
        a: 'A complete page with a doctype, a title taken from your first heading, and simple readable styles, so you can save it as an .html file and open it in any browser. Without it you get only the HTML for the content, to paste into a page or a CMS.',
      },
      { q: 'Can I write and edit Markdown here?', a: 'This page is for converting. To write a longer document with a toolbar and a side by side preview, use the Markdown editor.' },
      PRIVATE,
      FREE,
    ],
    related: ['html-to-markdown', 'markdown-editor', 'lorem-ipsum-generator', 'word-counter'],
  },

  'html-to-markdown': {
    slug: 'html-to-markdown',
    kind: 'text',
    text: 'html2md',
    group: 'text',
    name: 'HTML to Markdown',
    title: 'HTML to Markdown Converter Online | editor',
    description:
      'Convert HTML or a whole web page to clean Markdown, with tables, links, lists and code blocks. Choose heading and link styles. Free, private, no signup.',
    h1: 'HTML to Markdown converter',
    howTo: 'How to convert HTML to Markdown',
    intro: 'Turn HTML into Markdown for a README, a wiki, notes or a static site. Paste a snippet or a whole page and copy the Markdown.',
    steps: [
      'Paste HTML, or open an .html file.',
      'Pick the heading, bullet, code block and link styles you want.',
      'Check the Markdown below; it updates as you type.',
      'Select Copy Markdown, or Download to save an .md file.',
    ],
    benefits: [
      'Headings, lists, links, images, bold, italic and code',
      'Tables, strikethrough and task lists in GitHub style',
      'Scripts, styles and forms are left out',
      'Choose # or underlined headings, - or * bullets, and inline or listed links',
    ],
    faq: [
      {
        q: 'Can I paste a whole web page?',
        a: 'Yes. Only the content of the page is converted; the head, scripts, styles, forms and embedded frames are left out. To convert a live page, open it, view its source or copy its HTML, and paste it here.',
      },
      {
        q: 'Are tables converted?',
        a: 'Yes, to GitHub-style Markdown tables, when the table has a heading row. A table without one is kept as HTML, which most Markdown readers still show as a table.',
      },
      {
        q: 'Does it run the scripts in my HTML?',
        a: 'No. The HTML is read by your browser into a hidden copy that is never shown, so scripts in it don’t run, and they are left out of the Markdown. Links starting with javascript: keep only their text.',
      },
      {
        q: 'What do the style options change?',
        a: 'Headings can be written as # Title or underlined with === and ---. Bullets can start with - or *. Code blocks can be fenced with ``` or indented by four spaces. Links can be inline [text](address), or numbered with the addresses listed at the end.',
      },
      { q: 'Which converter does it use?', a: 'Turndown, a widely used open source HTML to Markdown library, with its plugin for GitHub Flavored Markdown.' },
      PRIVATE,
      FREE,
    ],
    related: ['markdown-to-html', 'markdown-editor', 'find-and-replace', 'remove-line-breaks'],
  },
};
