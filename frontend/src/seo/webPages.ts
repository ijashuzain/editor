// Landing pages for the web and SEO tools: meta tags, text favicon, slugs and
// post length. Same rules as pages.ts: titles under ~60 characters, descriptions
// under ~155, and answers that match what the tools do. Everything runs in the browser.

import type { ToolPageData } from './pages';

export type WebToolId = 'meta' | 'favicon' | 'slug' | 'social';

type Page = Omit<ToolPageData, 'slug' | 'kind' | 'group'> & { web: WebToolId };

const pages: Record<string, Page> = {
  'meta-tag-generator': {
    web: 'meta',
    name: 'Meta tag generator',
    title: 'Meta Tag Generator with Google and Social Preview | editor',
    description:
      'Make title, description, Open Graph and X card tags for any page, and see how it looks in Google and on social media before you publish. Free.',
    h1: 'Meta tag generator',
    howTo: 'How to make meta tags',
    intro: 'Write your page’s title and description, add a share picture, and copy the tags into your page. Previews show how it will look in Google, on Facebook and LinkedIn, and on X.',
    steps: [
      'Type the page title, a description and the page’s address.',
      'Add the address of a share picture, ideally 1200 × 630 pixels.',
      'Check the previews, then select Copy and paste the tags into your page’s <head>.',
    ],
    benefits: [
      'Title, description, canonical, Open Graph and X card tags in one go',
      'Live previews for Google, Facebook, LinkedIn, WhatsApp and X',
      'Length checks so titles and descriptions aren’t cut off',
      'Paste an existing page’s HTML to check and fix its tags',
    ],
    faq: [
      {
        q: 'How long should a title and description be?',
        a: 'Google shows about 50 to 60 characters of a title and about 120 to 160 of a description, depending on the width of the letters. The counters turn orange when yours may be cut off.',
      },
      {
        q: 'What are Open Graph tags?',
        a: 'Tags such as og:title and og:image that Facebook, LinkedIn, WhatsApp, Slack and most other apps read to build the preview card when someone shares your link.',
      },
      {
        q: 'Do I need separate Twitter tags?',
        a: 'Mostly not. X reads the Open Graph title, description and picture when its own tags are missing, so the tool adds only twitter:card, your account and the picture’s description.',
      },
      {
        q: 'What size should the share picture be?',
        a: '1200 × 630 pixels works on every network. Keep important text away from the edges, because some apps crop the picture to a square.',
      },
      {
        q: 'Why doesn’t my link show the new picture?',
        a: 'Networks keep a copy of each link’s preview. After you change the tags, use the network’s own link checker, such as Facebook’s Sharing Debugger or LinkedIn’s Post Inspector, to have it read the page again.',
      },
      { q: 'Is anything sent to a server?', a: 'No. The tags are made in your browser. Only the preview picture is loaded, straight from the address you type.' },
    ],
    related: ['text-to-favicon', 'slug-generator', 'social-media-character-counter', 'favicon-generator'],
  },

  'text-to-favicon': {
    web: 'favicon',
    name: 'Text to favicon',
    title: 'Text to Favicon — Make a Favicon from Letters or Emoji | editor',
    description:
      'Make a favicon from a letter, initials or an emoji. Pick colors, shape and font, then download favicon.ico, PNG icons, Apple and Android icons. Free.',
    h1: 'Make a favicon from text or emoji',
    howTo: 'How to make a text favicon',
    intro: 'No logo yet? Make a clean favicon from your initials or an emoji in a few seconds, with every size browsers and phones need and the HTML to add it.',
    steps: [
      'Type up to three letters, or an emoji.',
      'Choose the shape, font and colors, and check how it looks at 16 pixels in a browser tab.',
      'Select Download favicon package, put the files on your site and paste the HTML into your pages.',
    ],
    benefits: [
      'favicon.ico with 16, 32 and 48 pixel sizes, plus PNGs up to 512',
      'Apple touch icon, Android icons and site.webmanifest included',
      'See the icon at real size in a browser tab before you download',
      'Made in your browser; nothing is uploaded',
    ],
    faq: [
      {
        q: 'Which files do I get?',
        a: 'favicon.ico, PNG icons at 16, 32, 48, 180, 192 and 512 pixels, site.webmanifest and a short file with the HTML to paste. The 180 pixel Apple touch icon always gets a solid background, because iPhones don’t allow see-through icons.',
      },
      {
        q: 'Where do the files go?',
        a: 'In the top folder of your website, next to your home page. Then paste the HTML lines into the <head> of every page.',
      },
      {
        q: 'Why does my emoji look different on another computer?',
        a: 'Each system draws emoji in its own style. The downloaded icons are pictures, so they look the same everywhere, in the style of the device you made them on.',
      },
      { q: 'I have a logo. Can I use that?', a: 'Yes. Use the favicon generator, which makes the same set of icons from a logo or picture.' },
      { q: 'Is it free?', a: 'Yes. No signup and no watermark.' },
    ],
    related: ['favicon-generator', 'meta-tag-generator', 'round-corners', 'color-converter'],
  },

  'slug-generator': {
    web: 'slug',
    name: 'Slug generator',
    title: 'Slug Generator — Turn Titles into Clean URLs | editor',
    description:
      'Turn a title into a clean URL slug: lowercase, hyphens, no accents or symbols. Do one or a whole list at once, with an optional length limit. Free.',
    h1: 'URL slug generator',
    howTo: 'How to make a URL slug',
    intro: 'Turn titles into short, readable web addresses. Accents become plain letters, symbols are removed and words are joined with hyphens.',
    steps: ['Type or paste a title, or a list of titles, one per line.', 'Choose the separator and any options, such as a length limit.', 'Select Copy to copy the slug, or Copy all for a list.'],
    benefits: [
      'Turns “Café & Crème” into cafe-and-creme',
      'Makes slugs for a whole list at once',
      'Cuts long slugs at a whole word',
      'Can keep letters from other scripts, such as Malayalam or Hindi',
    ],
    faq: [
      {
        q: 'What is a URL slug?',
        a: 'The readable end of a web address that names the page, like “best-coffee-in-kochi” in example.com/blog/best-coffee-in-kochi.',
      },
      {
        q: 'Should I use hyphens or underscores?',
        a: 'Hyphens. Google treats a hyphen as a space between words, but an underscore joins the words together.',
      },
      {
        q: 'Should I remove words like “the” and “of”?',
        a: 'It can make slugs shorter, but it isn’t needed. Keep them when the slug reads badly without them.',
      },
      {
        q: 'What happens to letters from other scripts?',
        a: 'By default they are left out, so the slug uses only a to z and 0 to 9. Turn on Keep other scripts to keep them. Browsers show them as written, but some apps turn them into %-codes when the link is copied.',
      },
    ],
    related: ['case-converter', 'url-encode', 'meta-tag-generator', 'find-and-replace'],
  },

  'social-media-character-counter': {
    web: 'social',
    name: 'Social media character counter',
    title: 'Social Media Character Counter — X, Threads, LinkedIn | editor',
    description:
      'Check a post’s length for X, Threads, Bluesky, Mastodon, LinkedIn, Instagram, Facebook, TikTok, YouTube and Pinterest, counted the way each one counts.',
    h1: 'Social media character counter',
    howTo: 'How to check your post’s length',
    intro: 'Paste a post and see at once whether it fits on each network, counted the way that network counts. Pick a network to see which part runs over.',
    steps: ['Type or paste your post.', 'Read how many characters are left on each network.', 'Select a network to see the part past its limit, and copy the part that fits.'],
    benefits: [
      'Counts like each network: links as 23 on X and Mastodon, emoji as 2 on X',
      'Limits for 12 places, from X and Threads to YouTube titles',
      'Shows the exact part that won’t fit',
      'Counts hashtags, mentions, links and emoji too',
    ],
    faq: [
      {
        q: 'What are the limits?',
        a: 'X 280 (25,000 with Premium), Threads 500, Bluesky 300, Mastodon 500 on most servers, LinkedIn 3,000, Instagram captions 2,200, Facebook 63,206, TikTok 4,000, YouTube titles 100 and descriptions 5,000, and Pinterest titles 100 and descriptions 800.',
      },
      {
        q: 'Why is my count on X higher than the number of letters?',
        a: 'X counts every link as 23 characters whatever its length, and counts each emoji and each Chinese, Japanese or Korean character as 2.',
      },
      {
        q: 'Why do emoji use up so much space on Threads?',
        a: 'Threads counts an emoji by its size in bytes, which is usually 4 and can be more for emoji with skin tones.',
      },
      { q: 'Is my post sent anywhere?', a: 'No. Everything is counted in your browser.' },
    ],
    related: ['word-counter', 'case-converter', 'slug-generator', 'meta-tag-generator'],
  },
};

export const webToolPages: Record<string, ToolPageData> = Object.fromEntries(
  Object.entries(pages).map(([slug, p]) => [slug, { ...p, slug, kind: 'web' as const, group: 'web' as const }]),
);
