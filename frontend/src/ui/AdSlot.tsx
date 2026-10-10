import { useEffect, useRef } from 'react';

// Google AdSense. Ads appear only where an AdSlot is rendered (the download-ready
// panel and the Merge/Compress results), never inside the editor while people work,
// and never in front of a download. A slot with no id renders nothing, so ads stay
// off until AdSense approves the site and an ad unit's id is set here.
export const ADSENSE_CLIENT = 'ca-pub-7553881745431311';

export const AD_SLOTS = {
  /** "Download panel" display unit, shown when a PDF is ready and on tool results. */
  download: (import.meta.env.VITE_AD_SLOT_DOWNLOAD as string | undefined) ?? '',
};

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

let scriptAdded = false;

function loadAdSense() {
  if (scriptAdded) return;
  scriptAdded = true;
  const s = document.createElement('script');
  s.async = true;
  s.crossOrigin = 'anonymous';
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;
  document.head.appendChild(s);
}

/** A responsive AdSense unit. Renders nothing until its slot id is configured. */
export function AdSlot({ slot, className }: { slot: string; className?: string }) {
  const ins = useRef<HTMLModElement>(null);

  useEffect(() => {
    if (!slot || !ins.current || ins.current.dataset.adsbygoogleStatus) return;
    loadAdSense();
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Blocked by an ad blocker or not loaded yet: the space simply stays empty.
    }
  }, [slot]);

  if (!slot) return null;
  return (
    <div className={`ad-slot${className ? ` ${className}` : ''}`} aria-label="Advertisement">
      <span className="ad-label">Advertisement</span>
      <ins
        ref={ins}
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
