// Landing pages for the everyday tools: QR code maker, unit converter, mind map,
// pomodoro timer and password generator. Same rules as pages.ts: titles under ~60
// characters, descriptions under ~155, and answers that match what the tools do.
// Everything runs in the browser.

import type { ToolPageData } from './pages';

export type EverydayToolId = 'qr' | 'units' | 'mindmap' | 'pomodoro' | 'password';

type Page = Omit<ToolPageData, 'slug' | 'kind'> & { everyday: EverydayToolId };

const pages: Record<string, Page> = {
  'qr-code-generator': {
    everyday: 'qr',
    group: 'everyday',
    name: 'QR code generator',
    title: 'Free QR Code Generator — Links, Wi-Fi, Contacts | editor',
    description:
      'Make a QR code for a link, text, Wi-Fi, email, phone or contact card. Pick colours, add a logo, download PNG or SVG. Free, no signup, never expires.',
    h1: 'Free QR code generator',
    howTo: 'How to make a QR code',
    intro: 'Make a QR code for a website, your Wi-Fi, a contact card or any text. Choose its colours and add your logo, then download it. Codes never expire.',
    steps: ['Choose what the code should open: a link, text, Wi-Fi, email, phone, SMS or a contact.', 'Fill in the details, and pick colours, size and a logo if you like.', 'Select Download PNG or Download SVG.'],
    benefits: [
      'Static codes that work forever, with no tracking and no redirect',
      'Wi-Fi codes let guests join without typing the password',
      'Add your logo in the middle; error correction is raised so it still scans',
      'SVG export stays sharp at any print size',
    ],
    faq: [
      {
        q: 'Do these QR codes expire?',
        a: 'No. The text or link is stored inside the code itself, not on a server, so it keeps working for as long as the link it points to does.',
      },
      {
        q: 'Is my Wi-Fi password sent anywhere?',
        a: 'No. The code is made in your browser and nothing you type leaves your device.',
      },
      {
        q: 'Can I put my logo in the QR code?',
        a: 'Yes. Choose Add logo and pick an image. Error correction is set to the highest level so the code still scans with the middle covered. Test it with your phone before you print it.',
      },
      {
        q: 'Which format should I download?',
        a: 'PNG for screens, documents and social media. SVG for print, because it stays sharp at any size.',
      },
      {
        q: 'Why won’t my code scan?',
        a: 'Keep strong contrast (dark code on a light background), leave the white border around it, and make the logo smaller. Very long text makes a dense code that needs to be printed larger.',
      },
      { q: 'Is it free?', a: 'Yes. No signup, no watermark, and no limit on how many codes you make.' },
    ],
    related: ['password-generator', 'unit-converter', 'favicon-generator', 'image-to-pdf'],
  },

  'unit-converter': {
    everyday: 'units',
    group: 'everyday',
    name: 'Unit converter',
    title: 'Unit Converter — Length, Weight, Temperature and More | editor',
    description:
      'Convert length, weight, temperature, area, volume, speed, time, data, pressure, energy and fuel economy. Instant results for every unit at once.',
    h1: 'Unit converter',
    howTo: 'How to convert units',
    intro: 'Convert between metric, imperial and US units as you type. See the answer in every unit of a kind at once, from metres and feet to cents and acres.',
    steps: ['Pick what to convert, such as length or temperature.', 'Type a number and choose its unit.', 'Read the result, or see it in every other unit in the list below.'],
    benefits: [
      '13 kinds of units, from length and weight to data sizes and fuel economy',
      'Exact factors from the international definitions',
      'Results in every unit at once, with one tap to copy',
      'Works offline once the page has loaded',
    ],
    faq: [
      {
        q: 'How accurate are the conversions?',
        a: 'Each unit uses its exact international definition, for example 1 inch is exactly 2.54 cm and 1 pound is exactly 0.45359237 kg. Results are shown to 10 significant digits.',
      },
      {
        q: 'Why are there two kinds of gigabyte?',
        a: 'Disk makers use GB, where 1 GB is 1,000,000,000 bytes. Computers often count in GiB, where 1 GiB is 1,073,741,824 bytes. That is why a 500 GB drive shows as about 465 GiB.',
      },
      { q: 'Can I convert land area in cents and acres?', a: 'Yes. Area includes cents, acres, hectares, square feet and square metres. One cent is a hundredth of an acre, about 435.6 square feet.' },
      {
        q: 'Which gallon does it use?',
        a: 'Both. US gallons and UK (imperial) gallons are listed separately, as are US and UK pints and miles per gallon.',
      },
    ],
    related: ['pomodoro-timer', 'qr-code-generator', 'password-generator', 'resize-image'],
  },

  'mind-map': {
    everyday: 'mindmap',
    group: 'draw',
    name: 'Mind map',
    title: 'Free Online Mind Map Maker — No Signup | editor',
    description:
      'Make mind maps with the keyboard: Tab adds an idea, Enter adds the next. Saved on your device. Export PNG, SVG, PDF or a Markdown outline. Free.',
    h1: 'Free mind map maker',
    howTo: 'How to make a mind map',
    intro: 'Map out ideas, plans and notes from one central idea. Type to add topics and the map arranges itself. Maps save in your browser as you go.',
    steps: [
      'Select New mind map and type your central idea.',
      'Press Tab to add a topic under the selected one and Enter to add the next one beside it. Drag a topic onto another to move it.',
      'Select Export to download a PNG, SVG or PDF, a Markdown outline, or a mind map file to open again later.',
    ],
    benefits: [
      'Keyboard first: add, edit and move around without touching the mouse',
      'Tidy layout that arranges itself, with coloured branches',
      'Paste a bulleted list or outline and it becomes a map',
      'Saved on this device only; nothing is uploaded',
    ],
    faq: [
      { q: 'Is this mind map maker free?', a: 'Yes. Every feature and every export is free, with no signup, no watermark and no limit on maps or topics.' },
      {
        q: 'Where are my mind maps saved?',
        a: 'In this browser on this device, every time you change something. They are never sent to a server. To move a map to another device or keep a backup, use Export and choose Mind map file, then open that file here.',
      },
      {
        q: 'Can I turn notes or a list into a mind map?',
        a: 'Yes. Paste an indented list or a Markdown outline while a topic is selected and each line becomes a topic. You can also open a .md or .txt outline file to start a new map from it.',
      },
      {
        q: 'What are the keyboard shortcuts?',
        a: 'Tab adds a topic under the selected one, Enter adds one beside it, F2 or typing edits it, Delete removes it, the arrow keys move between topics, Space folds a branch, and Ctrl+Z undoes.',
      },
      {
        q: 'Can I use it on a phone?',
        a: 'Yes. Tap a topic to select it, use the buttons to add topics, drag with one finger to move around and pinch to zoom.',
      },
    ],
    related: ['whiteboard', 'pomodoro-timer', 'unit-converter', 'collage-maker'],
  },

  'pomodoro-timer': {
    everyday: 'pomodoro',
    group: 'everyday',
    name: 'Pomodoro timer',
    title: 'Pomodoro Timer Online — Free Focus Timer | editor',
    description:
      'A free pomodoro timer: 25 minutes of focus, then a 5 minute break, with a longer break after four. Sound and notification alerts. No signup.',
    h1: 'Pomodoro timer',
    howTo: 'How to use the pomodoro timer',
    intro: 'Work in focused blocks with short breaks in between. The timer moves from focus to break by itself and tells you when each one ends.',
    steps: ['Select Start to begin 25 minutes of focus.', 'When the bell rings, take the 5 minute break.', 'After four focus sessions, take a longer 15 minute break. Change any length in Settings.'],
    benefits: [
      'Keeps time correctly even when the tab is in the background',
      'Time left shows in the browser tab title',
      'Optional desktop notifications and a gentle bell',
      'Counts the sessions you finish today on this device',
    ],
    faq: [
      {
        q: 'What is the pomodoro technique?',
        a: 'A way of working in short, focused blocks: usually 25 minutes of work followed by a 5 minute break, with a longer break after four blocks. Each block is one pomodoro.',
      },
      { q: 'Can I change the times?', a: 'Yes. Open Settings to set the focus, short break and long break lengths, and how many focus sessions come before a long break.' },
      {
        q: 'Will it keep running in another tab?',
        a: 'Yes. The timer keeps time from the clock, so it stays right in a background tab. Turn on notifications to be told when a session ends while you are in another tab or app.',
      },
      { q: 'Keyboard shortcuts?', a: 'Space starts and pauses, R resets the current session, and N skips to the next one.' },
    ],
    related: ['mind-map', 'unit-converter', 'whiteboard', 'password-generator'],
  },

  'password-generator': {
    everyday: 'password',
    group: 'everyday',
    name: 'Password generator',
    title: 'Strong Password Generator — Random and Secure | editor',
    description:
      'Make strong random passwords in your browser with secure randomness. Choose length and characters, or easy-to-say ones. Nothing is sent or saved.',
    h1: 'Strong password generator',
    howTo: 'How to make a strong password',
    intro: 'Make random passwords that are hard to guess. They are created on your device with the browser’s secure random generator and never sent anywhere.',
    steps: ['Pick a length; 16 characters or more is a good start.', 'Choose which characters to use, or switch to Easy to say.', 'Select Copy, then paste the password where you need it.'],
    benefits: [
      'Uses your browser’s cryptographic random generator',
      'Never sent to a server and never stored',
      'Shows how strong each password is and how long it would take to guess',
      'Make up to 50 passwords at once',
    ],
    faq: [
      {
        q: 'Is it safe to make a password on a website?',
        a: 'Here, yes. The password is created in your browser with crypto.getRandomValues, the same secure source password managers use. It is not sent to a server, not saved and not logged.',
      },
      { q: 'How long should my password be?', a: 'At least 16 characters with a mix of letters, numbers and symbols. Length matters most: every extra character makes it much harder to guess.' },
      {
        q: 'What does “avoid look-alike characters” do?',
        a: 'It leaves out characters that are easy to confuse, such as I, l, 1, O and 0, which helps when you have to read or type the password by hand.',
      },
      {
        q: 'What are easy-to-say passwords?',
        a: 'Passwords built from random syllables, like “bako-rimu-tefa7”. They are easier to remember and type, but need to be longer than a fully random password to be as strong.',
      },
    ],
    related: ['qr-code-generator', 'unit-converter', 'pomodoro-timer', 'remove-exif'],
  },
};

export const everydayToolPages: Record<string, ToolPageData> = Object.fromEntries(
  Object.entries(pages).map(([slug, p]) => [slug, { ...p, slug, kind: 'everyday' as const }]),
);
