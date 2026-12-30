// Landing pages for the design and color tools: palettes, color picker, CSS
// gradients, contrast, font pairs, box shadows and border radius. Same rules as pages.ts: titles under ~60
// characters, descriptions under ~155, and answers that match what the tools do.

import type { ToolPageData } from './pages';

export type DesignToolId = 'palette' | 'picker' | 'gradient' | 'contrast' | 'fonts' | 'shadow' | 'radius';

type Page = Omit<ToolPageData, 'slug' | 'kind' | 'group'> & { design: DesignToolId };

const NOTHING_SENT = 'No. Everything is worked out in your browser, and nothing you type or pick is sent or saved.';
const FREE = 'Yes. No signup, no limits and no watermark, and you can use the colors and code in any project, including paid work.';

const pages: Record<string, Page> = {
  'color-palette-generator': {
    design: 'palette',
    name: 'Color palette generator',
    title: 'Color Palette Generator — From Any Color, Free | editor',
    description:
      'Make a five-color palette from any color: analogous, complementary, triadic and more. Lock colors you like and copy as HEX, RGB, HSL, CSS or Tailwind.',
    h1: 'Color palette generator',
    howTo: 'How to make a color palette',
    intro: 'Start from your brand color, or press Random, and get five colors that go together. Lock the ones you like and keep changing the rest.',
    steps: [
      'Type a base color as HEX, RGB, HSL or a name, pick one, or press Random.',
      'Choose a color rule such as Analogous, Complementary or Triadic.',
      'Select the lock on any color you want to keep, then change the rule or press Random again.',
      'Choose HEX, RGB, HSL, CSS variables or Tailwind and select Copy, or copy a link that opens the palette.',
    ],
    benefits: [
      'Six color-wheel rules, from calm analogous to bold tetradic',
      'Lock colors and change the rest',
      'Copy as HEX, RGB, HSL, CSS variables or a Tailwind colors object',
      'Share a link that opens the same palette',
    ],
    faq: [
      {
        q: 'Which color rule should I use?',
        a: 'Analogous (neighbouring hues) feels calm and is the easiest to get right. Complementary gives the most contrast, which suits a call-to-action button. Triadic and tetradic are livelier; let one color lead and use the others in small amounts.',
      },
      {
        q: 'How do I keep a color I like?',
        a: 'Select the lock at the top of that color. Locked colors stay where they are when you change the base color, the rule or press Random.',
      },
      {
        q: 'How do I use the palette in CSS or Tailwind?',
        a: 'Choose CSS variables to get a :root block with --color-1 to --color-5, or Tailwind to get a colors object with keys 100 to 500 that you paste into your Tailwind config.',
      },
      {
        q: 'Can I share a palette?',
        a: 'Yes. Select Copy link. The link holds the five colors, so anyone who opens it sees the same palette.',
      },
      {
        q: 'Will text be readable on these colors?',
        a: 'Not always. Each color shows its code in black or white, whichever reads better, but check real text with the contrast checker before you use a pair for body text.',
      },
      { q: 'Is my palette sent anywhere?', a: NOTHING_SENT },
      { q: 'Is it free for commercial work?', a: FREE },
    ],
    related: ['html-color-picker', 'contrast-checker', 'css-gradient-generator', 'color-converter', 'font-pairing'],
  },

  'html-color-picker': {
    design: 'picker',
    name: 'HTML color picker',
    title: 'HTML Color Picker — HEX, RGB, HSL and OKLCH Codes | editor',
    description:
      'Pick any color and get its HEX, RGB, HSL, OKLCH, HSV and CMYK codes, with tints and shades. Pick from anywhere on your screen in Chrome and Edge. Free.',
    h1: 'HTML color picker',
    howTo: 'How to pick a color',
    intro: 'Drag in the square to choose a color, slide the hue to change it, and copy the code in the format you need, from HEX to OKLCH.',
    steps: [
      'Drag in the square to set how bright and how strong the color is, and use the Hue slider to change it.',
      'Or type a code you already have, or select Pick from screen to take a color from anything on your screen.',
      'Set Opacity if you want a see-through color.',
      'Select Copy next to the format you need, or select a tint or shade to copy it.',
    ],
    benefits: [
      'HEX, RGB, HSL, OKLCH, HSV and CMYK side by side',
      'Nine tints and nine shades of every color',
      'Screen eyedropper in Chrome, Edge and Opera on a computer',
      'Works with the keyboard: arrow keys move the picker',
    ],
    faq: [
      {
        q: 'How do I pick a color from my screen?',
        a: 'Select Pick from screen and click anywhere, even outside the browser. The button shows in Chrome, Edge and Opera on a computer, because other browsers don’t offer an eyedropper to websites yet.',
      },
      {
        q: 'How do I get a color from a photo?',
        a: 'Use the image color picker, which opens a photo and gives you the codes of any point you click, or open the photo next to this page and use Pick from screen.',
      },
      {
        q: 'What is the difference between HEX, RGB and HSL?',
        a: 'They describe the same color in different ways. HEX and RGB give the amount of red, green and blue. HSL gives the hue, saturation and lightness, which is easier to adjust by hand.',
      },
      {
        q: 'What is OKLCH?',
        a: 'A newer CSS color format whose lightness matches how bright colors look to people, so two colors with the same lightness really look equally light. All current browsers support oklch() in CSS.',
      },
      {
        q: 'What are tints and shades?',
        a: 'Tints are the color mixed with white, from 10% to 90%, and shades are the color mixed with black. They are handy for hover states, borders and backgrounds.',
      },
      { q: 'Does it work on a phone?', a: 'Yes. Drag in the square with your finger. Picking from the screen is only available on a computer.' },
      { q: 'Is anything sent or saved?', a: NOTHING_SENT },
    ],
    related: ['color-picker', 'color-converter', 'color-palette-generator', 'contrast-checker'],
  },

  'css-gradient-generator': {
    design: 'gradient',
    name: 'CSS gradient generator',
    title: 'CSS Gradient Generator — Linear, Radial and Conic | editor',
    description:
      'Make linear, radial and conic CSS gradients with draggable color stops and a live preview, then copy the CSS. Presets to start from. Free.',
    h1: 'CSS gradient generator',
    howTo: 'How to make a CSS gradient',
    intro: 'Pick the colors, drag them along the bar, set the angle and copy CSS that works in every current browser.',
    steps: [
      'Choose Linear, Radial or Conic, or start from one of the presets.',
      'Click the color bar to add a stop, drag stops to move them, and select a stop to change its color.',
      'Set the angle, or the shape and centre for radial and conic gradients.',
      'Select Copy CSS and paste the rule into your stylesheet.',
    ],
    benefits: [
      'Linear, radial and conic gradients, plain or repeating',
      'As many color stops as you like, with see-through colors',
      'Live preview and a solid fallback color in the CSS',
      'Move stops with the mouse, a finger or the arrow keys',
    ],
    faq: [
      {
        q: 'How do I add or remove a color?',
        a: 'Click anywhere on the color bar to add a stop there, in the color the gradient already has at that point. Select a stop and choose Remove, or press Delete, to take it out. A gradient keeps at least two stops.',
      },
      {
        q: 'What is the difference between linear, radial and conic?',
        a: 'Linear goes in a straight line at the angle you set. Radial spreads out from a centre point in a circle or ellipse. Conic sweeps around a centre point like a clock hand, which is how pie charts and color wheels are made.',
      },
      {
        q: 'Does the CSS work in all browsers?',
        a: 'Yes. Linear, radial and conic gradients work in every current browser. The rule also starts with a plain background color for very old browsers.',
      },
      {
        q: 'Can I use a gradient on text?',
        a: 'Yes. Use the gradient as the background of the text element, then add background-clip: text and color: transparent in your CSS.',
      },
      {
        q: 'What does Repeating do?',
        a: 'It repeats the stops to fill the space. With stops at 0% and 10%, for example, the pattern repeats ten times, which makes stripes and rings.',
      },
      { q: 'Is it free to use the gradients?', a: FREE },
      { q: 'Does it work on a phone?', a: 'Yes. Drag the stops with your finger. Everything runs in your browser, and nothing is sent or saved.' },
    ],
    related: ['color-palette-generator', 'html-color-picker', 'contrast-checker', 'meta-tag-generator'],
  },

  'contrast-checker': {
    design: 'contrast',
    name: 'Contrast checker',
    title: 'Color Contrast Checker — WCAG AA and AAA | editor',
    description:
      'Check text and background colors against WCAG 2 AA and AAA. See the contrast ratio, a live preview, and the nearest colors that pass. Free.',
    h1: 'Color contrast checker',
    howTo: 'How to check color contrast',
    intro: 'Enter a text color and a background color to see whether people can read them, by the WCAG 2 accessibility rules. If they can’t, you get the closest colors that pass.',
    steps: [
      'Type or pick the text color and the background color.',
      'Read the contrast ratio and the pass or fail for AA, AAA and large text.',
      'If the pair fails, choose Use this text color or Use this background to apply the nearest color that passes.',
    ],
    benefits: [
      'AA and AAA results for normal text, large text and icons',
      'Live preview with a heading, body text and small print',
      'Suggests the nearest passing color, keeping the same hue',
      'Handles see-through text colors',
    ],
    faq: [
      {
        q: 'What contrast ratio do I need?',
        a: 'WCAG 2 level AA asks for at least 4.5:1 for normal text and 3:1 for large text and for icons, borders and buttons. Level AAA asks for 7:1 for normal text and 4.5:1 for large text.',
      },
      {
        q: 'What counts as large text?',
        a: 'Text at least 24 pixels (18 points) tall, or bold text at least about 18.5 pixels (14 points) tall.',
      },
      {
        q: 'How is the ratio worked out?',
        a: 'From the relative luminance of each color: (lighter + 0.05) ÷ (darker + 0.05). It runs from 1:1 for the same color to 21:1 for black on white. The ratio is rounded down, so a pair just under 4.5 never shows as passing.',
      },
      {
        q: 'How does the suggested fix work?',
        a: 'It keeps the hue and saturation of your color and makes it only as much lighter or darker as it needs to reach the next level, so the color still feels like yours.',
      },
      {
        q: 'Does it work with see-through colors?',
        a: 'Yes. A text color with opacity is mixed with the background first, the way the browser shows it, and the ratio is measured on the result.',
      },
      { q: 'Are my colors sent anywhere?', a: NOTHING_SENT },
      { q: 'Is it free?', a: 'Yes. No signup and no limits.' },
    ],
    related: ['color-palette-generator', 'html-color-picker', 'color-converter', 'font-pairing'],
  },

  'font-pairing': {
    design: 'fonts',
    name: 'Font pair finder',
    title: 'Font Pairing Tool — Free Google Font Combinations | editor',
    description:
      'Find heading and body font pairs that work together, all free under the Open Font License. Preview them with your own words and copy the HTML and CSS.',
    h1: 'Font pair finder',
    howTo: 'How to find a font pair',
    intro: 'Browse heading and body font pairs that work well together, see them with your own words, and copy the code to use them on your site.',
    steps: [
      'Type your own heading and body text to preview.',
      'Choose a style such as Modern, Classic or Editorial to narrow the list.',
      'Select a pair you like.',
      'Select Copy code and paste the link and CSS into your page.',
    ],
    benefits: [
      '24 tried and tested pairs in six styles',
      'Every font is free under the SIL Open Font License',
      'Preview with your own heading and text',
      'Ready-made <link> tags and CSS to paste',
    ],
    faq: [
      {
        q: 'Are these fonts free for commercial use?',
        a: 'Yes. Every font here is published under the SIL Open Font License, which lets you use it on websites, in apps, in print and in logos, for free and for paid work. You can’t sell the font files on their own.',
      },
      {
        q: 'Where do the fonts come from?',
        a: 'From Google Fonts. The preview loads them from Google’s font servers, and the code you copy does the same on your site. You can also download them from Google Fonts and host them yourself.',
      },
      {
        q: 'What makes a good font pair?',
        a: 'Contrast with something in common. Often that is a serif for headings and a sans-serif for text, or two faces with similar shapes in different weights. Two fonts that are almost alike tend to look like a mistake.',
      },
      {
        q: 'Can I use one font for everything?',
        a: 'Yes. A single family in two weights, such as Inter or Nunito, is the safest choice. Those pairs are in the list too.',
      },
      {
        q: 'How do I use the pair in my site?',
        a: 'Select Copy code. Paste the <link> tags into the <head> of your page and the CSS into your stylesheet. The CSS sets the body font and the font for h1, h2 and h3.',
      },
      {
        q: 'Is my text sent anywhere?',
        a: 'No. Your preview text stays in your browser. Only the font files are downloaded from Google Fonts so the preview can show them.',
      },
    ],
    related: ['color-palette-generator', 'contrast-checker', 'meta-tag-generator', 'text-to-favicon'],
  },
  'box-shadow-generator': {
    design: 'shadow',
    name: 'Box shadow generator',
    title: 'CSS Box Shadow Generator — Layers and Inset | editor',
    description:
      'Make CSS box shadows with a live preview: offsets, blur, spread, color and inset, in as many layers as you need. Paste a shadow to edit it, then copy the CSS.',
    h1: 'CSS box shadow generator',
    howTo: 'How to make a CSS box shadow',
    intro: 'Slide the offsets, blur and spread, pick a color and see the shadow on a real box. Stack layers for soft, natural depth and copy the CSS.',
    steps: [
      'Start from a preset such as Soft, Card or Floating, or tune the layer that is there.',
      'Move the Across, Down, Blur and Spread sliders, and set the shadow color and opacity.',
      'Select Add layer to stack another shadow, or tick Inset to put one inside the box.',
      'Select Copy CSS and paste the rule into your stylesheet.',
    ],
    benefits: [
      'Up to eight layers, each with its own color',
      'Inset shadows for pressed buttons and inner glows',
      'Preview on your own box color, background and corner radius',
      'Paste an existing box-shadow to edit it',
    ],
    faq: [
      {
        q: 'What do the four numbers in box-shadow mean?',
        a: 'In order: how far the shadow moves across (negative goes left), how far it moves down (negative goes up), the blur, and the spread. Spread grows the shadow before blurring it, and a negative spread shrinks it, which keeps a big blur from showing on the sides.',
      },
      {
        q: 'Why use more than one layer?',
        a: 'Real shadows are sharp close to an object and soft further away. A small, tight layer under a large, faint one looks more natural than one big shadow. The Card preset uses three layers this way.',
      },
      {
        q: 'What does Inset do?',
        a: 'It draws the shadow inside the box instead of outside, as if the box were pressed in. It suits input fields, pressed buttons and inner glows.',
      },
      {
        q: 'Can I edit a shadow I already have?',
        a: 'Yes. Paste it in the box under the controls, with or without box-shadow: in front, and select Load. Lengths can be in px, rem or em; rem and em count as 16px each.',
      },
      {
        q: 'Does the shadow follow rounded corners?',
        a: 'Yes. A box shadow takes the shape of the element’s border-radius. Use the Box corners slider to see how it looks on your corners.',
      },
      { q: 'Is it free to use the shadows?', a: FREE },
      { q: 'Is anything sent or saved?', a: NOTHING_SENT },
    ],
    related: ['border-radius-generator', 'css-gradient-generator', 'css-minifier', 'html-color-picker'],
  },

  'border-radius-generator': {
    design: 'radius',
    name: 'Border radius generator',
    title: 'CSS Border Radius Generator — Corners and Shapes | editor',
    description:
      'Round the corners of any box with CSS border-radius: all at once, one by one, or with separate widths and heights for egg and blob shapes. In px or %. Free.',
    h1: 'CSS border radius generator',
    howTo: 'How to round corners with CSS',
    intro: 'Drag the sliders and watch the corners change on the preview. You get the shortest border-radius that does the job, ready to copy.',
    steps: [
      'Pick px or %, or start from a preset such as Pill, Circle or Blob.',
      'Drag the All corners slider, or untick Same for all corners to set each corner on its own.',
      'Tick Different width and height to stretch corners into egg and blob shapes.',
      'Select Copy CSS and paste the rule into your stylesheet.',
    ],
    benefits: [
      'One value, four corners, or eight values for elliptical corners',
      'Writes the shortest correct shorthand',
      'Pixels or percent, converted for you when you switch',
      'Type exact numbers or drag the sliders',
    ],
    faq: [
      {
        q: 'What order are the four values in?',
        a: 'Top left, top right, bottom right, bottom left: clockwise from the top left. With two values the first is for top left and bottom right, the second for the other two. With three, the middle value is for top right and bottom left.',
      },
      {
        q: 'What does the slash mean in border-radius?',
        a: 'Values before the slash are how far each corner curve runs across, and values after it are how far it runs down. Different numbers give oval corners, which is how egg and blob shapes are made.',
      },
      {
        q: 'Should I use px or %?',
        a: 'Use px for a fixed curve, like 8px on every button. Use % when the curve should grow with the box: 50% turns a square into a circle and any other box into an oval. Percent is worked out from the box’s width across and its height down, so the preview uses a 320 by 200 pixel box.',
      },
      {
        q: 'How do I make a pill-shaped button?',
        a: 'Use a very large pixel value, such as the 9999px in the Pill preset. Browsers shrink it to fit, so the ends are always fully round whatever the button’s size.',
      },
      {
        q: 'Do the corners clip images and backgrounds?',
        a: 'Backgrounds and borders follow the corners. Images or other content inside can still poke out; add overflow: hidden to the same element to clip them.',
      },
      { q: 'Is it free to use?', a: FREE },
      { q: 'Is anything sent or saved?', a: NOTHING_SENT },
    ],
    related: ['box-shadow-generator', 'css-gradient-generator', 'round-corners', 'css-minifier'],
  },
};

export const designToolPages: Record<string, ToolPageData> = Object.fromEntries(
  Object.entries(pages).map(([slug, p]) => [slug, { ...p, slug, kind: 'design' as const, group: 'design' as const }]),
);
