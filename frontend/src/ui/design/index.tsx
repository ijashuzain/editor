// The design and color tool pages: palette generator, color picker, CSS gradients,
// contrast checker, font pairs, box shadows and border radius. Loaded lazily from main.tsx, and each tool loads
// its own code. They share the developer tools' controls and styles.

import { Suspense, lazy } from 'react';
import type { ToolPageData } from '../../seo/pages';
import { loadingNote } from '../routes';
import '../dev/dev.css';
import '../web/web.css';
import './design.css';

const PaletteTool = lazy(() => import('./Palette'));
const PickerTool = lazy(() => import('./Picker'));
const GradientTool = lazy(() => import('./Gradient'));
const ContrastTool = lazy(() => import('./Contrast'));
const FontPairTool = lazy(() => import('./FontPairs'));
const ShadowTool = lazy(() => import('./Shadow'));
const RadiusTool = lazy(() => import('./Radius'));

function pick(page: ToolPageData) {
  switch (page.design) {
    case 'palette':
      return <PaletteTool />;
    case 'picker':
      return <PickerTool />;
    case 'gradient':
      return <GradientTool />;
    case 'contrast':
      return <ContrastTool />;
    case 'fonts':
      return <FontPairTool />;
    case 'shadow':
      return <ShadowTool />;
    case 'radius':
      return <RadiusTool />;
    default:
      return null;
  }
}

export default function DesignToolView({ page }: { page: ToolPageData }) {
  return <Suspense fallback={loadingNote}>{pick(page)}</Suspense>;
}
