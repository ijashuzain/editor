// Everything for the image tool pages. Loaded lazily from main.tsx, so the PDF
// pages never download this code or its styles.

import './image.css';
import type { ToolPageData } from '../../seo/pages';
import { CompressImage, ConvertImage, RemoveMetadata, ResizeImage, RotateImage } from './tools/basic';
import { AdjustImage, BlurImage, CropImage, MemeMaker, RoundImage, WatermarkImage } from './tools/edit';
import { ImageToAscii, SvgOptimizer } from './tools/svgascii';
import { CollageMaker, ColorPicker, FaviconGenerator, ImagesToPdf, RemoveBackground, SplitImage } from './tools/make';

export default function ImageToolView({ page }: { page: ToolPageData }) {
  switch (page.image) {
    case 'resize':
      return <ResizeImage />;
    case 'crop':
      return <CropImage />;
    case 'compress':
      return <CompressImage />;
    case 'convert':
      return <ConvertImage key={page.slug} to={page.convertTo} />;
    case 'rotate':
      return <RotateImage />;
    case 'remove-bg':
      return <RemoveBackground />;
    case 'watermark':
      return <WatermarkImage />;
    case 'blur':
      return <BlurImage />;
    case 'adjust':
      return <AdjustImage />;
    case 'metadata':
      return <RemoveMetadata />;
    case 'to-pdf':
      return <ImagesToPdf />;
    case 'round':
      return <RoundImage />;
    case 'color-picker':
      return <ColorPicker />;
    case 'favicon':
      return <FaviconGenerator />;
    case 'meme':
      return <MemeMaker />;
    case 'collage':
      return <CollageMaker />;
    case 'split':
      return <SplitImage />;
    case 'svg-optimize':
      return <SvgOptimizer />;
    case 'ascii':
      return <ImageToAscii />;
    default:
      return null;
  }
}
