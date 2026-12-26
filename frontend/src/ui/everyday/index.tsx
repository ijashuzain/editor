// The everyday tool pages. Loaded lazily from main.tsx, and each tool loads its
// own code, so the QR page never downloads the mind map and so on.

import { Suspense, lazy } from 'react';
import type { ToolPageData } from '../../seo/pages';
import { loadingNote } from '../routes';
import './everyday.css';

const QrCodeTool = lazy(() => import('./QrCode'));
const UnitConverter = lazy(() => import('./UnitConverter'));
const MindMapTool = lazy(() => import('./mindmap'));
const PomodoroTimer = lazy(() => import('./Pomodoro'));
const PasswordGenerator = lazy(() => import('./Password'));
const Countdown = lazy(() => import('./Countdown'));
const Stopwatch = lazy(() => import('./Stopwatch'));
const Wheel = lazy(() => import('./Wheel'));
const WorldClock = lazy(() => import('./WorldClock'));
const ScreenRecorder = lazy(() => import('./ScreenRecorder'));
const RomanTool = lazy(() => import('./Roman'));

function pick(page: ToolPageData) {
  switch (page.everyday) {
    case 'qr':
      return <QrCodeTool />;
    case 'units':
      return <UnitConverter />;
    case 'mindmap':
      return <MindMapTool />;
    case 'pomodoro':
      return <PomodoroTimer />;
    case 'password':
      return <PasswordGenerator />;
    case 'countdown':
      return <Countdown />;
    case 'stopwatch':
      return <Stopwatch />;
    case 'wheel':
      return <Wheel />;
    case 'worldclock':
      return <WorldClock />;
    case 'recorder':
      return <ScreenRecorder />;
    case 'roman':
      return <RomanTool />;
    default:
      return null;
  }
}

export default function EverydayToolView({ page }: { page: ToolPageData }) {
  return <Suspense fallback={loadingNote}>{pick(page)}</Suspense>;
}
