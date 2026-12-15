// Text to favicon: letters or an emoji on a colored shape, in every size a site
// needs. Drawn on a canvas in this browser; nothing is uploaded.

import { useEffect, useState } from 'react';
import { Download, Globe, X } from 'lucide-react';
import { DEFAULT_ICON, FAVICON_HEAD, drawTextIcon, faviconZip, iconText } from '../../web/favicon';
import type { IconFont, IconShape, TextIcon } from '../../web/favicon';
import { saveBytes } from '../../actions';
import { Bar, Check, CopyButton, Pane, Seg, toast } from '../dev/parts';

const PRESETS: { color: string; background: string }[] = [
  { color: '#ffffff', background: '#2383e2' },
  { color: '#ffffff', background: '#37352f' },
  { color: '#ffffff', background: '#0f7b6c' },
  { color: '#ffffff', background: '#e03e3e' },
  { color: '#ffffff', background: '#9065b0' },
  { color: '#37352f', background: '#fbe7a1' },
  { color: '#2383e2', background: '#e7f0fb' },
];

/** The icon as a picture address, or '' where the browser can't draw (as in tests). */
function iconUrl(icon: TextIcon, size: number): string {
  try {
    const c = drawTextIcon(icon, size);
    return c.getContext('2d') ? c.toDataURL('image/png') : '';
  } catch {
    return '';
  }
}

function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="web-color-pick">
      <input type="color" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
      <span>{label}</span>
    </label>
  );
}

export default function TextFaviconTool() {
  const [icon, setIcon] = useState<TextIcon>({ ...DEFAULT_ICON });
  const [siteName, setSiteName] = useState('');
  const [busy, setBusy] = useState(false);
  const [previews, setPreviews] = useState<Record<number, string>>({});
  const set = <K extends keyof TextIcon>(k: K) => (v: TextIcon[K]) => setIcon((cur) => ({ ...cur, [k]: v }));

  // Redraw after the page's fonts are ready, so the preview uses the same font as the download.
  useEffect(() => {
    let live = true;
    const draw = () => live && setPreviews({ 128: iconUrl(icon, 256), 32: iconUrl(icon, 32), 16: iconUrl(icon, 16) });
    draw();
    void document.fonts?.ready.then(draw);
    return () => {
      live = false;
    };
  }, [icon]);

  const download = async () => {
    setBusy(true);
    try {
      saveBytes('favicon.zip', await faviconZip(icon, siteName), 'application/zip');
    } catch (e) {
      toast(`Couldn’t make the icons. ${(e as Error).message}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  const shown = iconText(icon.text);

  return (
    <div className="dev web">
      <div className="fav-top">
        <div className="fav-big checker" aria-label="Icon preview" role="img">
          {previews[128] && <img src={previews[128]} width={128} height={128} alt="" />}
        </div>
        <div className="fav-side">
          <div className="web-field">
            <div className="web-field-head">
              <label htmlFor="fav-text">Letters or emoji</label>
              <span className="spacer" />
              <span className="web-count">Up to 3</span>
            </div>
            <input
              id="fav-text"
              className="dev-field fav-text"
              value={icon.text}
              maxLength={24}
              placeholder="A, Ab or 🚀"
              onChange={(e) => set('text')(e.target.value)}
            />
          </div>
          <div className="fav-sizes">
            {[32, 16].map((s) => (
              <figure key={s}>
                <div className="fav-px checker">{previews[s] && <img src={previews[s]} width={s} height={s} alt="" />}</div>
                <figcaption className="muted">{s} px</figcaption>
              </figure>
            ))}
            <figure className="fav-tab-wrap">
              <div className="fav-tab" aria-hidden>
                {previews[16] ? <img src={previews[16]} width={16} height={16} alt="" /> : <Globe size={14} />}
                <span>{siteName.trim() || 'My site'}</span>
                <X size={12} />
              </div>
              <figcaption className="muted">In a browser tab</figcaption>
            </figure>
          </div>
        </div>
      </div>

      <div className="dev-card">
        <Bar>
          <Seg
            label="Shape"
            value={icon.shape}
            onChange={(v: IconShape) => set('shape')(v)}
            options={[
              { id: 'rounded', label: 'Rounded' },
              { id: 'square', label: 'Square' },
              { id: 'circle', label: 'Circle' },
              { id: 'none', label: 'No background' },
            ]}
          />
        </Bar>
        <Bar>
          <Seg
            label="Font"
            value={icon.font}
            onChange={(v: IconFont) => set('font')(v)}
            options={[
              { id: 'sans', label: 'Sans' },
              { id: 'serif', label: 'Serif' },
              { id: 'mono', label: 'Mono' },
              { id: 'rounded', label: 'Rounded' },
            ]}
          />
          <Check checked={icon.bold} onChange={set('bold')}>
            Bold
          </Check>
          <label className="dev-num web-range">
            Size
            <input type="range" min={40} max={100} step={2} value={icon.scale} aria-label="Text size" onChange={(e) => set('scale')(Number(e.target.value))} />
          </label>
        </Bar>
        <Bar>
          <ColorInput label="Text" value={icon.color} onChange={set('color')} />
          {icon.shape !== 'none' && <ColorInput label="Background" value={icon.background} onChange={set('background')} />}
          <span className="fav-presets" role="group" aria-label="Color pairs">
            {PRESETS.map((p) => (
              <button
                key={p.background}
                className="fav-preset"
                aria-label={`Use ${p.color} on ${p.background}`}
                style={{ background: p.background, color: p.color }}
                onClick={() => setIcon((cur) => ({ ...cur, ...p, shape: cur.shape === 'none' ? 'rounded' : cur.shape }))}
              >
                {shown.charAt(0) || 'A'}
              </button>
            ))}
          </span>
        </Bar>
        <div className="web-field">
          <div className="web-field-head">
            <label htmlFor="fav-name">Site name</label>
          </div>
          <input id="fav-name" className="dev-field" placeholder="My site" value={siteName} onChange={(e) => setSiteName(e.target.value)} />
          <p className="web-hint muted">Used in site.webmanifest, for when someone adds your site to a phone’s home screen.</p>
        </div>
      </div>

      <div className="tool-actions centered">
        <button className="btn primary big" disabled={busy || !shown} onClick={download}>
          {busy ? <span className="spin" /> : <Download size={16} strokeWidth={1.75} />} Download favicon package
        </button>
      </div>
      <p className="web-hint muted centered">
        favicon.ico (16, 32 and 48), PNGs from 16 to 512 pixels, the Apple touch icon and site.webmanifest, in one zip.
      </p>

      <Pane label="Then add these lines to your page’s <head>" value={FAVICON_HEAD} readOnly rows={6} actions={<CopyButton text={FAVICON_HEAD} />} />
      <p className="web-hint muted">
        Have a logo instead? Use the <a href="/favicon-generator">favicon generator</a>.
      </p>
    </div>
  );
}
