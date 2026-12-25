// Landing pages for the text tools. Same rules as pages.ts: titles under ~60
// characters, descriptions under ~155, and answers that match what the tools do.
// Everything runs in the browser; typed text is never sent anywhere.
// content.test.ts ties the figures and examples quoted here to the code in src/text.

import type { ToolPageData } from './pages';

export type TextToolId = 'count' | 'case' | 'compare' | 'lorem' | 'replace';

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
};
