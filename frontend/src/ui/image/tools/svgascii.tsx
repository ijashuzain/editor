// SVG optimizer and image to ASCII art.

import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { Copy, Download, FileDown, Plus, X } from 'lucide-react';
import { pickFile } from '../../../actions';
import { useEditor } from '../../../store';
import { DropZone } from '../../Tools';
import { Check, FileList, Options, Privacy, Range, Row, Seg, downloadBlob, downloadZip } from '../Shell';
import { useSingle } from './edit';
import { canvas2d, drawScaled, fmtSize, isHeic, toBlob } from '../../../image/io';
import { DEFAULT_COLS, MAX_COLS, MIN_COLS, asciiHtml, gridSize, toAscii } from '../../../image/ascii';
import type { AsciiArt, Charset } from '../../../image/ascii';
import { PRECISIONS, SVG_DEFAULTS, optimizeSvg } from '../../../image/svg';
import type { SvgOptions, SvgResult } from '../../../image/svg';

/* ---------- SVG optimizer ---------- */

const SVG_ACCEPT = '.svg,image/svg+xml';
const PASTED = 'pasted';

interface SvgItem {
  id: string;
  name: string;
  text: string;
}
interface SvgDone {
  item: SvgItem;
  result?: SvgResult;
  error?: string;
}

const svgBlob = (text: string) => new Blob([text], { type: 'image/svg+xml' });
const pct = (r: SvgResult) => Math.round((1 - r.after / r.before) * 100);

/** Shows an SVG as a picture (an <img>, so nothing in it runs). */
function SvgPicture({ text, label }: { text: string; label: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const u = URL.createObjectURL(svgBlob(text));
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [text]);
  return (
    <figure className="svg-side">
      <div className="img-stage checker">{url && <img src={url} alt={label} />}</div>
      <figcaption className="muted">{label}</figcaption>
    </figure>
  );
}

export function SvgOptimizer() {
  const toast = useEditor((s) => s.toast);
  const [files, setFiles] = useState<SvgItem[]>([]);
  const [pasted, setPasted] = useState('');
  const [opts, setOpts] = useState<SvgOptions>(SVG_DEFAULTS);
  const [done, setDone] = useState<SvgDone[]>([]);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<string | null>(null);

  const items = useMemo<SvgItem[]>(() => (pasted.trim() ? [{ id: PASTED, name: 'pasted.svg', text: pasted }, ...files] : files), [files, pasted]);
  const set = <K extends keyof SvgOptions>(k: K) => (v: SvgOptions[K]) => setOpts((o) => ({ ...o, [k]: v }));

  const add = async (list: File[]) => {
    const svgs = list.filter((f) => f.type === 'image/svg+xml' || /\.svg$/i.test(f.name));
    if (svgs.length < list.length) toast('Only SVG files can be optimized here.', 'error');
    const read = await Promise.all(svgs.map(async (f, i) => ({ id: `${Date.now()}-${i}-${f.name}`, name: f.name, text: await f.text() })));
    setFiles((cur) => [...cur, ...read]);
  };

  useEffect(() => {
    if (!items.length) {
      setDone([]);
      return;
    }
    let alive = true;
    const t = setTimeout(async () => {
      setBusy(true);
      const out: SvgDone[] = [];
      for (const item of items) {
        try {
          out.push({ item, result: await optimizeSvg(item.text, opts) });
        } catch (e) {
          out.push({ item, error: (e as Error).message });
        }
        if (!alive) return;
      }
      setDone(out);
      setBusy(false);
    }, 200);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [items, opts]);

  const ok = done.filter((d) => d.result);
  const current = done.find((d) => d.item.id === shown && d.result) ?? ok[0];
  const before = ok.reduce((n, d) => n + d.result!.before, 0);
  const after = ok.reduce((n, d) => n + d.result!.after, 0);
  const copy = (text: string) => navigator.clipboard.writeText(text).then(() => toast('Copied.', 'ok'));
  const save = (d: SvgDone) => downloadBlob(d.item.name, svgBlob(d.result!.output));
  const reset = () => {
    setFiles([]);
    setPasted('');
    setShown(null);
  };

  return (
    <>
      {!files.length && <DropZone multiple label="Drop SVG files to optimize" accept={SVG_ACCEPT} hint="or click to choose · one or many .svg files" onFiles={add} />}
      {!files.length && (
        <textarea
          className="text-field svg-paste mono"
          aria-label="SVG code"
          placeholder="Or paste SVG code here"
          rows={pasted ? 6 : 3}
          spellCheck={false}
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
        />
      )}
      {items.length > 0 && (
        <>
          <Options>
            <Row label="Decimals" hint="Fewer decimals make smaller files. 3 is safe for most icons and logos.">
              <Seg label="Decimals" value={opts.precision} onChange={set('precision')} options={PRECISIONS.map((p) => ({ id: p, label: String(p) }))} />
            </Row>
            <Row label="Options">
              <div className="svg-checks">
                <Check checked={opts.multipass} onChange={set('multipass')}>
                  Several passes
                </Check>
                <Check checked={opts.keepIds} onChange={set('keepIds')}>
                  Keep IDs
                </Check>
                <Check checked={opts.pretty} onChange={set('pretty')}>
                  Readable code
                </Check>
              </div>
            </Row>
          </Options>

          {ok.length > 0 && (
            <div className="result">
              <FileDown size={20} strokeWidth={1.75} />
              <div className="grow">
                <b>
                  {fmtSize(before)} → {fmtSize(after)}
                  {after < before && ` · ${Math.round((1 - after / before) * 100)}% smaller`}
                </b>
                <span className="muted">{busy ? 'Optimizing…' : ok.length === 1 ? 'Your optimized SVG is ready.' : `${ok.length} SVGs are ready.`}</span>
              </div>
              {ok.length === 1 ? (
                <button className="btn primary" onClick={() => save(ok[0])}>
                  <Download size={15} strokeWidth={1.75} /> Download SVG
                </button>
              ) : (
                <button className="btn primary" onClick={() => downloadZip('optimized-svg.zip', ok.map((d) => ({ name: d.item.name, blob: svgBlob(d.result!.output) })))}>
                  <Download size={15} strokeWidth={1.75} /> Download all (.zip)
                </button>
              )}
            </div>
          )}

          <ul className="img-results svg-list">
            {done.map((d) => (
              <li key={d.item.id} className={current?.item.id === d.item.id ? 'on' : undefined}>
                <button className="merge-info svg-pick" disabled={!d.result} onClick={() => setShown(d.item.id)}>
                  <b>{d.item.name}</b>
                  <span className={`mono ${d.error ? 'error-text' : 'muted'}`}>
                    {d.error ??
                      (d.result!.unchanged
                        ? `${fmtSize(d.result!.before)} · already as small as it gets`
                        : `${fmtSize(d.result!.before)} → ${fmtSize(d.result!.after)} · ${pct(d.result!)}% smaller`)}
                  </span>
                </button>
                {d.result && (
                  <button className="btn" onClick={() => save(d)}>
                    <Download size={15} strokeWidth={1.5} /> Download
                  </button>
                )}
                {d.item.id !== PASTED && (
                  <button className="btn icon danger" aria-label={`Remove ${d.item.name}`} onClick={() => setFiles((cur) => cur.filter((f) => f.id !== d.item.id))}>
                    <X size={15} strokeWidth={1.5} />
                  </button>
                )}
              </li>
            ))}
          </ul>

          {files.length > 0 && (
            <div className="tool-actions">
              <button className="btn outline" onClick={async () => add(await pickFile(SVG_ACCEPT, true))}>
                <Plus size={15} strokeWidth={1.5} /> Add SVGs
              </button>
              <span className="spacer" />
              <button className="btn" onClick={reset}>
                Start over
              </button>
            </div>
          )}

          {current?.result && (
            <>
              <div className="svg-compare">
                <SvgPicture text={current.item.text} label={`Before · ${fmtSize(current.result.before)}`} />
                <SvgPicture text={current.result.output} label={`After · ${fmtSize(current.result.after)}`} />
              </div>
              <div className="code-block">
                <div className="code-head">
                  <span className="muted">{current.item.name}</span>
                  <button className="btn" onClick={() => copy(current.result!.output)}>
                    <Copy size={14} strokeWidth={1.5} /> Copy code
                  </button>
                </div>
                <pre className="svg-code">{current.result.output.length > 200000 ? `${current.result.output.slice(0, 200000)}\n…` : current.result.output}</pre>
              </div>
            </>
          )}
        </>
      )}
      <Privacy>Your SVGs never leave your device. Everything happens in your browser.</Privacy>
    </>
  );
}

/* ---------- image to ASCII art ---------- */

const CHARSET_OPTIONS: { id: Charset; label: string }[] = [
  { id: 'standard', label: 'Simple' },
  { id: 'detailed', label: 'Detailed' },
  { id: 'blocks', label: 'Blocks' },
];
const PNG_FONT = 12;
const LINE = 1.2;
const MONO = 'Menlo, Consolas, "Courier New", monospace';

// No HEIC: its decoder needs a script policy this page does not have.
const ASCII_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp,image/svg+xml,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp,.svg';

const rgb = ([r, g, b]: [number, number, number]) => `rgb(${r},${g},${b})`;

/** The art drawn on a canvas, one character per grid cell so every line lines up. */
function artCanvas(art: AsciiArt, cols: number, dark: boolean, color: boolean) {
  const probe = canvas2d(1, 1).ctx;
  probe.font = `${PNG_FONT}px ${MONO}`;
  const cw = probe.measureText('M').width || PNG_FONT * 0.6;
  const lh = PNG_FONT * LINE;
  const pad = 16;
  const { canvas, ctx } = canvas2d(cols * cw + pad * 2, art.lines.length * lh + pad * 2);
  ctx.fillStyle = dark ? '#000' : '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = `${PNG_FONT}px ${MONO}`;
  ctx.textBaseline = 'top';
  ctx.fillStyle = dark ? '#fff' : '#000';
  art.lines.forEach((line, y) => {
    for (let x = 0; x < line.length; x++) {
      if (line[x] === ' ') continue;
      if (color) ctx.fillStyle = rgb(art.colors[y][x]);
      ctx.fillText(line[x], pad + x * cw, pad + y * lh + (lh - PNG_FONT) / 2);
    }
  });
  return canvas;
}

export function ImageToAscii() {
  const s = useSingle();
  const toast = useEditor((st) => st.toast);
  const [cols, setCols] = useState(DEFAULT_COLS);
  const [charset, setCharset] = useState<Charset>('standard');
  const [dark, setDark] = useState(false);
  const [color, setColor] = useState(false);
  const img = s.img;
  const add = (files: File[]) => {
    if (files.some(isHeic)) toast('iPhone HEIC photos can’t be opened here yet. Change them to JPG with Convert image first.', 'error');
    const rest = files.filter((f) => !isHeic(f));
    if (rest.length) s.add(rest);
  };

  const art = useMemo(() => {
    if (!img) return null;
    const g = gridSize(img.width, img.height, cols);
    const c = drawScaled(img.source, img.width, img.height, g.cols, g.rows);
    const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    return { ...toAscii(data, c.width, c.height, { charset, invert: dark }), cols: c.width };
  }, [img, cols, charset, dark]);

  const text = art ? art.lines.join('\n') : '';
  const name = img?.base ?? 'image';
  const style: CSSProperties = { fontSize: `${Math.max(3, Math.min(13, 720 / (cols * 0.6))).toFixed(2)}px` };

  return (
    <>
      {!img ? (
        <>
          <DropZone multiple={false} label="Drop an image to turn into ASCII art" accept={ASCII_ACCEPT} hint="or click to choose · JPG, PNG, WebP, GIF, AVIF, SVG" onFiles={add} />
          {s.loading && (
            <p className="busy tool-note">
              <span className="spin" /> Opening…
            </p>
          )}
        </>
      ) : (
        <>
          <FileList images={s.images} multiple={false} onRemove={s.remove} onChange={s.clear} />
          <Options>
            <Row label="Width" hint="In characters. More characters show more detail.">
              <Range label="Width in characters" value={cols} min={MIN_COLS} max={MAX_COLS} step={2} onChange={setCols} />
            </Row>
            <Row label="Characters">
              <Seg label="Characters" value={charset} onChange={setCharset} options={CHARSET_OPTIONS} />
            </Row>
            <Row label="Background" hint="Pick Dark if the art will sit on a dark screen.">
              <Seg
                label="Background"
                value={dark ? 'dark' : 'light'}
                onChange={(v) => setDark(v === 'dark')}
                options={[
                  { id: 'light', label: 'Light' },
                  { id: 'dark', label: 'Dark' },
                ]}
              />
            </Row>
            <Row label="Color" hint="For the preview, the PNG and the web page. Plain text has no color.">
              <Check checked={color} onChange={setColor}>
                Use the image’s colors
              </Check>
            </Row>
          </Options>
          {art && (
            <div className="ascii-wrap">
              <pre className={`ascii-out${dark ? ' dark' : ''}`} style={style} aria-label="ASCII art">
                {color
                  ? art.lines.map((line, y) => (
                      <span key={y}>
                        {[...line].map((ch, x) => (
                          <span key={x} style={{ color: rgb(art.colors[y][x]) }}>
                            {ch}
                          </span>
                        ))}
                        {'\n'}
                      </span>
                    ))
                  : text}
              </pre>
            </div>
          )}
          {art && (
            <div className="tool-actions centered">
              <button className="btn primary" onClick={() => navigator.clipboard.writeText(text).then(() => toast('Copied.', 'ok'))}>
                <Copy size={15} strokeWidth={1.75} /> Copy text
              </button>
              <button className="btn" onClick={() => downloadBlob(`${name}-ascii.txt`, new Blob([text + '\n'], { type: 'text/plain' }))}>
                <Download size={15} strokeWidth={1.5} /> Text file
              </button>
              <button
                className="btn"
                onClick={async () => {
                  try {
                    downloadBlob(`${name}-ascii.png`, await toBlob(artCanvas(art, art.cols, dark, color), 'image/png'));
                  } catch (e) {
                    toast((e as Error).message, 'error');
                  }
                }}
              >
                <Download size={15} strokeWidth={1.5} /> PNG
              </button>
              <button className="btn" onClick={() => downloadBlob(`${name}-ascii.html`, new Blob([asciiHtml(art, { color, dark, title: `${name} ASCII art` })], { type: 'text/html' }))}>
                <Download size={15} strokeWidth={1.5} /> Web page
              </button>
            </div>
          )}
          <p className="note tool-note">
            {art ? `${art.cols} × ${art.lines.length} characters` : ''}
          </p>
          <Privacy />
        </>
      )}
    </>
  );
}
