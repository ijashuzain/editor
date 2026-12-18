// Answers shared by the image pages. Each must stay true of the code:
// - Every image tool opens, changes and saves images in the browser (image/io.ts,
//   ui/image/tools/*). Nothing is sent to a server; the background remover only
//   downloads its model from this site (image/bgremove.ts).
// - There is no size or count cap in the code, only the device's memory.
// - Saving goes through a canvas, so the new file holds only the picture: EXIF,
//   GPS, XMP and the like are not carried over. Remove metadata (image/metadata.ts)
//   is the exception: JPG, PNG and WebP are cleaned without re-saving.
// - Animated GIFs open as their first frame (createImageBitmap).

export const PRIVATE = {
  q: 'Are my images uploaded anywhere?',
  a: 'No. Your images are opened and changed in your browser and never sent to a server. Closing the page clears them.',
};

export const FREE = { q: 'Is it free?', a: 'Yes. No signup, no watermark and no limit on how many images you use.' };

export const PHONE = {
  q: 'Does it work on my phone?',
  a: 'Yes. It works in the browser on iPhone and Android phones and tablets, and you can pick photos straight from your gallery. There is no app to install.',
};

/** For the tools that take many images at once. */
export const SIZE_BATCH = {
  q: 'Is there a limit on file size or number of images?',
  a: 'There is no fixed limit, because the work happens on your device. Very large photos or long batches depend on how much memory your phone or computer has.',
};

/** For tools that save a new copy through a canvas. */
export const NO_METADATA = {
  q: 'Is the location and camera data kept?',
  a: 'No. The saved image is a fresh copy of the picture only, so EXIF data such as GPS location, camera model and date is left out.',
};

export const FORMATS_A = 'JPG, PNG, WebP, GIF, AVIF, BMP, SVG, TIFF and iPhone HEIC photos.';
