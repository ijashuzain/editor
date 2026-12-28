// Barcode generator page. JsBarcode (MIT) draws the bars as you type; PNG and SVG
// downloads are made in the browser.

import { useEffect, useMemo, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import { Download } from 'lucide-react';
import { Check, ColorField, Options, Privacy, Range, Row, Seg, TextField, downloadBlob } from '../image/Shell';
import { FORMATS, checkValue, fileName } from '../../everyday/barcode';
import type { BarcodeFormat } from '../../everyday/barcode';
import { toast } from './copy';
import './extras2.css';

export default function BarcodeTool() {
  const [format, setFormat] = useState<BarcodeFormat>('CODE128');
  const [value, setValue] = useState(FORMATS[0].example);
  const [height, setHeight] = useState(80);
  const [barWidth, setBarWidth] = useState(2);
  const [showText, setShowText] = useState(true);
  const [fg, setFg] = useState('#000000');
  const [bg, setBg] = useState('#ffffff');
  const [transparent, setTransparent] = useState(false);
  const [scale, setScale] = useState(3);
  const svgRef = useRef<SVGSVGElement>(null);
  const [drawError, setDrawError] = useState('');

  const info = FORMATS.find((f) => f.id === format)!;
  const checked = useMemo(() => checkValue(format, value), [format, value]);

  const options = (w: number) => ({
    format,
    width: w,
    height,
    displayValue: showText,
    lineColor: fg,
    background: transparent ? 'transparent' : bg,
    margin: 10,
    fontSize: 18,
    font: 'monospace',
  });

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    setDrawError('');
    if (!checked.ok) return;
    try {
      let valid = true;
      JsBarcode(svg, checked.value, { ...options(barWidth), valid: (v: boolean) => (valid = v) });
      if (!valid) setDrawError('This value can’t be drawn in this format.');
    } catch {
      setDrawError('This value can’t be drawn in this format.');
    }
  }); // redraw on every change; it is cheap

  const ready = checked.ok && !drawError;
  const name = checked.ok ? fileName(format, checked.value) : 'barcode';

  const changeFormat = (f: BarcodeFormat) => {
    // Swap the example along with the format, unless something else was typed.
    if (!value.trim() || FORMATS.some((x) => x.example === value)) setValue(FORMATS.find((x) => x.id === f)!.example);
    setFormat(f);
  };

  const saveSvg = () => {
    const svg = svgRef.current;
    if (!svg || !ready) return;
    const copy = svg.cloneNode(true) as SVGSVGElement;
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const text = new XMLSerializer().serializeToString(copy);
    downloadBlob(`${name}.svg`, new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n', text], { type: 'image/svg+xml' }));
  };

  const savePng = async () => {
    if (!ready || !checked.ok) return;
    try {
      const c = document.createElement('canvas');
      JsBarcode(c, checked.value, { ...options(barWidth * scale), height: height * scale, margin: 10 * scale, fontSize: 18 * scale, textMargin: 2 * scale });
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
      if (!blob) throw new Error();
      downloadBlob(`${name}.png`, blob);
    } catch {
      toast('Couldn’t make the PNG. Try the SVG download.', 'error');
    }
  };

  return (
    <div className="ev">
      <div className="uc-cats" role="tablist" aria-label="Barcode type">
        {FORMATS.map((f) => (
          <button key={f.id} role="tab" aria-selected={format === f.id} className="uc-cat" onClick={() => changeFormat(f.id)}>
            {f.label}
          </button>
        ))}
      </div>
      <p className="muted bc-use">{info.use}</p>

      <Options>
        <Row label="Value">
          <TextField label="Barcode value" placeholder={info.example} value={value} onChange={setValue} />
        </Row>
      </Options>

      <div className={`bc-preview${transparent ? ' checker' : ''}`}>
        <svg ref={svgRef} className="bc-svg" role="img" aria-label="Barcode preview" style={{ display: ready ? undefined : 'none' }} />
        {!checked.ok && <p className="bc-msg bad">{checked.error}</p>}
        {checked.ok && drawError && <p className="bc-msg bad">{drawError}</p>}
      </div>
      {checked.ok && checked.note && !drawError && <p className="note bc-note">{checked.note}</p>}

      <div className="qr-acts bc-acts">
        <button className="btn primary" disabled={!ready} onClick={savePng}>
          <Download size={15} strokeWidth={1.75} /> Download PNG
        </button>
        <button className="btn outline" disabled={!ready} onClick={saveSvg}>
          <Download size={15} strokeWidth={1.5} /> Download SVG
        </button>
      </div>

      <Options>
        <Row label="Bar height">
          <Range label="Bar height" min={30} max={200} value={height} onChange={setHeight} suffix=" px" />
        </Row>
        <Row label="Bar width" hint="Thicker bars are easier to scan from further away.">
          <Seg
            label="Bar width"
            value={barWidth}
            onChange={setBarWidth}
            options={[
              { id: 1, label: 'Thin' },
              { id: 2, label: 'Normal' },
              { id: 3, label: 'Wide' },
              { id: 4, label: 'Extra wide' },
            ]}
          />
        </Row>
        <Row label="Colours">
          <ColorField label="Bar colour" value={fg} onChange={setFg} />
          <ColorField label="Background colour" value={bg} onChange={setBg} />
        </Row>
        <Row label="">
          <Check checked={showText} onChange={setShowText}>
            Show the value under the bars
          </Check>
          <Check checked={transparent} onChange={setTransparent}>
            Transparent background
          </Check>
        </Row>
        <Row label="PNG size">
          <Seg
            label="PNG size"
            value={scale}
            onChange={setScale}
            options={[
              { id: 1, label: '1×' },
              { id: 2, label: '2×' },
              { id: 3, label: '3×' },
              { id: 5, label: '5×' },
            ]}
          />
        </Row>
      </Options>
      <p className="note">Scanners need dark bars on a light background. Print a test and scan it before printing many.</p>
      <Privacy>Your barcode is made in your browser. Nothing you type is sent anywhere.</Privacy>
    </div>
  );
}
