// The tools listed on the platform home page (/). Adding a tool is one entry here:
// give it a category, a name, a one-line description and an icon, then either an
// `href` (live) or `status: 'soon'` (shown greyed out, not a link). Live tools are
// shown in the order they appear, grouped by category, each as a square tile with
// its icon and name. The description is the tile's hover text and is used on the
// tool's own page.

import type { LucideIcon } from 'lucide-react';
import {
  AppWindow,
  FileCode2,
  TypeOutline,
  ArrowDownUp,
  AudioLines,
  Binary,
  Braces,
  Fingerprint,
  Link,
  Palette,
  Regex,
  KeySquare,
  Hash,
  Clock,
  CalendarClock,
  Sheet,
  Database,
  ArrowLeftRight,
  Crop,
  Droplets,
  EyeOff,
  FileImage,
  FilePen,
  FileVideoCamera,
  Files,
  Grid3x3,
  ImageDown,
  ImageMinus,
  ImagePlay,
  KeyRound,
  Laugh,
  LayoutGrid,
  ListOrdered,
  MapPinOff,
  Network,
  Minimize2,
  Pipette,
  QrCode,
  RefreshCw,
  RotateCw,
  RotateCwSquare,
  Scaling,
  Scissors,
  Shrink,
  Signature,
  SlidersHorizontal,
  SquareRoundCorner,
  Stamp,
  Timer,
  Workflow,
  FileSpreadsheet,
  FileUser,
  NotebookPen,
  ReceiptText,
} from 'lucide-react';
import { ALargeSmall, Diff, Pilcrow, Replace, TextCursorInput } from 'lucide-react';
import { ArrowDownAZ, FileType, ListX, TextWrap, Type } from 'lucide-react';
import { CalendarRange, Cake, Calculator, Landmark, Percent, Tag } from 'lucide-react';
import { ChartLine, Layers, PiggyBank, Repeat, Vault } from 'lucide-react';
import { Code, LetterText, MessageSquareText } from 'lucide-react';
import { Earth, Hourglass, LoaderPinwheel, ScreenShare, Watch } from 'lucide-react';
import { Blend, CaseSensitive, Contrast, Paintbrush, SwatchBook } from 'lucide-react';
import { FileCode, FileDigit, ScrollText, Sigma } from 'lucide-react';
import { Barcode, Keyboard, PenLine, ScanQrCode, Speech } from 'lucide-react';
import { FileMinus, FoldVertical, PanelTop, SquareDashed } from 'lucide-react';

export interface Category {
  id: string;
  name: string;
}

export interface PlatformTool {
  id: string;
  category: string;
  name: string;
  description: string;
  icon: LucideIcon;
  /** Where the tool lives. Leave out for a tool that is not ready yet. */
  href?: string;
  status?: 'live' | 'soon';
}

export const CATEGORIES: Category[] = [
  { id: 'pdf', name: 'PDF' },
  { id: 'image', name: 'Images' },
  { id: 'media', name: 'Video and audio' },
  { id: 'draw', name: 'Draw and plan' },
  { id: 'text', name: 'Text' },
  { id: 'office', name: 'Office' },
  { id: 'dev', name: 'Developer' },
  { id: 'web', name: 'Web and SEO' },
  { id: 'design', name: 'Design and color' },
  { id: 'everyday', name: 'Everyday' },
  { id: 'calc', name: 'Calculators' },
];

export const TOOLS: PlatformTool[] = [
  {
    id: 'pdf-editor',
    category: 'pdf',
    name: 'PDF editor',
    description: 'Change text, sign, highlight, add images and rearrange pages. Works on phone and desktop.',
    icon: FilePen,
    href: '/pdf',
  },
  { id: 'sign-pdf', category: 'pdf', name: 'Sign PDF', description: 'Draw, type or upload your signature.', icon: Signature, href: '/sign-pdf' },
  { id: 'merge-pdf', category: 'pdf', name: 'Merge PDF', description: 'Combine several PDFs into one, in any order.', icon: Files, href: '/merge-pdf' },
  { id: 'compress-pdf', category: 'pdf', name: 'Compress PDF', description: 'Shrink a PDF for email and upload limits.', icon: Minimize2, href: '/compress-pdf' },
  { id: 'split-pdf', category: 'pdf', name: 'Split PDF', description: 'Cut a PDF into files or pull out the pages you need.', icon: Scissors, href: '/split-pdf' },
  { id: 'rotate-pdf', category: 'pdf', name: 'Rotate PDF', description: 'Turn pages that open sideways or upside down.', icon: RotateCwSquare, href: '/rotate-pdf' },
  { id: 'reorder-pdf', category: 'pdf', name: 'Reorder pages', description: 'Drag pages into order or remove the ones you don’t need.', icon: ArrowDownUp, href: '/reorder-pdf' },
  { id: 'pdf-to-image', category: 'pdf', name: 'PDF to image', description: 'Save pages as JPG or PNG pictures.', icon: ImageDown, href: '/pdf-to-image' },
  { id: 'image-to-pdf', category: 'pdf', name: 'Image to PDF', description: 'Turn photos and scans into one PDF.', icon: FileImage, href: '/image-to-pdf' },
  { id: 'add-page-numbers', category: 'pdf', name: 'Page numbers', description: 'Number the pages of a PDF, top or bottom.', icon: ListOrdered, href: '/add-page-numbers' },
  { id: 'watermark-pdf', category: 'pdf', name: 'Watermark PDF', description: 'Stamp text or a logo on every page.', icon: Droplets, href: '/watermark-pdf' },
  { id: 'resize-image', category: 'image', name: 'Resize image', description: 'Set a new size in pixels or percent, for one image or many.', icon: Scaling, href: '/resize-image' },
  { id: 'compress-image', category: 'image', name: 'Compress image', description: 'Make JPG, PNG and WebP files much smaller.', icon: Shrink, href: '/compress-image' },
  { id: 'convert-image', category: 'image', name: 'Convert image', description: 'JPG, PNG, WebP, AVIF and ICO. Opens HEIC and SVG.', icon: RefreshCw, href: '/convert-image' },
  { id: 'crop-image', category: 'image', name: 'Crop image', description: 'Cut to a square, 16:9 or any shape.', icon: Crop, href: '/crop-image' },
  { id: 'remove-background', category: 'image', name: 'Remove background', description: 'Cut out the subject automatically.', icon: ImageMinus, href: '/remove-background' },
  { id: 'rotate-image', category: 'image', name: 'Rotate image', description: 'Turn, flip or straighten photos.', icon: RotateCw, href: '/rotate-image' },
  { id: 'watermark-image', category: 'image', name: 'Add watermark', description: 'Put your name or logo on many photos.', icon: Stamp, href: '/watermark-image' },
  { id: 'blur-image', category: 'image', name: 'Blur image', description: 'Hide faces and private details.', icon: EyeOff, href: '/blur-image' },
  { id: 'photo-filters', category: 'image', name: 'Photo filters', description: 'Brightness, contrast, colors and looks.', icon: SlidersHorizontal, href: '/photo-filters' },
  { id: 'remove-exif', category: 'image', name: 'Remove metadata', description: 'Strip GPS location and camera data.', icon: MapPinOff, href: '/remove-exif' },
  { id: 'round-corners', category: 'image', name: 'Round corners', description: 'Rounded corners, circles and borders.', icon: SquareRoundCorner, href: '/round-corners' },
  { id: 'color-picker', category: 'image', name: 'Color picker', description: 'Get HEX and RGB codes from any image.', icon: Pipette, href: '/color-picker' },
  { id: 'favicon-generator', category: 'image', name: 'Favicon generator', description: 'Every website icon from one logo.', icon: AppWindow, href: '/favicon-generator' },
  { id: 'meme-generator', category: 'image', name: 'Meme generator', description: 'Classic top and bottom text.', icon: Laugh, href: '/meme-generator' },
  { id: 'collage-maker', category: 'image', name: 'Collage maker', description: 'Put photos together in a grid.', icon: LayoutGrid, href: '/collage-maker' },
  { id: 'split-image', category: 'image', name: 'Split image', description: 'Cut into a grid or carousel slides.', icon: Grid3x3, href: '/split-image' },
  { id: 'svg-optimizer', category: 'image', name: 'SVG optimizer', description: 'Make SVG files smaller, with before and after.', icon: FileCode2, href: '/svg-optimizer' },
  { id: 'image-to-ascii', category: 'image', name: 'Image to ASCII', description: 'Turn a picture into ASCII art, as text, PNG or HTML.', icon: TypeOutline, href: '/image-to-ascii' },
  { id: 'trim-video', category: 'media', name: 'Trim video', description: 'Cut the start and end off a video.', icon: Scissors, href: '/trim-video' },
  { id: 'compress-video', category: 'media', name: 'Compress video', description: 'Make videos smaller for email and chat.', icon: FileVideoCamera, href: '/compress-video' },
  { id: 'video-to-gif', category: 'media', name: 'Video to GIF', description: 'Turn a clip into an animated GIF.', icon: ImagePlay, href: '/video-to-gif' },
  { id: 'cut-audio', category: 'media', name: 'Audio cutter', description: 'Cut MP3, WAV and M4A, with fades.', icon: AudioLines, href: '/cut-audio' },
  { id: 'whiteboard', category: 'draw', name: 'Whiteboard', description: 'Sketch ideas and mind maps on an open canvas.', icon: Workflow, href: '/whiteboard' },
  { id: 'word-counter', category: 'text', name: 'Word counter', description: 'Count words, characters and reading time.', icon: TextCursorInput, href: '/word-counter' },
  { id: 'case-converter', category: 'text', name: 'Case converter', description: 'UPPER, lower, Title, Sentence case and more.', icon: ALargeSmall, href: '/case-converter' },
  { id: 'text-compare', category: 'text', name: 'Compare text', description: 'See what changed between two versions.', icon: Diff, href: '/text-compare' },
  { id: 'lorem-ipsum-generator', category: 'text', name: 'Lorem ipsum', description: 'Placeholder text as plain text or HTML.', icon: Pilcrow, href: '/lorem-ipsum-generator' },
  { id: 'find-and-replace', category: 'text', name: 'Find and replace', description: 'Change words everywhere at once, with regex.', icon: Replace, href: '/find-and-replace' },
  { id: 'remove-duplicate-lines', category: 'text', name: 'Remove duplicates', description: 'Delete repeated lines and keep the first of each.', icon: ListX, href: '/remove-duplicate-lines' },
  { id: 'sort-lines', category: 'text', name: 'Sort lines', description: 'A to Z, by number or length, reversed or shuffled.', icon: ArrowDownAZ, href: '/sort-lines' },
  { id: 'remove-line-breaks', category: 'text', name: 'Remove line breaks', description: 'Join broken lines and remove extra spaces.', icon: TextWrap, href: '/remove-line-breaks' },
  { id: 'markdown-to-html', category: 'text', name: 'Markdown to HTML', description: 'Convert Markdown to clean HTML, with a preview.', icon: FileType, href: '/markdown-to-html' },
  { id: 'html-to-markdown', category: 'text', name: 'HTML to Markdown', description: 'Turn HTML or a web page into Markdown.', icon: Type, href: '/html-to-markdown' },
  { id: 'invoice-generator', category: 'office', name: 'Invoice maker', description: 'Invoices with tax and your logo, as a PDF.', icon: ReceiptText, href: '/invoice-generator' },
  { id: 'resume-builder', category: 'office', name: 'Resume builder', description: 'A clean one-column resume, as a PDF.', icon: FileUser, href: '/resume-builder' },
  { id: 'csv-viewer', category: 'office', name: 'CSV viewer', description: 'Open, search and sort CSV files.', icon: Sheet, href: '/csv-viewer' },
  { id: 'excel-to-csv', category: 'office', name: 'Excel to CSV', description: 'Every sheet of a workbook as CSV.', icon: FileSpreadsheet, href: '/excel-to-csv' },
  { id: 'markdown-editor', category: 'office', name: 'Markdown editor', description: 'Write Markdown with a live preview.', icon: NotebookPen, href: '/markdown-editor' },
  { id: 'json-formatter', category: 'dev', name: 'JSON formatter', description: 'Format, validate and minify JSON.', icon: Braces, href: '/json-formatter' },
  { id: 'base64', category: 'dev', name: 'Base64', description: 'Encode and decode text and files.', icon: Binary, href: '/base64' },
  { id: 'url-encode', category: 'dev', name: 'URL encode', description: 'Percent-encode and decode URLs.', icon: Link, href: '/url-encode' },
  { id: 'uuid-generator', category: 'dev', name: 'UUID generator', description: 'Random v4 and sortable v7 ids.', icon: Fingerprint, href: '/uuid-generator' },
  { id: 'regex-tester', category: 'dev', name: 'Regex tester', description: 'Test patterns with live matches.', icon: Regex, href: '/regex-tester' },
  { id: 'color-converter', category: 'dev', name: 'Color converter', description: 'HEX, RGB, HSL, OKLCH and contrast.', icon: Palette, href: '/color-converter' },
  { id: 'jwt-decoder', category: 'dev', name: 'JWT decoder', description: 'Read a token’s header, claims and expiry.', icon: KeySquare, href: '/jwt-decoder' },
  { id: 'hash-generator', category: 'dev', name: 'Hash generator', description: 'MD5, SHA-256 and more, for text and files.', icon: Hash, href: '/hash-generator' },
  { id: 'timestamp-converter', category: 'dev', name: 'Timestamp converter', description: 'Unix time to dates and back.', icon: Clock, href: '/timestamp-converter' },
  { id: 'cron-expression-builder', category: 'dev', name: 'Cron builder', description: 'Explain cron schedules and see next runs.', icon: CalendarClock, href: '/cron-expression-builder' },
  { id: 'csv-to-json', category: 'dev', name: 'CSV to JSON', description: 'Convert CSV to JSON and back.', icon: Sheet, href: '/csv-to-json' },
  { id: 'sql-formatter', category: 'dev', name: 'SQL formatter', description: 'Format or minify SQL for any database.', icon: Database, href: '/sql-formatter' },
  { id: 'yaml-to-json', category: 'dev', name: 'YAML to JSON', description: 'Convert YAML to JSON and back, with error lines.', icon: FileCode, href: '/yaml-to-json' },
  { id: 'number-base-converter', category: 'dev', name: 'Number base', description: 'Binary, octal, decimal, hex and any base to 36.', icon: Sigma, href: '/number-base-converter' },
  { id: 'text-to-binary', category: 'dev', name: 'Text to binary', description: 'Text to binary, hex or octal bytes and back.', icon: FileDigit, href: '/text-to-binary' },
  { id: 'code-beautifier', category: 'dev', name: 'Code beautifier', description: 'Format messy or minified HTML, CSS and JavaScript.', icon: FileCode2, href: '/code-beautifier' },
  { id: 'css-minifier', category: 'dev', name: 'CSS minifier', description: 'Make CSS smaller, with the size saved.', icon: FileMinus, href: '/css-minifier' },
  { id: 'javascript-minifier', category: 'dev', name: 'JS minifier', description: 'Minify JavaScript with Terser.', icon: FoldVertical, href: '/javascript-minifier' },
  { id: 'mind-map', category: 'draw', name: 'Mind map', description: 'Map out ideas from one central topic, with the keyboard.', icon: Network, href: '/mind-map' },
  { id: 'qr-code-generator', category: 'everyday', name: 'QR code', description: 'QR codes for links, Wi-Fi and contacts, with your logo.', icon: QrCode, href: '/qr-code-generator' },
  { id: 'unit-converter', category: 'everyday', name: 'Unit converter', description: 'Length, weight, temperature, data and more.', icon: ArrowLeftRight, href: '/unit-converter' },
  { id: 'pomodoro-timer', category: 'everyday', name: 'Pomodoro timer', description: 'Focus in 25 minute blocks with breaks between.', icon: Timer, href: '/pomodoro-timer' },
  { id: 'password-generator', category: 'everyday', name: 'Password generator', description: 'Strong random passwords, made on your device.', icon: KeyRound, href: '/password-generator' },
  { id: 'gst-calculator', category: 'calc', name: 'GST calculator', description: 'Add or remove GST, with the CGST and SGST split.', icon: Calculator, href: '/gst-calculator' },
  { id: 'emi-calculator', category: 'calc', name: 'EMI calculator', description: 'Monthly EMI, total interest and repayment schedule.', icon: Landmark, href: '/emi-calculator' },
  { id: 'percentage-calculator', category: 'calc', name: 'Percentage', description: 'Percent of a number, percent change and more.', icon: Percent, href: '/percentage-calculator' },
  { id: 'age-calculator', category: 'calc', name: 'Age calculator', description: 'Exact age in years, months and days.', icon: Cake, href: '/age-calculator' },
  { id: 'date-difference-calculator', category: 'calc', name: 'Date difference', description: 'Days between dates, or add days to a date.', icon: CalendarRange, href: '/date-difference-calculator' },
  { id: 'discount-calculator', category: 'calc', name: 'Discount', description: 'Sale price and how much you save.', icon: Tag, href: '/discount-calculator' },
  { id: 'sip-calculator', category: 'calc', name: 'SIP calculator', description: 'What a monthly SIP or lump sum may grow to.', icon: ChartLine, href: '/sip-calculator' },
  { id: 'fd-calculator', category: 'calc', name: 'FD calculator', description: 'Fixed deposit maturity and interest.', icon: Vault, href: '/fd-calculator' },
  { id: 'rd-calculator', category: 'calc', name: 'RD calculator', description: 'Recurring deposit maturity from a monthly amount.', icon: Repeat, href: '/rd-calculator' },
  { id: 'ppf-calculator', category: 'calc', name: 'PPF calculator', description: 'PPF maturity over 15 years or more.', icon: PiggyBank, href: '/ppf-calculator' },
  { id: 'compound-interest-calculator', category: 'calc', name: 'Compound interest', description: 'Growth with interest on interest, yearly or monthly.', icon: Layers, href: '/compound-interest-calculator' },
  { id: 'meta-tag-generator', category: 'web', name: 'Meta tags', description: 'Title, description and share tags, with Google and social previews.', icon: Code, href: '/meta-tag-generator' },
  { id: 'text-to-favicon', category: 'web', name: 'Text favicon', description: 'A favicon from letters or an emoji, in every size.', icon: LetterText, href: '/text-to-favicon' },
  { id: 'slug-generator', category: 'web', name: 'Slug generator', description: 'Turn titles into clean URL slugs.', icon: Hash, href: '/slug-generator' },
  { id: 'social-media-character-counter', category: 'web', name: 'Post length', description: 'Check a post fits X, Threads, LinkedIn, Instagram and more.', icon: MessageSquareText, href: '/social-media-character-counter' },
  { id: 'color-palette-generator', category: 'design', name: 'Color palettes', description: 'Five colors that go together, from any color.', icon: SwatchBook, href: '/color-palette-generator' },
  { id: 'html-color-picker', category: 'design', name: 'HTML color picker', description: 'Pick a color and copy HEX, RGB, HSL or OKLCH.', icon: Paintbrush, href: '/html-color-picker' },
  { id: 'css-gradient-generator', category: 'design', name: 'CSS gradient', description: 'Linear, radial and conic gradients, with the CSS.', icon: Blend, href: '/css-gradient-generator' },
  { id: 'contrast-checker', category: 'design', name: 'Contrast checker', description: 'Check text colors against WCAG AA and AAA.', icon: Contrast, href: '/contrast-checker' },
  { id: 'font-pairing', category: 'design', name: 'Font pairs', description: 'Heading and body fonts that work together.', icon: CaseSensitive, href: '/font-pairing' },
  { id: 'box-shadow-generator', category: 'design', name: 'Box shadow', description: 'CSS shadows in layers, with a live preview.', icon: PanelTop, href: '/box-shadow-generator' },
  { id: 'border-radius-generator', category: 'design', name: 'Border radius', description: 'Round corners, pills and blob shapes in CSS.', icon: SquareDashed, href: '/border-radius-generator' },
  { id: 'countdown-timer', category: 'everyday', name: 'Countdown timer', description: 'A timer with an alarm, or a countdown to a date.', icon: Hourglass, href: '/countdown-timer' },
  { id: 'stopwatch', category: 'everyday', name: 'Stopwatch', description: 'Time anything to the hundredth, with laps.', icon: Watch, href: '/stopwatch' },
  { id: 'wheel-spinner', category: 'everyday', name: 'Wheel spinner', description: 'Spin a wheel to pick a name or a winner at random.', icon: LoaderPinwheel, href: '/wheel-spinner' },
  { id: 'world-clock', category: 'everyday', name: 'World clock', description: 'The time in cities around the world, side by side.', icon: Earth, href: '/world-clock' },
  { id: 'roman-numeral-converter', category: 'everyday', name: 'Roman numerals', description: 'Numbers to Roman numerals and back.', icon: ScrollText, href: '/roman-numeral-converter' },
  { id: 'barcode-generator', category: 'everyday', name: 'Barcode', description: 'Code 128, EAN-13, UPC and more, as PNG or SVG.', icon: Barcode, href: '/barcode-generator' },
  { id: 'qr-code-scanner', category: 'everyday', name: 'QR scanner', description: 'Read a QR code from a picture or screenshot.', icon: ScanQrCode, href: '/qr-code-scanner' },
  { id: 'signature-maker', category: 'everyday', name: 'Signature maker', description: 'Draw or type a signature, save a transparent PNG.', icon: PenLine, href: '/signature-maker' },
  { id: 'typing-speed-test', category: 'everyday', name: 'Typing test', description: 'Check your typing speed and accuracy in WPM.', icon: Keyboard, href: '/typing-speed-test' },
  { id: 'text-to-speech', category: 'everyday', name: 'Text to speech', description: 'Hear any text read aloud in your browser.', icon: Speech, href: '/text-to-speech' },
  { id: 'screen-recorder', category: 'everyday', name: 'Screen recorder', description: 'Record your screen, a window or a tab, with sound.', icon: ScreenShare, href: '/screen-recorder' },
];

export const isLive = (t: PlatformTool) => t.status !== 'soon' && !!t.href;

/** Live tools grouped by category, in config order; empty categories are left out. */
export function liveSections(tools = TOOLS, categories = CATEGORIES) {
  return categories
    .map((c) => ({ category: c, tools: tools.filter((t) => t.category === c.id && isLive(t)) }))
    .filter((s) => s.tools.length > 0);
}

export const comingSoon = (tools = TOOLS) => tools.filter((t) => !isLive(t));
