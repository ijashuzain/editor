// QR code scanner page: reads a QR code from a picture or screenshot (pick, drop
// or paste). The picture is read in this tab and never uploaded. What the code
// holds is shown first; links open only when the visitor chooses to.

import { useEffect, useRef, useState } from 'react';
import { ExternalLink, RotateCcw } from 'lucide-react';
import { DropZone } from '../Tools';
import { Privacy } from '../image/Shell';
import { CopyButton } from '../dev/parts';
import { decodePixels, decodeSizes, describe } from '../../everyday/qrscan';
import type { Scanned } from '../../everyday/qrscan';
import './extras2.css';

const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif,.png,.jpg,.jpeg,.webp,.gif,.bmp,.avif';

async function loadImage(file: Blob): Promise<{ img: HTMLImageElement; url: string }> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  await new Promise<void>((res, rej) => {
    img.onload = () => res();
    img.onerror = () => rej(new Error('This picture can’t be opened here. Try a PNG, JPG or WebP screenshot.'));
    img.src = url;
  });
  return { img, url };
}

/** Try the picture at a few sizes until a QR code is found. */
function scan(img: HTMLImageElement): string | null {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) return null;
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  for (const size of decodeSizes(w, h)) {
    const k = size / Math.max(w, h);
    c.width = Math.max(1, Math.round(w * k));
    c.height = Math.max(1, Math.round(h * k));
    ctx.fillStyle = '#ffffff'; // transparent PNGs read as black otherwise
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const found = decodePixels(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
    if (found !== null) return found;
  }
  return null;
}

type State = { stage: 'idle' } | { stage: 'busy' } | { stage: 'none'; preview: string } | { stage: 'found'; preview: string; raw: string; info: Scanned } | { stage: 'error'; message: string };

export default function QrScanner() {
  const [state, setState] = useState<State>({ stage: 'idle' });
  const preview = useRef<string | null>(null);

  const release = () => {
    if (preview.current) URL.revokeObjectURL(preview.current);
    preview.current = null;
  };
  useEffect(() => release, []);

  const read = async (file: Blob | undefined) => {
    if (!file) return;
    if (file.type && !file.type.startsWith('image/')) {
      setState({ stage: 'error', message: 'That isn’t a picture. Choose a PNG, JPG or WebP image or screenshot.' });
      return;
    }
    release();
    setState({ stage: 'busy' });
    try {
      const { img, url } = await loadImage(file);
      preview.current = url;
      const raw = scan(img);
      setState(raw === null ? { stage: 'none', preview: url } : { stage: 'found', preview: url, raw, info: describe(raw) });
    } catch (e) {
      setState({ stage: 'error', message: (e as Error).message });
    }
  };

  // Paste a screenshot anywhere on the page.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.kind === 'file' && i.type.startsWith('image/'));
      if (!item) return;
      e.preventDefault();
      void read(item.getAsFile() ?? undefined);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  const reset = () => {
    release();
    setState({ stage: 'idle' });
  };

  return (
    <div className="ev">
      {(state.stage === 'idle' || state.stage === 'error') && (
        <>
          <DropZone multiple={false} label="Drop a picture with a QR code" accept={ACCEPT} hint="or click to choose · you can also paste a screenshot (Ctrl+V)" onFiles={(f) => read(f[0])} />
          {state.stage === 'error' && <p className="bc-msg bad qs-msg">{state.message}</p>}
        </>
      )}
      {state.stage === 'busy' && (
        <p className="busy tool-note">
          <span className="spin" /> Reading…
        </p>
      )}

      {(state.stage === 'none' || state.stage === 'found') && (
        <div className="qs-layout">
          <img className="qs-thumb" src={state.preview} alt="The picture you chose" />
          <div className="qs-result" role="status">
            {state.stage === 'none' ? (
              <>
                <p className="qs-kind">No QR code found</p>
                <p className="muted qs-tip">Crop the picture closer to the code, or use a sharper, straighter photo. The whole code needs to be in the picture, with its light border.</p>
              </>
            ) : (
              <>
                <p className="qs-kind">{state.info.label}</p>
                <dl className="qs-fields">
                  {state.info.fields.map(([k, v], i) => (
                    <div key={i} className="qs-field">
                      <dt>{k}</dt>
                      <dd className={k === 'Text' || k === 'Address' ? 'mono' : undefined}>{v || <span className="muted">(empty)</span>}</dd>
                    </div>
                  ))}
                </dl>
                <div className="qr-acts qs-acts">
                  {state.info.href && (
                    <a className="btn primary" href={state.info.href} target="_blank" rel="noopener noreferrer nofollow">
                      <ExternalLink size={15} strokeWidth={1.75} /> {state.info.kind === 'url' || state.info.kind === 'geo' ? 'Open' : state.info.kind === 'email' ? 'Write email' : state.info.kind === 'sms' ? 'Send text' : 'Call'}
                    </a>
                  )}
                  <CopyButton text={state.raw} label={state.info.kind === 'url' ? 'Copy link' : 'Copy text'} />
                  {state.info.kind === 'wifi' && state.info.fields.find(([k]) => k === 'Password') && (
                    <CopyButton text={state.info.fields.find(([k]) => k === 'Password')![1]} label="Copy password" />
                  )}
                </div>
                {state.info.kind === 'url' && <p className="note qs-tip">Check the address before you open it. QR codes on posters and parcels can lead to fake sites.</p>}
                {state.info.kind !== 'text' && (
                  <details className="qs-raw">
                    <summary>Exactly what the code holds</summary>
                    <pre className="mono">{state.raw}</pre>
                  </details>
                )}
              </>
            )}
            <button className="btn outline qs-again" onClick={reset}>
              <RotateCcw size={15} strokeWidth={1.5} /> Scan another
            </button>
          </div>
        </div>
      )}
      <Privacy>Your picture is read in your browser and never uploaded. Nothing in the code is opened unless you choose to.</Privacy>
    </div>
  );
}
