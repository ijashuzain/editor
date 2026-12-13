// Everything for the PDF page tools (split, rotate, reorder, PDF to image, page
// numbers, watermark). Loaded lazily from main.tsx, so other pages never download it.

import './pdftools.css';
import type { ToolPageData } from '../../seo/pages';
import { PageNumbers, PdfToImage, ReorderPdf, RotatePdf, SplitPdf, WatermarkPdf } from './tools';

export default function PdfToolView({ page }: { page: ToolPageData }) {
  switch (page.pdfTool) {
    case 'split':
      return <SplitPdf />;
    case 'rotate':
      return <RotatePdf />;
    case 'reorder':
      return <ReorderPdf />;
    case 'to-image':
      return <PdfToImage key={page.slug} format={page.imageFormat} />;
    case 'page-numbers':
      return <PageNumbers />;
    case 'watermark':
      return <WatermarkPdf />;
    default:
      return null;
  }
}
