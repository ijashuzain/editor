// Everything for the video and audio tool pages. Loaded lazily from main.tsx, so
// other pages never download Mediabunny, gifenc or these styles.

import './media.css';
import type { ToolPageData } from '../../seo/pages';
import { CompressVideo, CutAudio, TrimVideo, VideoToGif } from './tools';

export default function MediaToolView({ page }: { page: ToolPageData }) {
  switch (page.media) {
    case 'trim':
      return <TrimVideo />;
    case 'compress':
      return <CompressVideo />;
    case 'gif':
      return <VideoToGif />;
    case 'cut-audio':
      return <CutAudio />;
    default:
      return null;
  }
}
