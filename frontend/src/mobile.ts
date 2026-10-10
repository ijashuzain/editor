import { useSyncExternalStore } from 'react';

// Mobile viewport handling.
//
// When the on-screen keyboard opens, iOS Safari shrinks only the *visual* viewport
// and may scroll it, so anything fixed to the bottom of the layout ends up under
// the keyboard. We mirror the visual viewport into CSS variables (--vvh height,
// --vvt top offset) so the editor, its bottom bars and dialogs can size themselves
// to what is actually visible. Android Chrome resizes the layout itself
// (interactive-widget=resizes-content in index.html); the variables then simply
// match the window.

export const isTouch = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
export const isNarrow = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches;

export function installViewportVars() {
  const root = document.documentElement;
  const vv = window.visualViewport;
  let frame = 0;
  const update = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const height = vv ? vv.height : window.innerHeight;
      const top = vv ? vv.offsetTop : 0;
      root.style.setProperty('--vvh', `${Math.round(height)}px`);
      root.style.setProperty('--vvt', `${Math.round(top)}px`);
      // Treat a large drop in visible height as the keyboard being open.
      root.classList.toggle('kb-open', window.innerHeight - height - top > 120);
    });
  };
  // iOS sometimes reports the size mid-animation and sends no final event when the keyboard
  // opens or closes, so measure again once it has settled.
  const settle = () => {
    update();
    for (const ms of [120, 350, 700]) setTimeout(update, ms);
  };
  vv?.addEventListener('resize', settle);
  vv?.addEventListener('scroll', update);
  window.addEventListener('resize', settle);
  document.addEventListener('focusin', settle);
  document.addEventListener('focusout', settle);
  update();
}

/** Live match for a media query, e.g. useMedia('(max-width: 760px)'). */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export const useNarrow = () => useMedia('(max-width: 760px)');

/**
 * While the editor is open, stop the browser zooming the whole page: iOS zooms into
 * any focused text under 16px (PDF text usually is), and a native pinch would scale
 * the toolbars too. The editor has its own pinch zoom for the pages.
 */
export function lockPageZoom(on: boolean) {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (meta) {
    const base = meta.content.replace(/,\s*maximum-scale=[^,]*/g, '');
    meta.content = on ? `${base}, maximum-scale=1` : base;
  }
  if (on) document.addEventListener('gesturestart', stopGesture, { passive: false });
  else document.removeEventListener('gesturestart', stopGesture);
}

// Safari-only gesture events: cancel the native pinch so the page itself never scales.
const stopGesture = (e: Event) => e.preventDefault();
