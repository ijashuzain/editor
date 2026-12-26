// Landing pages for the everyday tools: QR code maker, unit converter, mind map,
// pomodoro timer, password generator, countdown timer, stopwatch, wheel spinner,
// world clock, screen recorder and Roman numerals. Same rules as pages.ts: titles under ~60
// characters, descriptions under ~155, and answers that match what the tools do.
// Everything runs in the browser.

import type { ToolPageData } from './pages';

export type EverydayToolId = 'qr' | 'units' | 'mindmap' | 'pomodoro' | 'password' | 'countdown' | 'stopwatch' | 'wheel' | 'worldclock' | 'recorder' | 'roman';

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
      {
        q: 'How big should I print a QR code?',
        a: 'At least 2 cm (about 1 inch) wide for scanning up close, and larger the further away people scan from: roughly a tenth of the scanning distance. Use the SVG, or the 2048 px PNG, for print.',
      },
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
      {
        q: 'How do I convert Celsius to Fahrenheit?',
        a: 'Choose Temperature and type the number in Celsius. The tool uses °F = °C × 9/5 + 32, so 25 °C is 77 °F. Kelvin is listed too.',
      },
      {
        q: 'Is it free, and does it work on a phone?',
        a: 'Yes to both. There is no signup and no limit, it works in any modern browser on a phone, tablet or computer, and the numbers you type are not sent anywhere.',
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
      {
        q: 'Does it remember my settings and sessions?',
        a: 'Yes. Your settings, the running timer and the number of focus sessions you finish today are kept in this browser on this device, and the count starts again each day. Nothing is sent to a server.',
      },
      {
        q: 'Can I use it on my phone?',
        a: 'Yes. The time stays right even if you leave the page, but a phone may hold back the bell and notifications while the browser is in the background, so keep the page open on screen when you need the alert.',
      },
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
        q: 'Is my password sent or saved anywhere?',
        a: 'No. The password is created in your browser with crypto.getRandomValues, the same secure source password managers use. It is not sent to a server, not saved and not logged.',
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
      {
        q: 'What do the strength and the time to guess mean?',
        a: 'Strength is worked out from how many random choices went into the password (its bits of entropy). The time to guess is how long an attacker would need on average at 10 billion guesses a second.',
      },
      {
        q: 'Can I make several passwords at once?',
        a: 'Yes. Set How many passwords to any number up to 50, then copy one of them or select Copy all. Each one is made separately with fresh random numbers.',
      },
      {
        q: 'Does every password include each kind of character I tick?',
        a: 'Yes. When you tick lowercase, uppercase, numbers or symbols, each password has at least one of each, placed at random, with the rest picked from all of them.',
      },
    ],
    related: ['qr-code-generator', 'unit-converter', 'pomodoro-timer', 'remove-exif'],
  },
  'countdown-timer': {
    everyday: 'countdown',
    group: 'everyday',
    name: 'Countdown timer',
    title: 'Countdown Timer Online — Free Timer With Alarm | editor',
    description:
      'Set a timer in hours, minutes and seconds, with an alarm when time is up, or count down to a date. Full screen, free, no signup.',
    h1: 'Online countdown timer',
    howTo: 'How to set a countdown timer',
    intro: 'Set a timer for anything from a few seconds to 99 hours, or count down the days to an event. An alarm rings when the time is up.',
    steps: [
      'Type the hours, minutes and seconds, or pick a quick length like 5 or 10 minutes.',
      'Select Start. Pause, add a minute or reset at any time.',
      'For an event, choose Until a date, give it a name and pick the date and time.',
    ],
    benefits: [
      'Keeps time correctly even when the tab is in the background',
      'An alarm, and an optional notification, when the time is up',
      'Full screen mode with a large clock for classrooms and talks',
      'Share a countdown to a date as a link',
    ],
    faq: [
      { q: 'Will the alarm ring if I switch tabs?', a: 'Yes. The timer keeps time from the clock, so it stays right in a background tab, and the alarm rings when it reaches zero. Turn on notifications to see an alert while you are in another app.' },
      { q: 'Can I count down to a date, like New Year or a launch?', a: 'Yes. Choose Until a date, then pick the date and time. It shows the days, hours, minutes and seconds left, and Copy link gives you a link that opens the same countdown.' },
      { q: 'Is my timer saved if I close the page?', a: 'Yes. The timer is saved in this browser, not on a server, so if you close the tab and open the page again it carries on with the right time left. The alarm can only ring while the page is open.' },
      { q: 'How do I show it on a big screen?', a: 'Select Full screen, or press F. Press Esc to leave full screen.' },
      { q: 'Keyboard shortcuts?', a: 'Space starts and pauses, R resets and F switches full screen.' },
      { q: 'How long can the timer run?', a: 'Up to 99 hours, 59 minutes and 59 seconds. For anything longer, choose Until a date and count down to the day itself.' },
    ],
    related: ['stopwatch', 'pomodoro-timer', 'world-clock', 'wheel-spinner'],
  },

  'stopwatch': {
    everyday: 'stopwatch',
    group: 'everyday',
    name: 'Stopwatch',
    title: 'Online Stopwatch With Laps — Free and Accurate | editor',
    description: 'A free online stopwatch that times to the hundredth of a second, with laps, fastest and slowest lap, and laps you can copy or download as CSV.',
    h1: 'Online stopwatch',
    howTo: 'How to use the stopwatch',
    intro: 'Time a run, a talk, a recipe or a test. Mark laps as you go and see your fastest and slowest. It keeps counting even if you close the tab.',
    steps: ['Select Start, or press Space.', 'Select Lap, or press L, to mark each lap while it runs.', 'Select Stop, then copy the laps or download them as a CSV file.'],
    benefits: [
      'Times to a hundredth of a second, from the system clock',
      'Laps with their own times, with the fastest and slowest marked',
      'Carries on counting after a reload or a closed tab',
      'Full screen mode for a big, easy-to-read display',
    ],
    faq: [
      { q: 'How accurate is it?', a: 'It reads the time from your device’s clock rather than counting ticks, so it doesn’t drift when the tab is in the background or the computer is busy. The display shows hundredths of a second.' },
      { q: 'What happens if I close the tab?', a: 'The start time is saved in this browser. Open the page again and it shows the right time, still running, with your laps.' },
      { q: 'Can I save my lap times?', a: 'Yes. Copy laps puts them on your clipboard ready to paste into a spreadsheet, and Download CSV saves a file with each lap’s time and the running total.' },
      { q: 'Keyboard shortcuts?', a: 'Space starts and stops, L marks a lap, R resets once it is stopped, and F switches full screen.' },
      { q: 'Does it work on a phone?', a: 'Yes. Tap Start and Lap on the screen. Because it reads the clock, the time is still right if the screen locks or you switch apps while it runs.' },
      { q: 'Are my times sent anywhere?', a: 'No. Your times and laps are kept in this browser on this device and are never sent to a server. Reset clears them.' },
    ],
    related: ['countdown-timer', 'pomodoro-timer', 'world-clock', 'unit-converter'],
  },

  'wheel-spinner': {
    everyday: 'wheel',
    group: 'everyday',
    name: 'Wheel spinner',
    title: 'Wheel Spinner — Spin the Wheel to Pick a Name | editor',
    description:
      'Type names or options and spin the wheel to pick one at random. Fair, secure randomness, remove winners as you go, yes or no wheel. Free, no signup.',
    h1: 'Wheel spinner: spin to pick at random',
    howTo: 'How to spin the wheel',
    intro: 'Pick a name, a winner or a choice at random. Type your entries, one per line, and spin. Every entry has exactly the same chance.',
    steps: ['Type or paste your entries, one per line.', 'Click the wheel or select Spin.', 'See the result, and remove it from the wheel if you are picking more than one.'],
    benefits: [
      'Fair: the browser’s secure random generator picks the winner',
      'Up to 200 entries, with shuffle and sort',
      'Remove each winner automatically for draws and turn-taking',
      'Your entries stay in this browser; nothing is uploaded',
    ],
    faq: [
      { q: 'Is the wheel really random?', a: 'Yes. The winner is chosen with crypto.getRandomValues, the browser’s secure random generator, before the wheel starts turning, and every entry has the same chance. The spin then stops on that entry.' },
      { q: 'Can I pick several winners?', a: 'Yes. Turn on Remove the winner after each spin, then spin again for the next one. Earlier results are listed under the entries.' },
      { q: 'Can I use it as a yes or no wheel?', a: 'Yes. Select Yes or no under Quick wheels. There is also a 1 to 10 number wheel.' },
      { q: 'Are my entries saved?', a: 'They are kept in this browser on this device so they are still there next time. They are never sent to a server.' },
      { q: 'Is it free for classrooms and giveaways?', a: 'Yes. There is no signup and no limit on spins or wheels.' },
      { q: 'How many entries can the wheel hold?', a: 'Up to 200, one per line. Select Shuffle to mix their order on the wheel, or Sort to put them in A to Z order.' },
    ],
    related: ['password-generator', 'countdown-timer', 'qr-code-generator', 'stopwatch'],
  },

  'world-clock': {
    everyday: 'worldclock',
    group: 'everyday',
    name: 'World clock',
    title: 'World Clock — Time in Cities Around the World | editor',
    description:
      'See the current time in cities around the world next to yours, with time differences and daylight saving. Compare times to plan a call. Free.',
    h1: 'World clock',
    howTo: 'How to use the world clock',
    intro: 'Check the time anywhere in the world and how far ahead or behind it is. Move the slider to see what time a meeting would be in every city.',
    steps: ['Type a city or time zone in Add a city and pick it from the list.', 'Read each city’s time, date and difference from yours.', 'Drag Compare at to see the time in every city later or earlier.'],
    benefits: [
      'Every time zone, with daylight saving worked out for you',
      'Shows which cities are in working hours, evening or night',
      'Compare at any time to plan a call across zones',
      'Your list of cities is saved in this browser',
    ],
    faq: [
      { q: 'Does it handle daylight saving time?', a: 'Yes. Times come from your browser’s time zone data, which includes daylight saving rules, so each city shows its real local time and offset on any date.' },
      { q: 'How do I find a good time for a meeting?', a: 'Add the cities, then drag Compare at. The green dots show cities in working hours (9 to 6), amber is early morning or evening, and grey is night.' },
      { q: 'Why does a city show Tomorrow or Yesterday?', a: 'Its calendar date is different from yours at that moment. For example, when it is evening in New York it is already the next morning in Tokyo.' },
      { q: 'Can I use 24-hour time?', a: 'Yes. Switch between 12 hour and 24 hour under the list.' },
      { q: 'Is my list of cities saved?', a: 'Yes, in this browser on this device, so your cities are there the next time you open the page. The list is never sent to a server.' },
      { q: 'Where do the times come from?', a: 'From your device’s clock and your browser’s built-in time zone data, not from a server. If your device’s clock is wrong, every city will be off by the same amount.' },
    ],
    related: ['countdown-timer', 'unit-converter', 'stopwatch', 'pomodoro-timer'],
  },

  'roman-numeral-converter': {
    everyday: 'roman',
    group: 'everyday',
    name: 'Roman numeral converter',
    title: 'Roman Numeral Converter — Numbers to Roman and Back | editor',
    description:
      'Convert numbers to Roman numerals and Roman numerals to numbers, from 1 to 3,999. Shows how each numeral adds up and explains numerals that are written wrong.',
    h1: 'Roman numeral converter',
    howTo: 'How to convert Roman numerals',
    intro: 'Type a number to get its Roman numeral, or type a numeral like MMXXVI to get the number. One box works both ways and shows how the numeral adds up.',
    steps: [
      'Type a number such as 2026, or a Roman numeral such as MMXXVI.',
      'Read the answer below the box, and how each symbol adds up.',
      'Select Copy to use it in a date, a list or a tattoo design.',
    ],
    benefits: [
      'One box for both ways, it knows which you typed',
      'Shows each part of the numeral and its value',
      'Explains a numeral that is not written the standard way, and gives the right one',
      'Small letters work too, so mmxxvi is fine',
    ],
    faq: [
      {
        q: 'What is 2026 in Roman numerals?',
        a: '2026 is MMXXVI: MM is 2,000, XX is 20 and VI is 6.',
      },
      {
        q: 'Why is 4 written IV and not IIII?',
        a: 'A symbol is not repeated more than three times in a row. Instead a smaller symbol goes before a bigger one and is taken away, so 4 is IV (5 − 1) and 9 is IX. Only IV, IX, XL, XC, CD and CM are used this way. Some clock faces show IIII, but IV is the standard form.',
      },
      {
        q: 'What is the biggest Roman numeral it converts?',
        a: '3,999, written MMMCMXCIX. Bigger numbers used a line over a symbol to multiply it by 1,000, which cannot be typed as plain letters, so this converter stops at 3,999.',
      },
      {
        q: 'Is there a Roman numeral for zero?',
        a: 'No. The Romans had no symbol for zero, so the converter starts at 1 and does not take negative numbers or decimals.',
      },
      {
        q: 'It says my numeral is not standard. What is wrong?',
        a: 'It may repeat a symbol four times, repeat V, L or D, or use a subtraction that is not allowed, like IC for 99. The message says which, and gives the standard form when the meaning is clear, so IC is XCIX.',
      },
      { q: 'Is anything I type sent anywhere?', a: 'No. The conversion runs in your browser, and nothing you type is sent or saved. It is free, with no signup.' },
    ],
    related: ['number-base-converter', 'unit-converter', 'date-difference-calculator', 'age-calculator'],
  },

  'screen-recorder': {
    everyday: 'recorder',
    group: 'everyday',
    name: 'Screen recorder',
    title: 'Free Online Screen Recorder — No Download, No Watermark | editor',
    description:
      'Record your screen, a window or a browser tab with sound and your microphone. No install, no watermark, no time limit. Recordings never leave your device.',
    h1: 'Free online screen recorder',
    howTo: 'How to record your screen',
    intro: 'Record your whole screen, one window or a browser tab, with its sound and your voice. It runs in your browser and the video is saved straight to your device.',
    steps: [
      'Choose whether to record sound and your microphone, then select Start recording.',
      'Pick the screen, window or tab to share in your browser’s window.',
      'Select Stop when you are done, watch it back and select Download.',
    ],
    benefits: [
      'No app to install, no signup, no watermark',
      'Records tab or screen sound, your microphone, or both',
      'Pause and resume while you record',
      'The recording never leaves your device',
    ],
    faq: [
      { q: 'Is my recording uploaded?', a: 'No. The browser records the screen on your device and the video stays in this tab until you download it. Nothing is sent to a server.' },
      { q: 'Is there a time limit?', a: 'No. Long recordings use your computer’s memory until you download them, so for very long sessions keep an eye on free memory and download as soon as you stop.' },
      { q: 'Why is there no sound in my recording?', a: 'Sound has to be shared in the browser’s sharing window. In Chrome and Edge, tick Share tab audio (or Share system audio for a whole screen on Windows). Firefox and Safari don’t share screen sound, but your microphone still works.' },
      { q: 'Which format does it save?', a: 'MP4 in recent Chrome, Edge and Safari, which plays almost everywhere. Firefox records WebM, which plays in Chrome, Firefox, Edge and VLC.' },
      { q: 'Does it work on a phone?', a: 'No. Phones and tablets don’t let websites record the screen. Use your phone’s built-in screen recorder instead.' },
      { q: 'What if I close the tab before downloading?', a: 'The recording is lost, because it is only kept in this tab. The page asks you to confirm before you leave while a recording is running or hasn’t been downloaded yet.' },
    ],
    related: ['trim-video', 'video-to-gif', 'compress-video', 'countdown-timer'],
  },
};

export const everydayToolPages: Record<string, ToolPageData> = Object.fromEntries(
  Object.entries(pages).map(([slug, p]) => [slug, { ...p, slug, kind: 'everyday' as const }]),
);
