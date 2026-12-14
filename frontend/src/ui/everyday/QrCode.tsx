// QR code generator page. The code is drawn live as you type; everything stays in
// the browser.

import { useMemo, useState } from 'react';
import { Download, ImagePlus, X } from 'lucide-react';
import { pickFile } from '../../actions';
import { Check, ColorField, Options, Privacy, Range, Row, Seg, TextField, downloadBlob } from '../image/Shell';
import { EMPTY_FIELDS, makeMatrix, payload, qrSvg } from '../../everyday/qr';
import type { Level, QrFields, QrKind, Style } from '../../everyday/qr';
import { toast } from './copy';

const KINDS: { id: QrKind; label: string }[] = [
  { id: 'url', label: 'Link' },
  { id: 'text', label: 'Text' },
  { id: 'wifi', label: 'Wi-Fi' },
  { id: 'email', label: 'Email' },
  { id: 'phone', label: 'Phone' },
  { id: 'sms', label: 'SMS' },
  { id: 'contact', label: 'Contact' },
];

/** Relative brightness of a #rrggbb colour, 0 (black) to 1 (white). */
function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** A logo as a small PNG data URL (at most 400 px), so the SVG stays light. */
async function readLogo(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error('This image can’t be opened here. Try PNG, JPG, WebP or SVG.'));
      img.src = url;
    });
    const k = Math.min(1, 400 / Math.max(img.naturalWidth || 400, img.naturalHeight || 400));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round((img.naturalWidth || 400) * k));
    c.height = Math.max(1, Math.round((img.naturalHeight || 400) * k));
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function svgToPng(svg: string, px: number): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error('Couldn’t draw the QR code as an image.'));
      img.src = url;
    });
    const c = document.createElement('canvas');
    c.width = c.height = px;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, px, px);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
    if (!blob) throw new Error('Couldn’t draw the QR code as an image.');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <Row label={label}>{children}</Row>;
}

export default function QrCodeTool() {
  const [kind, setKind] = useState<QrKind>('url');
  const [f, setF] = useState<QrFields>(EMPTY_FIELDS);
  const [fg, setFg] = useState('#000000');
  const [bg, setBg] = useState('#ffffff');
  const [transparent, setTransparent] = useState(false);
  const [rounded, setRounded] = useState(false);
  const [margin, setMargin] = useState(4);
  const [level, setLevel] = useState<Level>('M');
  const [px, setPx] = useState(1024);
  const [logo, setLogo] = useState<string | undefined>();
  const [logoSize, setLogoSize] = useState(22);

  const set = <K extends keyof QrFields>(k: K) => (v: QrFields[K]) => setF((cur) => ({ ...cur, [k]: v }));
  const text = payload(kind, f);
  // A logo hides part of the code, so it needs the most error correction.
  const effLevel: Level = logo ? 'H' : level;
  const matrix = useMemo(() => (text ? makeMatrix(text, effLevel) : null), [text, effLevel]);
  const style: Style = { fg, bg: transparent ? 'transparent' : bg, margin, rounded, logo, logoSize: logoSize / 100 };
  const svg = matrix ? qrSvg(matrix, style, 320) : '';
  const lowContrast = !transparent && luminance(fg) > luminance(bg) - 0.35;
  const name = `qr-${kind}`;

  const addLogo = async () => {
    const [file] = await pickFile('image/*');
    if (!file) return;
    try {
      setLogo(await readLogo(file));
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  const savePng = async () => {
    if (!matrix) return;
    try {
      downloadBlob(`${name}.png`, await svgToPng(qrSvg(matrix, style, px), px));
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };
  const saveSvg = () => matrix && downloadBlob(`${name}.svg`, new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n', qrSvg(matrix, style, px)], { type: 'image/svg+xml' }));

  return (
    <div className="ev">
      <div className="uc-cats" role="tablist" aria-label="What the code opens">
        {KINDS.map((k) => (
          <button key={k.id} role="tab" aria-selected={kind === k.id} className="uc-cat" onClick={() => setKind(k.id)}>
            {k.label}
          </button>
        ))}
      </div>

      <div className="qr-layout">
        <div className="qr-form">
          <Options>
            {kind === 'url' && (
              <Field label="Website">
                <TextField label="Website address" placeholder="example.com" value={f.url} onChange={set('url')} />
              </Field>
            )}
            {kind === 'text' && (
              <textarea className="text-field qr-area" aria-label="Text" placeholder="Any text" rows={4} value={f.text} onChange={(e) => set('text')(e.target.value)} />
            )}
            {kind === 'wifi' && (
              <>
                <Field label="Network name">
                  <TextField label="Network name (SSID)" value={f.ssid} onChange={set('ssid')} />
                </Field>
                <Field label="Security">
                  <Seg
                    label="Security"
                    value={f.security}
                    onChange={set('security')}
                    options={[
                      { id: 'WPA', label: 'WPA/WPA2/WPA3' },
                      { id: 'WEP', label: 'WEP' },
                      { id: 'nopass', label: 'None' },
                    ]}
                  />
                </Field>
                {f.security !== 'nopass' && (
                  <Field label="Password">
                    <TextField label="Wi-Fi password" value={f.password} onChange={set('password')} />
                  </Field>
                )}
                <Field label="">
                  <Check checked={f.hidden} onChange={set('hidden')}>
                    Hidden network
                  </Check>
                </Field>
              </>
            )}
            {kind === 'email' && (
              <>
                <Field label="To">
                  <TextField label="Email address" placeholder="name@example.com" value={f.email} onChange={set('email')} />
                </Field>
                <Field label="Subject">
                  <TextField label="Subject" value={f.subject} onChange={set('subject')} />
                </Field>
                <Field label="Message">
                  <TextField label="Message" value={f.body} onChange={set('body')} />
                </Field>
              </>
            )}
            {(kind === 'phone' || kind === 'sms') && (
              <Field label="Phone number">
                <TextField label="Phone number" placeholder="+91 98765 43210" value={f.phone} onChange={set('phone')} />
              </Field>
            )}
            {kind === 'sms' && (
              <Field label="Message">
                <TextField label="Message" value={f.message} onChange={set('message')} />
              </Field>
            )}
            {kind === 'contact' && (
              <>
                <Field label="First name">
                  <TextField label="First name" value={f.firstName} onChange={set('firstName')} />
                </Field>
                <Field label="Last name">
                  <TextField label="Last name" value={f.lastName} onChange={set('lastName')} />
                </Field>
                <Field label="Phone">
                  <TextField label="Phone" value={f.contactPhone} onChange={set('contactPhone')} />
                </Field>
                <Field label="Email">
                  <TextField label="Email" value={f.contactEmail} onChange={set('contactEmail')} />
                </Field>
                <Field label="Company">
                  <TextField label="Company" value={f.org} onChange={set('org')} />
                </Field>
                <Field label="Job title">
                  <TextField label="Job title" value={f.title} onChange={set('title')} />
                </Field>
                <Field label="Website">
                  <TextField label="Website" value={f.website} onChange={set('website')} />
                </Field>
                <Field label="Address">
                  <TextField label="Address" value={f.address} onChange={set('address')} />
                </Field>
              </>
            )}
          </Options>

          <Options>
            <Row label="Colours">
              <ColorField label="Code colour" value={fg} onChange={setFg} />
              <ColorField label="Background colour" value={bg} onChange={setBg} />
            </Row>
            <Row label="">
              <Check checked={transparent} onChange={setTransparent}>
                Transparent background
              </Check>
              <Check checked={rounded} onChange={setRounded}>
                Rounded dots
              </Check>
            </Row>
            <Row label="Logo">
              {logo ? (
                <>
                  <img className="qr-logo-thumb" src={logo} alt="" />
                  <Range label="Logo size" min={10} max={30} value={logoSize} onChange={setLogoSize} suffix="%" />
                  <button className="btn icon" aria-label="Remove logo" data-tip="Remove" onClick={() => setLogo(undefined)}>
                    <X size={15} strokeWidth={1.5} />
                  </button>
                </>
              ) : (
                <button className="btn outline" onClick={addLogo}>
                  <ImagePlus size={15} strokeWidth={1.5} /> Add logo
                </button>
              )}
            </Row>
            <Row label="Error correction" hint={logo ? 'Set to the highest level because of the logo.' : 'Higher levels still scan when part of the code is damaged, but make it denser.'}>
              <Seg
                label="Error correction"
                value={effLevel}
                onChange={setLevel}
                options={[
                  { id: 'L', label: 'Low', disabled: !!logo },
                  { id: 'M', label: 'Medium', disabled: !!logo },
                  { id: 'Q', label: 'High', disabled: !!logo },
                  { id: 'H', label: 'Highest' },
                ]}
              />
            </Row>
            <Row label="Border">
              <Range label="Border" min={0} max={8} value={margin} onChange={setMargin} />
            </Row>
            <Row label="PNG size">
              <Seg
                label="PNG size"
                value={px}
                onChange={setPx}
                options={[
                  { id: 512, label: '512 px' },
                  { id: 1024, label: '1024 px' },
                  { id: 2048, label: '2048 px' },
                ]}
              />
            </Row>
          </Options>
        </div>

        <div className="qr-side">
          <div className={`qr-preview${transparent ? ' checker' : ''}`}>
            {svg ? (
              <div className="qr-svg" role="img" aria-label="QR code preview" dangerouslySetInnerHTML={{ __html: svg }} />
            ) : (
              <p className="muted qr-empty">{text ? 'This is too much to fit in one QR code. Make it shorter.' : 'Fill in the details to see your QR code.'}</p>
            )}
          </div>
          {lowContrast && matrix && <p className="note qr-warn">Scanners need a dark code on a light background. Pick a darker code colour.</p>}
          {margin < 2 && matrix && <p className="note qr-warn">Some scanners need a border of at least 2 around the code.</p>}
          <div className="qr-acts">
            <button className="btn primary" disabled={!matrix} onClick={savePng}>
              <Download size={15} strokeWidth={1.75} /> Download PNG
            </button>
            <button className="btn outline" disabled={!matrix} onClick={saveSvg}>
              <Download size={15} strokeWidth={1.5} /> Download SVG
            </button>
          </div>
          {matrix && (
            <p className="note">
              Version {Math.round((matrix.size - 17) / 4)} · {matrix.size} × {matrix.size} modules. Test it with your phone before printing.
            </p>
          )}
        </div>
      </div>
      <Privacy>Your QR code is made in your browser. Nothing you type is sent anywhere, and the code never expires.</Privacy>
    </div>
  );
}
