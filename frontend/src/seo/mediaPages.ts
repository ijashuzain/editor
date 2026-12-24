// Landing pages for the video and audio tools. Same rules as pages.ts: titles under
// ~60 characters, descriptions under ~155, and answers that match what the tools
// really do. Everything runs in the browser; files are never uploaded.

import type { ToolPageData } from './pages';

export type MediaToolId = 'trim' | 'gif' | 'compress' | 'cut-audio';

const PRIVATE_VIDEO = {
  q: 'Is my video uploaded anywhere?',
  a: 'No. The video is opened and processed in your browser, on your device, and never sent to a server. Closing the page clears it.',
};
const FREE = { q: 'Is it free, and is there a watermark?', a: 'It’s free, with no signup, no watermark and no limit on how many files you use.' };
const VIDEO_FORMATS = 'MP4, MOV, M4V, WebM and MKV, including iPhone videos where your browser can play them.';

/**
 * How big a file works and why phones are slower. There is no size check: the input
 * is read a piece at a time (BlobSource), but the result is built in memory
 * (BufferTarget, or the GIF encoder's buffer) before the download.
 */
const bigVideo = (result: string, extra = '') => ({
  q: 'How large a video can I use, and why is it slow on a phone?',
  a:
    `There is no fixed size limit. The video is read from your device a piece at a time, but ${result} is built in your browser’s memory before you download it, so very long or 4K videos can run out of memory, most often on phones. ` +
    `Phones are also slower because your own device does all the work, not a server.${extra ? ` ${extra}` : ''} ` +
    'It works in recent Chrome, Edge, Firefox and Safari on computers and Chrome on Android. If your browser can’t read a video, the page tells you.',
});

export const mediaToolPages: Record<string, ToolPageData> = {
  'trim-video': {
    slug: 'trim-video',
    kind: 'media',
    media: 'trim',
    group: 'media',
    name: 'Trim video',
    title: 'Trim Video Online Free — Cut MP4, MOV, WebM | editor',
    description: 'Cut the start and end off a video in your browser. Drag to pick the part, keep the original quality, no upload, no watermark, no signup.',
    h1: 'Trim a video online for free',
    intro: 'Keep just the part of a video you need. Drag the handles or type exact times, then download the trimmed clip in the same format.',
    steps: [
      'Drop your video here or choose a file.',
      'Drag the handles to the start and end you want, or type the times, and play the part to check it.',
      'Choose Exact for a cut on the frame you picked, or Fast to keep the original quality. Tick Remove sound for a silent clip.',
      'Select Trim video to download the clip.',
    ],
    benefits: [
      'Fast mode cuts without re-encoding, so the quality stays exactly the same',
      'Exact mode cuts on the frame you chose',
      'Keeps MP4, MOV, WebM and MKV in their own format',
      'Nothing is uploaded, so large videos need no waiting for an upload',
    ],
    faq: [
      {
        q: 'What is the difference between Exact and Fast?',
        a: 'Exact re-encodes the clip so it starts and ends exactly where you put the handles. Fast copies the video as it is, without any loss, but can only start at a key frame, so the clip may begin up to a few seconds earlier than you chose.',
      },
      {
        q: 'Does trimming lower the quality?',
        a: 'Not in Fast mode: the video is copied exactly, with no loss at all. Exact mode re-encodes the clip at high quality, so the loss is very small and hard to see. If quality matters most, use Fast.',
      },
      {
        q: 'Which formats can I trim, and what do I get back?',
        a: `${VIDEO_FORMATS} MP4, MOV, WebM and MKV come back in the same format. Other videos, such as M4V, come back as MP4.`,
      },
      { q: 'Can I remove the sound too?', a: 'Yes. Tick Remove sound before you trim, and the clip is saved without any sound.' },
      bigVideo('the trimmed clip', 'Fast mode only copies the video, so it stays quick even on a phone.'),
      PRIVATE_VIDEO,
      FREE,
    ],
    related: ['compress-video', 'video-to-gif', 'cut-audio', 'screen-recorder', 'compress-image'],
  },

  'video-to-gif': {
    slug: 'video-to-gif',
    kind: 'media',
    media: 'gif',
    group: 'media',
    name: 'Video to GIF',
    title: 'Video to GIF Converter Online Free — MP4 to GIF | editor',
    description: 'Turn part of a video into an animated GIF in your browser. Choose the clip, size, frame rate and speed. Free, private, no watermark.',
    h1: 'Convert a video to a GIF',
    intro: 'Make an animated GIF from any part of an MP4, MOV or WebM video. Pick the moment, set the size and smoothness, and download the GIF.',
    steps: [
      'Drop your video here or choose a file.',
      'Drag the handles to the part you want, up to 30 seconds.',
      'Choose the width, frames per second and speed, and whether it loops. The page shows about how big the GIF will be.',
      'Select Make GIF and download it.',
    ],
    benefits: ['Every frame gets its own colours, so GIFs look sharper', 'Speed up, slow down or loop forever', 'Works on MP4, MOV, WebM and MKV', 'Nothing is uploaded'],
    faq: [
      {
        q: 'How long can the GIF be?',
        a: 'Up to 30 seconds. GIF is an old format that stores every frame as a picture, so longer clips make very large files. For long clips, Trim video gives a much smaller MP4.',
      },
      {
        q: 'How do I make the GIF smaller?',
        a: 'Choose a smaller width, fewer frames per second, or a shorter part of the video. 480 pixels at 12 frames per second, the starting setting, suits most chats and documents.',
      },
      {
        q: 'Which videos can I use, and what size is the GIF?',
        a: `${VIDEO_FORMATS} You get an animated GIF 320, 480 or 640 pixels wide, or the video’s own width up to 800 pixels, never wider than the video.`,
      },
      {
        q: 'Why do GIF colours look different from the video?',
        a: 'A GIF frame can hold only 256 colours. Each frame gets its own best 256, which keeps most clips sharp, but smooth skies and dark scenes can show some banding.',
      },
      bigVideo('the GIF'),
      PRIVATE_VIDEO,
      FREE,
    ],
    related: ['trim-video', 'compress-video', 'meme-generator', 'compress-image', 'resize-image'],
  },

  'compress-video': {
    slug: 'compress-video',
    kind: 'media',
    media: 'compress',
    group: 'media',
    name: 'Compress video',
    title: 'Compress Video Online Free — Reduce MP4 Size | editor',
    description: 'Make a video smaller for email, WhatsApp and upload limits. Pick a quality, a resolution or a target size. Runs in your browser, no upload.',
    h1: 'Compress a video',
    intro: 'Reduce a video’s file size without uploading it. Choose how small it should be, a lower resolution if you like, or a size to aim for.',
    steps: [
      'Drop your video here or choose a file.',
      'Choose Small, Balanced or High quality, or type a target size.',
      'Pick a lower resolution or frame rate if you want it smaller still, or tick Remove sound.',
      'Select Compress video and download the smaller MP4.',
    ],
    benefits: [
      'Aim for an exact size, such as 25 MB for email',
      'Lower the resolution to 1080p, 720p, 480p or 360p',
      'Saves as MP4 (H.264), which plays almost everywhere',
      'Your video stays on your device',
    ],
    faq: [
      {
        q: 'How much smaller will my video get?',
        a: 'It depends on the video. Phone videos often shrink to a third or less on Balanced, and more with a lower resolution. If a video is already well compressed, the page tells you the result is not smaller.',
      },
      {
        q: 'What does target size do?',
        a: 'It picks the quality for you so the file comes out close to the size you type. Very small targets for long videos look blurry; a lower resolution helps.',
      },
      {
        q: 'Does compressing lower the quality?',
        a: 'Yes, a little: every frame is encoded again with fewer details kept. High keeps it closest to the original, Small makes the smallest file. A lower resolution often looks better than a very small file at full size.',
      },
      {
        q: 'Which formats go in, and which do I get back?',
        a: `${VIDEO_FORMATS} You get MP4 with H.264 video and AAC sound, which plays on phones, computers and in apps. Browsers that can’t write MP4 get WebM instead.`,
      },
      bigVideo('the compressed video'),
      PRIVATE_VIDEO,
      FREE,
    ],
    related: ['trim-video', 'video-to-gif', 'cut-audio', 'compress-image', 'compress-pdf'],
  },

  'cut-audio': {
    slug: 'cut-audio',
    kind: 'media',
    media: 'cut-audio',
    group: 'media',
    name: 'Audio cutter',
    title: 'Audio Cutter Online Free — Cut MP3, WAV, M4A | editor',
    description: 'Cut a part out of a song or recording and save it as MP3, WAV or M4A. Fade in and out, make ringtones. Free, private, in your browser.',
    h1: 'Cut audio online',
    intro: 'Trim songs, voice notes and podcasts, or make a ringtone. Pick the part on the waveform, add a fade, and save it as MP3, WAV or M4A.',
    steps: [
      'Drop an audio file here, or a video to take its sound.',
      'Drag the handles on the waveform and play the part to check it.',
      'Choose a fade in, a fade out and a format.',
      'Select Cut audio to download the part.',
    ],
    benefits: ['See the waveform and listen before you save', 'Fade in and fade out', 'MP3, WAV and M4A output', 'Takes the sound from MP4, MOV and WebM videos too', 'Nothing is uploaded'],
    faq: [
      {
        q: 'Which files can I cut, and what do I get back?',
        a: 'MP3, WAV, M4A, AAC, OGG, Opus and FLAC sound files, and the sound in MP4, MOV and WebM videos. You can save the part as MP3 or WAV in any browser, and as M4A where your browser can write AAC sound.',
      },
      { q: 'How do I make a ringtone?', a: 'Choose a part of up to 30 seconds, add a short fade out, and save it as M4A for iPhone or MP3 for Android.' },
      {
        q: 'Does cutting lower the quality?',
        a: 'WAV keeps every sample exactly. MP3 and M4A are saved at 192 kbps, which sounds the same as the original for nearly all music.',
      },
      {
        q: 'How long a file can I cut, and why is it slow on a phone?',
        a: 'A little under an hour of stereo sound, longer for mono. To cut it, the whole sound is unpacked into your browser’s memory, and longer files would crash the page, so the page tells you when a file is too long. Phones have less memory and do all the work themselves, so long files take longer there.',
      },
      { q: 'Is my audio uploaded anywhere?', a: 'No. The sound is decoded and cut in your browser and never sent to a server.' },
      FREE,
    ],
    related: ['trim-video', 'compress-video', 'video-to-gif', 'screen-recorder'],
  },
};
