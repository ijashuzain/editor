// Signature maker page: draw a signature with a mouse, finger or pen
// (signature_pad, MIT), or type it in a handwriting font, then download it as a
// transparent PNG (or SVG for drawn ones), cropped to the ink.

import { useEffect, useRef, useState } from 'react';
import SignaturePad from 'signature_pad';
import type { PointGroup } from 'signature_pad';
import { Download, Eraser, Undo2 } from 'lucide-react';
import { Options, Privacy, Range, Row, Seg, TextField, downloadBlob } from '../image/Shell';
import { INKS, SIGNATURE_FONTS, cropSvg, inkBounds, pad, pointBounds } from '../../everyday/signature';
import { toast } from './copy';
import './extras2.css';

type Mode = 'draw' | 'type';
const HEIGHT = 240;

let fontsReady: Promise<void> | null = null;
function loadFonts(): Promise<void> {
  if (!fontsReady) {
    fontsReady = new Promise((resolve) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?${SIGNATURE_FONTS.map((f) => `family=${f.replace(/ /g, '+')}${f === 'Great Vibes' || f === 'Homemade Apple' ? '' : ':wght@600'}`).join('&')}&display=swap`;
      link.onload = () => resolve();
      link.onerror = () => resolve();
      document.head.appendChild(link);
    });
  }
  return fontsReady;
}

/** Crop a canvas to its ink, with a small margin, as a PNG blob. */
async function croppedPng(c: HTMLCanvasElement, margin: number): Promise<Blob | null> {
  const ctx = c.getContext('2d')!;
  const box = inkBounds(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
  if (!box) return null;
  const b = pad(box, margin, c.width, c.height);
  const out = document.createElement('canvas');
  out.width = b.w;
  out.height = b.h;
  out.getContext('2d')!.drawImage(c, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
  return new Promise((r) => out.toBlob(r, 'image/png'));
}

const penWidths = (thickness: number) => ({ minWidth: thickness * 0.35, maxWidth: thickness });

export default function SignatureMaker() {
  const [mode, setMode] = useState<Mode>('draw');
  const [ink, setInk] = useState<string>(INKS[0].id);
  const [thickness, setThickness] = useState(3);
  const [scale, setScale] = useState(3);
  const [strokes, setStrokes] = useState(0);
  const [name, setName] = useState('');
  const [font, setFont] = useState<string>(SIGNATURE_FONTS[0]);
  const [fontsLoaded, setFontsLoaded] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const typeRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<SignaturePad | null>(null);

  // Set up the drawing pad, and keep the drawing when the window is resized.
  useEffect(() => {
    if (mode !== 'draw') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const sp = new SignaturePad(canvas, { penColor: ink, ...penWidths(thickness), throttle: 8 });
    padRef.current = sp;
    const fit = () => {
      const data = sp.toData();
      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      const w = canvas.offsetWidth || 600;
      canvas.width = w * ratio;
      canvas.height = HEIGHT * ratio;
      canvas.getContext('2d')!.scale(ratio, ratio);
      sp.clear();
      sp.fromData(data);
    };
    fit();
    const count = () => setStrokes(sp.toData().length);
    sp.addEventListener('endStroke', count);
    window.addEventListener('resize', fit);
    return () => {
      window.removeEventListener('resize', fit);
      sp.removeEventListener('endStroke', count);
      sp.off();
      padRef.current = null;
    };
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  // New strokes use the chosen ink and thickness; earlier ones keep theirs.
  useEffect(() => {
    const sp = padRef.current;
    if (!sp) return;
    sp.penColor = ink;
    Object.assign(sp, penWidths(thickness));
  }, [ink, thickness, mode]);

  useEffect(() => {
    if (mode !== 'type') return;
    let live = true;
    void loadFonts().then(() => Promise.all(SIGNATURE_FONTS.map((f) => document.fonts?.load(`64px "${f}"`).catch(() => [])))).then(() => live && setFontsLoaded(true));
    return () => {
      live = false;
    };
  }, [mode]);

  // Draw the typed signature on its canvas.
  useEffect(() => {
    if (mode !== 'type') return;
    const c = typeRef.current;
    if (!c) return;
    const w = c.offsetWidth || 600;
    c.width = w;
    c.height = HEIGHT;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, w, HEIGHT);
    if (!name.trim()) return;
    let size = 84;
    ctx.font = `${size}px "${font}"`;
    while (size > 24 && ctx.measureText(name).width > w - 40) {
      size -= 4;
      ctx.font = `${size}px "${font}"`;
    }
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, w / 2, HEIGHT / 2);
  }, [mode, name, font, ink, fontsLoaded]);

  const clear = () => {
    padRef.current?.clear();
    setStrokes(0);
  };
  const undo = () => {
    const sp = padRef.current;
    if (!sp) return;
    const data = sp.toData();
    data.pop();
    sp.fromData(data);
    setStrokes(data.length);
  };

  const hasInk = mode === 'draw' ? strokes > 0 : !!name.trim();
  const base = mode === 'type' && name.trim() ? `signature-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'typed'}` : 'signature';

  const savePng = async () => {
    try {
      let blob: Blob | null = null;
      if (mode === 'draw') {
        const sp = padRef.current;
        const src = canvasRef.current;
        if (!sp || !src) return;
        // Redraw the strokes on a bigger canvas so the PNG stays sharp.
        const c = document.createElement('canvas');
        const w = src.offsetWidth || 600;
        c.width = w * scale;
        c.height = HEIGHT * scale;
        const big = new SignaturePad(c, { penColor: ink, ...penWidths(thickness) });
        c.getContext('2d')!.scale(scale, scale);
        big.fromData(sp.toData() as PointGroup[]);
        big.off();
        blob = await croppedPng(c, 4 * scale);
      } else {
        const src = typeRef.current;
        if (!src) return;
        const c = document.createElement('canvas');
        c.width = src.width * scale;
        c.height = src.height * scale;
        const ctx = c.getContext('2d')!;
        // Draw the text again at the bigger size rather than stretching the preview.
        ctx.scale(scale, scale);
        const sctx = src.getContext('2d')!;
        ctx.font = sctx.font;
        ctx.fillStyle = ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(name, src.width / 2, src.height / 2);
        blob = await croppedPng(c, 4 * scale);
      }
      if (!blob) {
        toast('There is nothing to download yet.', 'info');
        return;
      }
      downloadBlob(`${base}.png`, blob);
    } catch {
      toast('Couldn’t make the PNG.', 'error');
    }
  };

  const saveSvg = () => {
    const sp = padRef.current;
    if (!sp) return;
    const data = sp.toData();
    const box = pointBounds(data, Math.max(...data.map((g) => g.maxWidth), thickness));
    if (!box) return;
    const svg = cropSvg(sp.toSVG({ includeBackgroundColor: false }), box);
    downloadBlob(`${base}.svg`, new Blob([svg], { type: 'image/svg+xml' }));
  };

  return (
    <div className="ev sg">
      <div className="uc-cats" role="tablist" aria-label="How to make the signature">
        <button role="tab" aria-selected={mode === 'draw'} className="uc-cat" onClick={() => setMode('draw')}>
          Draw
        </button>
        <button role="tab" aria-selected={mode === 'type'} className="uc-cat" onClick={() => setMode('type')}>
          Type
        </button>
      </div>

      {mode === 'type' && (
        <Options>
          <Row label="Your name">
            <TextField label="Your name" placeholder="Type your name" value={name} onChange={setName} />
          </Row>
          <Row label="Style">
            <div className="sg-fonts" role="radiogroup" aria-label="Handwriting style">
              {SIGNATURE_FONTS.map((f) => (
                <button key={f} role="radio" aria-checked={font === f} className="sg-font" style={{ fontFamily: `"${f}", cursive` }} onClick={() => setFont(f)}>
                  {name.trim() || 'Signature'}
                </button>
              ))}
            </div>
          </Row>
        </Options>
      )}

      <div className="sg-board checker">
        {mode === 'draw' ? (
          <canvas ref={canvasRef} className="sg-canvas" aria-label="Signature drawing area. Draw with your mouse, finger or pen." />
        ) : (
          <canvas ref={typeRef} className="sg-canvas sg-typed" aria-label="Your typed signature" />
        )}
        {mode === 'draw' && strokes === 0 && <p className="sg-hint muted">Sign here with your mouse, finger or pen</p>}
        <div className="sg-line" aria-hidden />
      </div>

      <div className="sg-bar">
        <Seg label="Ink colour" value={ink} onChange={setInk} options={INKS.map((i) => ({ id: i.id, label: i.label }))} />
        {mode === 'draw' && (
          <>
            <span className="spacer" />
            <button className="btn outline" disabled={!strokes} onClick={undo}>
              <Undo2 size={15} strokeWidth={1.5} /> Undo
            </button>
            <button className="btn outline" disabled={!strokes} onClick={clear}>
              <Eraser size={15} strokeWidth={1.5} /> Clear
            </button>
          </>
        )}
      </div>

      <Options>
        {mode === 'draw' && (
          <Row label="Pen thickness" hint="Applies to the next strokes you draw.">
            <Range label="Pen thickness" min={1} max={8} step={0.5} value={thickness} onChange={setThickness} />
          </Row>
        )}
        <Row label="PNG size">
          <Seg
            label="PNG size"
            value={scale}
            onChange={setScale}
            options={[
              { id: 1, label: 'Small' },
              { id: 2, label: 'Medium' },
              { id: 3, label: 'Large' },
              { id: 4, label: 'Extra large' },
            ]}
          />
        </Row>
      </Options>

      <div className="qr-acts sg-acts">
        <button className="btn primary" disabled={!hasInk} onClick={savePng}>
          <Download size={15} strokeWidth={1.75} /> Download PNG
        </button>
        {mode === 'draw' && (
          <button className="btn outline" disabled={!hasInk} onClick={saveSvg}>
            <Download size={15} strokeWidth={1.5} /> Download SVG
          </button>
        )}
      </div>
      <p className="note">The download has a transparent background and is cropped to your signature, ready to place on a document.</p>
      <Privacy>Your signature is made in your browser and never uploaded or saved by this site.</Privacy>
    </div>
  );
}
