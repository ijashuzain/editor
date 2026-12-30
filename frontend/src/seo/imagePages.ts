// Landing pages for the image tools. Same shape and rules as the PDF pages in
// pages.ts: titles under ~60 characters, descriptions under ~155, and answers
// that match what the tools really do. Everything runs in the browser.

import type { ToolPageData } from './pages';
import { FORMATS_A, FREE, NO_METADATA, PHONE, PRIVATE, SIZE_BATCH } from './imageFaq';

export type ImageToolId =
  | 'resize'
  | 'crop'
  | 'compress'
  | 'convert'
  | 'rotate'
  | 'remove-bg'
  | 'watermark'
  | 'blur'
  | 'adjust'
  | 'metadata'
  | 'to-pdf'
  | 'round'
  | 'color-picker'
  | 'favicon'
  | 'meme'
  | 'collage'
  | 'split'
  | 'svg-optimize'
  | 'ascii';

const ALL = [
  'resize-image', 'crop-image', 'compress-image', 'convert-image', 'remove-background', 'rotate-image', 'watermark-image', 'blur-image',
  'photo-filters', 'remove-exif', 'image-to-pdf', 'round-corners', 'color-picker', 'favicon-generator', 'meme-generator', 'collage-maker',
  'split-image', 'svg-optimizer', 'image-to-ascii', 'heic-to-jpg', 'png-to-jpg', 'jpg-to-png', 'webp-to-jpg', 'svg-to-png',
];
/** Related links: the next few tools after this one in the list, so every page is linked. */
const near = (slug: string, extra: string[] = []) => {
  const i = ALL.indexOf(slug);
  const next = [1, 2, 3, 4, 5].map((k) => ALL[(i + k) % ALL.length]);
  return [...new Set([...extra, ...next])].filter((s) => s !== slug).slice(0, 6);
};

type Page = Omit<ToolPageData, 'slug' | 'kind' | 'related'> & { image: ImageToolId; convertTo?: ToolPageData['convertTo']; extra?: string[] };

const pages: Record<string, Page> = {
  'resize-image': {
    image: 'resize',
    name: 'Resize image',
    title: 'Resize Image Online Free — Pixels or Percent | editor',
    description: 'Resize JPG, PNG, WebP and HEIC images by pixels or percentage. Resize many at once and keep their shape. Free, private, no signup.',
    h1: 'Resize images online for free',
    intro: 'Make photos smaller for email, websites and social media, or set an exact size in pixels. Resize one image or a whole batch at once.',
    steps: ['Drop your images here or choose files.', 'Pick a width and height in pixels, or a percentage.', 'Select Resize to download your images.'],
    benefits: ['Resize many images at once and download them as a ZIP', 'Keeps the shape so nothing looks stretched', 'Sharp results, even when shrinking a lot', 'Nothing is uploaded'],
    faq: [
      { q: 'Will resizing stretch my photo?', a: 'Not when “Keep the shape” is on. The image is fitted inside the width and height you choose. Turn it off to set an exact size.' },
      { q: 'Does resizing lower the quality?', a: 'Shrinking removes pixels, but it is done in steps so edges stay smooth. JPG and WebP are saved at quality 92, which looks the same to the eye, and PNG stays lossless.' },
      { q: 'Which formats can I resize?', a: FORMATS_A },
      PRIVATE,
      NO_METADATA,
      PHONE,
      FREE,
    ],
  },
  'crop-image': {
    image: 'crop',
    name: 'Crop image',
    title: 'Crop Image Online Free — Square, 16:9, Custom | editor',
    description: 'Crop images in your browser. Drag the box or type exact pixels, with square, 4:3, 16:9 and other shapes. Free, private, no signup.',
    h1: 'Crop an image online for free',
    intro: 'Cut your photo to the part that matters. Drag the crop box, pick a shape such as square or 16:9, or type exact pixel values.',
    steps: ['Drop your image here or choose a file.', 'Pick a shape and drag the box over the part you want.', 'Select Crop image to download it.'],
    benefits: ['Ready-made shapes for profile photos, posts and banners', 'Exact pixel values when you need them', 'Keeps the original quality and format', 'Nothing is uploaded'],
    faq: [
      { q: 'How do I crop to a square?', a: 'Choose 1:1 under Shape. The box keeps a square shape while you move and resize it.' },
      { q: 'Does cropping lower the quality?', a: 'The pixels you keep are not resized. JPGs are saved again at high quality, PNGs stay lossless.' },
      PRIVATE,
      NO_METADATA,
      PHONE,
      FREE,
    ],
  },
  'compress-image': {
    image: 'compress',
    name: 'Compress image',
    title: 'Compress Image Online Free — Smaller JPG, PNG | editor',
    description: 'Make images smaller without losing visible quality. Compress JPG, PNG and WebP in bulk, right in your browser. Free, no signup.',
    h1: 'Compress images online for free',
    intro: 'Shrink photos for email, websites and upload limits. Pick a quality, compress many images at once and see how much smaller each one gets.',
    steps: ['Drop your images here or choose files.', 'Pick a quality and, if you like, a smaller size.', 'Select Compress to download the smaller images.'],
    benefits: ['Shows the size before and after for every image', 'Picks JPG or WebP for each image, or keeps the format', 'Never makes a file bigger: already small images are kept', 'Nothing is uploaded'],
    extra: ['compress-pdf'],
    faq: [
      { q: 'How much smaller will my images get?', a: 'Phone photos usually shrink by 60 to 90 percent at quality 75, especially when you also limit the largest side to 1920 or 2560 pixels.' },
      { q: 'Does compressing lower the quality?', a: 'JPG and WebP compression is lossy: it drops detail the eye barely notices. At the default quality of 75 photos look the same at normal size, while low numbers show blur and blocks. If a copy would come out bigger, the original is kept instead.' },
      { q: 'Can I compress PNG files?', a: 'Yes. With “Best for each”, PNGs without transparency become JPGs and PNGs with transparency become WebP, which are much smaller. PNG itself is lossless, so keeping PNG only helps when you also make the image smaller in size.' },
      { q: 'Is the location and camera data kept?', a: 'Compressed copies are saved fresh, so EXIF data such as GPS location and camera model is left out. An image that is already well compressed is kept exactly as it was, data included; use Remove metadata for those.' },
      PRIVATE,
      PHONE,
      FREE,
    ],
  },
  'convert-image': {
    image: 'convert',
    convertTo: 'jpeg',
    name: 'Convert image',
    title: 'Image Converter — JPG, PNG, WebP, AVIF, ICO | editor',
    description: 'Convert images between JPG, PNG, WebP, AVIF, BMP and ICO. Opens HEIC, SVG and TIFF too. Batch convert in your browser, free.',
    h1: 'Convert images to JPG, PNG, WebP and more',
    intro: 'Change the format of one image or many. Open iPhone HEIC photos, SVGs and TIFFs, and save them as JPG, PNG, WebP, AVIF, BMP or ICO.',
    steps: ['Drop your images here or choose files.', 'Pick the format to convert to.', 'Select Convert to download them.'],
    benefits: ['Batch convert and download as a ZIP', 'Opens HEIC, SVG, TIFF, GIF, AVIF and more', 'Choose the background for formats without transparency', 'Nothing is uploaded'],
    faq: [
      { q: 'Which formats can I convert from?', a: `${FORMATS_A} Animated GIFs keep only their first frame.` },
      { q: 'Which formats can I convert to?', a: 'JPG, PNG, WebP, BMP and ICO in every browser, and AVIF in browsers that can save it, such as Chrome.' },
      { q: 'Does converting lower the quality?', a: 'PNG, BMP and ICO are lossless. JPG, WebP and AVIF are lossy and follow the quality slider, 90 by default, which keeps photos looking the same.' },
      { q: 'What happens to transparent areas when I convert to JPG?', a: 'JPG has no transparency, so see-through areas get the background color you choose, white by default.' },
      PRIVATE,
      PHONE,
      FREE,
    ],
    extra: ['heic-to-jpg', 'png-to-jpg', 'jpg-to-png', 'webp-to-jpg', 'svg-to-png'],
  },
  'svg-optimizer': {
    image: 'svg-optimize',
    name: 'SVG optimizer',
    title: 'SVG Optimizer — Make SVG Files Smaller, Free | editor',
    description: 'Shrink SVG files by removing editor data, comments and extra digits, with SVGO. Batch optimize, compare and copy the code. Free, private.',
    h1: 'Optimize SVG files',
    intro: 'Make SVG icons, logos and illustrations smaller for your website. Drop SVG files or paste the code, and see the size before and after.',
    steps: [
      'Drop one or more SVG files here, or paste SVG code into the box.',
      'Pick how many decimals to keep and the other options.',
      'Compare the before and after pictures.',
      'Download the optimized files, or copy the code.',
    ],
    benefits: ['Uses SVGO, the optimizer most web tools are built on', 'Optimize many files at once and download them as a ZIP', 'Before and after pictures side by side', 'Nothing is uploaded'],
    faq: [
      { q: 'What does the SVG optimizer remove?', a: 'The XML header, comments, metadata, data left by Inkscape, Illustrator and other editors, hidden and empty parts, and digits nobody can see. Shapes become shorter paths and colors shorter codes. The viewBox, titles and descriptions you wrote are kept.' },
      { q: 'Will my SVG look different?', a: 'It should look the same at 3 decimals, which is the default. At 0 or 1 decimal, small icons can shift slightly, so check the after picture before you download.' },
      { q: 'Why keep IDs?', a: 'IDs are shortened or removed by default. Turn on Keep IDs when your CSS, scripts or links point at parts of the SVG by their id.' },
      { q: 'Is there a size limit?', a: 'Each SVG can be up to 5 MB. Bigger files are refused because they would make the page stop responding.' },
      { q: 'Are my files uploaded?', a: 'No. SVGO runs in your browser, so your SVGs never leave your device, and the previews are shown as pictures, so nothing inside the files runs.' },
      { q: 'Does it work on my phone?', a: 'Yes. Choose SVG files from your phone’s files or paste the code, then download or copy the result.' },
      FREE,
    ],
    extra: ['svg-to-png', 'favicon-generator', 'compress-image'],
  },
  'image-to-ascii': {
    image: 'ascii',
    name: 'Image to ASCII',
    title: 'Image to ASCII Art Converter — Text, PNG, HTML | editor',
    description: 'Turn any photo or logo into ASCII art. Choose the width, characters and colors, then copy the text or save it as a PNG or web page. Free.',
    h1: 'Turn an image into ASCII art',
    howTo: 'How to make ASCII art from an image',
    intro: 'Draw any picture with letters and symbols. Paste it into code, a chat or a README, or save it as a picture.',
    steps: [
      'Drop your image here or choose a file.',
      'Set the width in characters and pick a character set.',
      'Choose a light or dark background, and colors if you like.',
      'Copy the text, or download it as a text file, PNG or web page.',
    ],
    benefits: ['From 20 to 240 characters wide', 'Simple, detailed and block character sets', 'In color or plain, on light or dark', 'Nothing is uploaded'],
    faq: [
      { q: 'Which images work best?', a: 'Pictures with strong contrast and a plain background, like logos, faces and silhouettes. Busy photos look clearer with more characters and the detailed set. JPG, PNG, WebP, GIF, AVIF and SVG open here; change iPhone HEIC photos to JPG first.' },
      { q: 'Why does the art look stretched when I paste it?', a: 'Letters are about twice as tall as they are wide, so each line is made for monospace text with normal line spacing. Paste it into a code block or a monospace font, like Courier or Consolas.' },
      { q: 'Can I keep the colors?', a: 'Yes. Turn on Use the image’s colors and download the PNG or the web page. Plain text cannot carry colors, so copied text is in one color.' },
      { q: 'What does Dark background change?', a: 'Bright parts of the picture get the dense characters instead of dark ones, so the art reads right as light text on a dark screen, like a terminal.' },
      PRIVATE,
      PHONE,
      FREE,
    ],
    extra: ['color-picker', 'svg-optimizer', 'meme-generator'],
  },
  'heic-to-jpg': {
    image: 'convert',
    convertTo: 'jpeg',
    name: 'HEIC to JPG',
    title: 'HEIC to JPG Converter — iPhone Photos, Free | editor',
    description: 'Convert iPhone HEIC photos to JPG in your browser. Convert many at once, keep full quality, no upload, no signup.',
    h1: 'Convert HEIC to JPG',
    intro: 'iPhones save photos as HEIC, which many apps and websites can’t open. Turn them into JPGs that work everywhere.',
    steps: ['Drop your HEIC photos here or choose files.', 'Keep JPG selected, or pick PNG or WebP.', 'Select Convert to download your JPGs.'],
    benefits: ['Converts many photos at once', 'Full resolution, high quality', 'Works on Windows, Mac, Android and iPhone', 'Nothing is uploaded'],
    faq: [
      { q: 'Why can’t I open HEIC files?', a: 'HEIC is Apple’s photo format. Windows and many websites don’t support it, while JPG works everywhere.' },
      { q: 'Is the first HEIC slow to open?', a: 'Browsers other than Safari need a HEIC decoder, which loads the first time you open one. After that it is quick.' },
      { q: 'Is the photo quality kept?', a: 'Yes. The JPG has the full resolution and is saved at quality 90, so it looks the same. HEIC packs photos tightly, so the JPG is usually bigger than the HEIC.' },
      { q: 'Are the date and location kept?', a: 'No. The JPG holds only the picture, so the date, camera and GPS location stored in the HEIC are left out.' },
      PRIVATE,
      PHONE,
      FREE,
    ],
  },
  'png-to-jpg': {
    image: 'convert',
    convertTo: 'jpeg',
    name: 'PNG to JPG',
    title: 'PNG to JPG Converter — Free, Batch, Private | editor',
    description: 'Convert PNG to JPG online. Choose the quality and the background for transparent areas. Batch convert in your browser, free.',
    h1: 'Convert PNG to JPG',
    intro: 'JPGs are much smaller than PNGs for photos and screenshots. Convert one PNG or many, and choose the color behind transparent areas.',
    steps: ['Drop your PNG files here or choose files.', 'Set the quality and background color.', 'Select Convert to download your JPGs.'],
    benefits: ['Much smaller files for photos', 'Pick the color behind transparent areas', 'Batch convert to a ZIP', 'Nothing is uploaded'],
    faq: [
      { q: 'What happens to the transparent background?', a: 'JPG can’t be see-through, so transparent areas get the background color you pick, white by default.' },
      { q: 'Does converting to JPG lower the quality?', a: 'JPG is lossy, so a little detail is lost. At the default quality of 90 photos look the same; for screenshots with small text, use a higher quality or keep the PNG.' },
      PRIVATE,
      SIZE_BATCH,
      PHONE,
      FREE,
    ],
  },
  'jpg-to-png': {
    image: 'convert',
    convertTo: 'png',
    name: 'JPG to PNG',
    title: 'JPG to PNG Converter — Free and Private | editor',
    description: 'Convert JPG images to PNG in your browser. Batch convert, full resolution, no upload and no signup.',
    h1: 'Convert JPG to PNG',
    intro: 'Save JPG photos as lossless PNG files, ready for editing or for apps that need PNG. Convert one or many at once.',
    steps: ['Drop your JPG files here or choose files.', 'Keep PNG selected.', 'Select Convert to download your PNGs.'],
    benefits: ['Lossless PNG output', 'Batch convert to a ZIP', 'Full resolution', 'Nothing is uploaded'],
    faq: [
      { q: 'Will converting to PNG make my JPG sharper?', a: 'No. PNG keeps the image exactly as it is now, without losing more quality, but it can’t restore detail the JPG already lost.' },
      { q: 'Why is the PNG bigger than my JPG?', a: 'PNG is lossless, so it stores every pixel exactly. For photos that usually makes it several times bigger than the JPG.' },
      { q: 'Can I make the background transparent?', a: 'Use Remove background, which cuts out the subject and saves a see-through PNG.' },
      PRIVATE,
      PHONE,
      FREE,
    ],
  },
  'webp-to-jpg': {
    image: 'convert',
    convertTo: 'jpeg',
    name: 'WebP to JPG',
    title: 'WebP to JPG Converter — Free, No Upload | editor',
    description: 'Convert WebP images to JPG or PNG in your browser. Batch convert images saved from websites, free and private.',
    h1: 'Convert WebP to JPG',
    intro: 'Images saved from websites are often WebP, which some apps can’t open. Turn them into JPGs or PNGs in a few seconds.',
    steps: ['Drop your WebP files here or choose files.', 'Keep JPG selected, or pick PNG.', 'Select Convert to download them.'],
    benefits: ['Works with images saved from any website', 'Batch convert to a ZIP', 'Choose the background for transparent WebPs', 'Nothing is uploaded'],
    faq: [
      { q: 'Can I keep transparency?', a: 'Choose PNG instead of JPG. PNG keeps see-through areas.' },
      { q: 'Does converting lower the quality?', a: 'JPG is saved at quality 90 by default, which looks the same to the eye. PNG is lossless, so nothing more is lost.' },
      PRIVATE,
      SIZE_BATCH,
      PHONE,
      FREE,
    ],
  },
  'svg-to-png': {
    image: 'convert',
    convertTo: 'png',
    name: 'SVG to PNG',
    title: 'SVG to PNG Converter — Any Size, Free | editor',
    description: 'Convert SVG to PNG or JPG at 1×, 2× or 4× size, with transparency kept. Runs in your browser, free and private.',
    h1: 'Convert SVG to PNG',
    intro: 'Turn logos, icons and illustrations into PNG images. SVGs are drawn fresh at the size you choose, so they stay sharp.',
    steps: ['Drop your SVG files here or choose files.', 'Pick the size: 1×, 2× or 4×.', 'Select Convert to download your PNGs.'],
    benefits: ['Sharp at any size', 'Keeps transparent backgrounds', 'Batch convert to a ZIP', 'Nothing is uploaded'],
    faq: [
      { q: 'What size will the PNG be?', a: 'The size set in the SVG, times the scale you pick. SVGs without a size are drawn 1024 pixels wide.' },
      { q: 'Is the background kept transparent?', a: 'Yes. PNG keeps the see-through parts of your SVG. If you choose JPG instead, they get the background color you pick.' },
      { q: 'Why does my SVG look different?', a: 'SVGs that load fonts or images from other websites can’t use them here, so text may fall back to a standard font.' },
      PRIVATE,
      PHONE,
      FREE,
    ],
  },
  'rotate-image': {
    image: 'rotate',
    name: 'Rotate image',
    title: 'Rotate and Flip Image Online — Free, Batch | editor',
    description: 'Rotate images 90° or by any angle, and flip them across or upside down. Batch rotate in your browser, free, no upload.',
    h1: 'Rotate and flip images online',
    intro: 'Turn sideways photos upright, mirror a selfie, or straighten a picture by a few degrees. Works on one image or many.',
    steps: ['Drop your images here or choose files.', 'Turn left or right, flip, or set an exact angle.', 'Select Save to download them.'],
    benefits: ['90° turns, mirror flips and any angle', 'Preview before you save', 'Batch rotate to a ZIP', 'Nothing is uploaded'],
    faq: [
      { q: 'What happens to the corners when I rotate by a small angle?', a: 'The image is made bigger to fit, and the new corners are see-through (saved as PNG), white or black, as you choose.' },
      { q: 'Does rotating lower the quality?', a: 'PNGs stay lossless. JPG and WebP are saved again at quality 95, which looks the same to the eye.' },
      PRIVATE,
      NO_METADATA,
      PHONE,
      FREE,
    ],
  },
  'remove-background': {
    image: 'remove-bg',
    name: 'Remove background',
    title: 'Remove Background from Image — Free, Private | editor',
    description: 'Remove the background from photos automatically, right in your browser. Save a transparent PNG or add a new color. Free, no upload.',
    h1: 'Remove the background from an image',
    intro: 'Cut out people, products and pets automatically. Save a see-through PNG, or put the subject on white or any color.',
    steps: ['Drop your photo here or choose a file.', 'Wait a few seconds while the background is removed.', 'Pick a background and download your image.'],
    benefits: ['Automatic, no tracing needed', 'Transparent PNG, white or any color', 'Runs in your browser, so photos stay private', 'Works on many photos at once'],
    faq: [
      { q: 'Why does the first image take longer?', a: 'The background remover (about 44 MB) downloads the first time you use it, then stays saved in your browser so later images are faster.' },
      { q: 'Which photos work best?', a: 'Photos with a clear subject, such as a person, a product or a pet, against a background that stands apart from it. Fine hair and see-through objects may need touching up.' },
      { q: 'What format is the result?', a: 'A transparent background is saved as PNG. With white or a color behind the subject, PNGs stay PNG and other images are saved as JPG.' },
      PRIVATE,
      { q: 'Does it work on my phone?', a: 'It runs in phone browsers on iPhone and Android too. The first use downloads the background remover, so Wi-Fi helps, and older phones take longer.' },
      FREE,
    ],
  },
  'watermark-image': {
    image: 'watermark',
    name: 'Add watermark',
    title: 'Add Watermark to Photos Online — Free, Batch | editor',
    description: 'Add a text or logo watermark to many photos at once. Set the position, size and opacity, or repeat it across. Free, private.',
    h1: 'Add a watermark to your photos',
    intro: 'Protect your photos with your name or logo. Place it in a corner or repeat it across the image, and apply it to a whole batch.',
    steps: ['Drop your photos here or choose files.', 'Type your text or choose a logo, then set the size, opacity and position.', 'Select Watermark to download them.'],
    benefits: ['Text or logo watermarks', 'Nine positions or a repeated pattern', 'Same look on every photo, whatever its size', 'Nothing is uploaded'],
    faq: [
      { q: 'Can I use my logo?', a: 'Yes. Choose Logo image and pick a PNG with a see-through background for the cleanest result.' },
      { q: 'Will the watermark look the same on every photo?', a: 'Yes. Size and margins scale with each photo, so a batch of different sizes gets the same look.' },
      { q: 'Does adding a watermark lower the quality?', a: 'Photos keep their full size. JPG and WebP are saved again at quality 93, which looks the same to the eye, and PNGs stay lossless.' },
      PRIVATE,
      PHONE,
      FREE,
    ],
  },
  'blur-image': {
    image: 'blur',
    name: 'Blur image',
    title: 'Blur or Pixelate Part of an Image — Free | editor',
    description: 'Blur or pixelate faces, number plates and private details in a photo. Mark one or more areas, or blur the whole image. Free, private.',
    h1: 'Blur or pixelate part of an image',
    intro: 'Hide faces, names, addresses and number plates before you share a photo or screenshot. Mark the areas to cover, or blur everything.',
    steps: ['Drop your image here or choose a file.', 'Drag over each area you want to hide.', 'Pick blur or pixelate and download the image.'],
    benefits: ['Blur or pixelate as many areas as you need', 'Strength you can set', 'Live preview while you work', 'Nothing is uploaded, so private details stay private'],
    faq: [
      { q: 'Is blurred text really hidden?', a: 'At high strength, yes for most uses. For passwords and ID numbers, pixelate at full strength, or crop that part out completely.' },
      { q: 'Can the blur be undone from the downloaded image?', a: 'No. The blurred pixels are saved in the new file, so the hidden part can’t be brought back from it. Your original file is not changed.' },
      PRIVATE,
      NO_METADATA,
      PHONE,
      FREE,
    ],
  },
  'photo-filters': {
    image: 'adjust',
    name: 'Photo filters',
    title: 'Photo Editor — Brightness, Contrast, Filters | editor',
    description: 'Adjust brightness, contrast, saturation and warmth, or add black and white, vintage and other filters. Batch edit in your browser, free.',
    h1: 'Adjust colors and add photo filters',
    intro: 'Brighten a dark photo, make colors pop, or give a set of pictures the same look. Start from a filter, then fine-tune with sliders.',
    steps: ['Drop your photos here or choose files.', 'Pick a look and adjust the sliders.', 'Select Save to download them.'],
    benefits: ['Brightness, contrast, saturation, warmth, hue and more', 'Black and white, vintage, vivid and other looks', 'Apply the same edit to many photos', 'Nothing is uploaded'],
    faq: [
      { q: 'Can I edit many photos the same way?', a: 'Yes. Drop several photos, set the sliders once, and every photo gets the same edit.' },
      { q: 'Is my original photo changed?', a: 'No. You download an edited copy, and the file on your device stays as it was.' },
      { q: 'Does editing lower the quality?', a: 'Photos keep their full size. JPG and WebP are saved again at quality 93, which looks the same to the eye, and PNGs stay lossless.' },
      PRIVATE,
      PHONE,
      FREE,
    ],
  },
  'remove-exif': {
    image: 'metadata',
    name: 'Remove metadata',
    title: 'Remove EXIF Data and GPS Location from Photos | editor',
    description: 'See and remove hidden photo data: GPS location, camera, date and more. Cleans JPG, PNG and WebP without losing quality. Free, private.',
    h1: 'Remove EXIF data and location from photos',
    intro: 'Phones store where and when a photo was taken inside the file. See what yours contain, and remove it before you share them.',
    steps: ['Drop your photos here or choose files.', 'Check what hidden data was found.', 'Select Remove data to download clean copies.'],
    benefits: ['Shows GPS location, camera and date before you remove them', 'JPG, PNG and WebP are cleaned without re-saving, so quality is unchanged', 'Keeps the color profile and keeps photos upright', 'Nothing is uploaded'],
    faq: [
      { q: 'What is removed?', a: 'EXIF (camera, date, GPS location), XMP, IPTC, comments and text fields. The color profile and the rotation flag are kept so the photo looks the same.' },
      { q: 'Does removing metadata lower the quality?', a: 'No for JPG, PNG and WebP: only the hidden data is cut out of the file. Other formats are saved again as a fresh PNG or AVIF.' },
      { q: 'Can I see the location before I remove it?', a: 'Yes. After you drop a photo, the camera, date and GPS position found in it are listed before anything is removed.' },
      PRIVATE,
      SIZE_BATCH,
      PHONE,
      FREE,
    ],
  },
  'image-to-pdf': {
    image: 'to-pdf',
    name: 'Image to PDF',
    title: 'JPG to PDF — Convert Images to PDF Free | editor',
    description: 'Turn JPG, PNG and other images into one PDF. Reorder pages, pick A4, Letter or image size, and set margins. Free, no upload.',
    h1: 'Convert images to PDF',
    intro: 'Combine photos, scans and screenshots into a single PDF. Put them in order, pick a page size, and download.',
    steps: ['Drop your images here or choose files.', 'Put them in order and pick a page size.', 'Select Make PDF to download it.'],
    benefits: ['One image per page, in the order you choose', 'A4, Letter or the size of each image', 'JPGs go in without losing quality', 'Nothing is uploaded'],
    faq: [
      { q: 'Can I add more pages later?', a: 'Yes. Open the PDF in the PDF editor to add pages, text or a signature, or use Merge PDF to join it with other PDFs.' },
      { q: 'Which images can I use?', a: FORMATS_A },
      { q: 'Does it lower the image quality?', a: 'No. JPGs go into the PDF exactly as they are, and other images go in as lossless PNG.' },
      PRIVATE,
      FREE,
      { q: 'Does it work on my phone?', a: 'Yes. Choose photos on your phone in the browser on iPhone and Android, with no app to install.' },
    ],
    extra: ['merge-pdf', 'compress-pdf'],
  },
  'round-corners': {
    image: 'round',
    name: 'Round corners',
    title: 'Round Image Corners and Add a Border — Free | editor',
    description: 'Give images rounded corners or a circle shape, with an optional border and padding. Transparent PNG output. Batch, free, private.',
    h1: 'Round the corners of an image',
    intro: 'Make rounded screenshots, circle profile photos and framed pictures, with a border and space around if you like.',
    steps: ['Drop your images here or choose files.', 'Set the corner radius, border and background.', 'Select Save to download them.'],
    benefits: ['Rounded corners or a perfect circle', 'Border and padding in any color', 'See-through corners (PNG)', 'Nothing is uploaded'],
    faq: [
      { q: 'How do I make a circle?', a: 'Choose Circle as the shape. The image is cut to a circle on its shorter side, which suits profile photos.' },
      { q: 'Why is my image saved as PNG?', a: 'PNG keeps the rounded corners see-through. Choose a background color to save in the original format instead.' },
      PRIVATE,
      SIZE_BATCH,
      PHONE,
      FREE,
    ],
  },
  'color-picker': {
    image: 'color-picker',
    name: 'Color picker',
    title: 'Image Color Picker — HEX, RGB, Palette | editor',
    description: 'Pick colors from any image and copy them as HEX, RGB or HSL. See the main colors as a palette. Free, runs in your browser.',
    h1: 'Pick colors from an image',
    intro: 'Find the exact color of a logo, a photo or a screenshot. Click to pick, copy the code, and see the image’s main colors.',
    steps: ['Drop your image here or choose a file.', 'Point at the image and click to pick a color.', 'Click a code to copy it.'],
    benefits: ['HEX, RGB and HSL codes', 'Main colors of the image as a palette', 'Pick from anywhere on screen in Chrome and Edge', 'Nothing is uploaded'],
    faq: [
      { q: 'Which color codes can I copy?', a: 'HEX, RGB and HSL. Click a code to copy it.' },
      { q: 'Can I pick a color outside the image?', a: 'In Chrome and Edge, use “Pick from anywhere on screen” to pick any color you can see.' },
      { q: 'How is the palette made?', a: 'The image is shrunk, its pixels are grouped by color, and up to 8 main colors are shown, most common first.' },
      PRIVATE,
      { q: 'Does it work on my phone?', a: 'Yes. Tap the image to pick a color. Picking from anywhere on screen needs Chrome or Edge on a computer.' },
      FREE,
    ],
  },
  'favicon-generator': {
    image: 'favicon',
    name: 'Favicon generator',
    title: 'Favicon Generator — ICO, PNG and Manifest | editor',
    description: 'Make a favicon.ico, Apple touch icon and Android icons from any image or logo, with the HTML to add them. Free, in your browser.',
    h1: 'Make a favicon for your website',
    intro: 'Turn your logo into every icon a website needs: favicon.ico, PNG icons, an Apple touch icon, Android icons and a web manifest.',
    steps: ['Drop your logo or image here.', 'Pick a background and spacing.', 'Download the ZIP and add the HTML to your site.'],
    benefits: ['favicon.ico with 16, 32 and 48 pixel sizes', 'Apple touch icon and Android icons', 'site.webmanifest and copy-ready HTML', 'Nothing is uploaded'],
    faq: [
      { q: 'What image works best?', a: 'A square logo or symbol, ideally SVG or a large PNG. Simple shapes stay clear at 16 pixels.' },
      { q: 'Which files do I get?', a: 'A ZIP with 8 files: favicon.ico (16, 32 and 48 pixels), PNG icons, an Apple touch icon, Android icons, site.webmanifest and how-to-use.html.' },
      { q: 'Where do the files go?', a: 'Put them in the top folder of your website, next to your home page, and paste the HTML into the head of your pages.' },
      PRIVATE,
      PHONE,
      FREE,
    ],
  },
  'meme-generator': {
    image: 'meme',
    name: 'Meme generator',
    title: 'Meme Generator — Add Text to Your Image | editor',
    description: 'Make a meme from your own image with classic top and bottom text. Pick the text size and color, then download. Free, no watermark.',
    h1: 'Make a meme from your image',
    intro: 'Add the classic bold top and bottom text to any picture. No watermark and no signup.',
    steps: ['Drop your image here or choose a file.', 'Type your top and bottom text.', 'Select Download meme.'],
    benefits: ['Classic bold outlined meme text', 'Long lines wrap automatically', 'No watermark', 'Nothing is uploaded'],
    faq: [
      { q: 'Is there a watermark?', a: 'No. Your meme is downloaded exactly as you see it.' },
      { q: 'Can I change the text?', a: 'Yes. Set the text size and color, and choose capital letters or normal case. Long lines wrap onto more lines by themselves.' },
      { q: 'What format is the meme saved in?', a: 'JPG at high quality, which is small enough to share anywhere.' },
      PRIVATE,
      PHONE,
      FREE,
    ],
  },
  'collage-maker': {
    image: 'collage',
    name: 'Collage maker',
    title: 'Photo Collage Maker — Grid, Side by Side | editor',
    description: 'Put photos together in a grid, side by side or stacked. Set spacing, rounded tiles and background. Free, private, no signup.',
    h1: 'Make a photo collage',
    intro: 'Combine photos into one picture for social media, comparisons or a quick photo board. Pick a layout and download a high-resolution JPG.',
    steps: ['Drop two or more photos here.', 'Pick a layout, spacing and background, and put photos in order.', 'Select Download collage.'],
    benefits: ['Grid, side by side and stacked layouts', 'Spacing, rounded tiles and any background color', 'Up to 4000 pixels wide', 'Nothing is uploaded'],
    faq: [
      { q: 'How many photos can I use?', a: 'As many as you like. Grids look best with up to about 25 photos.' },
      { q: 'Can I change the order of the photos?', a: 'Yes. Use the arrows next to each photo to move it up or down in the list.' },
      { q: 'What size and format is the collage?', a: 'A JPG at high quality, 1080, 2000, 3000 or 4000 pixels wide, as you choose.' },
      PRIVATE,
      PHONE,
      FREE,
    ],
    extra: ['whiteboard'],
  },
  'split-image': {
    image: 'split',
    name: 'Split image',
    title: 'Split Image into Grid — Instagram Carousel | editor',
    description: 'Cut an image into equal pieces: a 1×3 panorama for Instagram, a 3×3 grid, or any rows and columns. Download as a ZIP. Free.',
    h1: 'Split an image into pieces',
    intro: 'Cut a wide photo into slides for a seamless Instagram carousel, or a picture into a 3×3 profile grid.',
    steps: ['Drop your image here or choose a file.', 'Pick the number of rows and columns.', 'Select Split to download the pieces as a ZIP.'],
    benefits: ['Any grid up to 10 × 10', 'Pieces named in order, row by row', 'Full quality, original format', 'Nothing is uploaded'],
    faq: [
      { q: 'In what order are the pieces?', a: 'Row by row, left to right: name-1-1, name-1-2 and so on. Post them in that order.' },
      { q: 'Does splitting lower the quality?', a: 'Each piece keeps the full resolution of its part of the image. PNGs stay lossless and JPGs are saved again at quality 95.' },
      PRIVATE,
      NO_METADATA,
      PHONE,
      FREE,
    ],
  },
};

export const imageToolPages: Record<string, ToolPageData> = Object.fromEntries(
  Object.entries(pages).map(([slug, { extra, ...p }]) => [slug, { ...p, slug, kind: 'image', group: 'image', related: near(slug, extra) } as ToolPageData]),
);

/**
 * Image pages that never run the HEIC decoder, so nginx keeps the stricter script
 * policy on them (deploy/nginx/editor-csp-map.conf lists every other image page).
 * The SVG optimizer reads SVG code only, and image to ASCII turns HEIC photos away.
 */
export const NO_HEIC_DECODER = ['svg-optimizer', 'image-to-ascii'];

/** The order of image pages, for the footer and sitemap. */
export const IMAGE_SLUGS = ALL;
