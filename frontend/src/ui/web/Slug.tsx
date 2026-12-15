// Slug generator: one title or a list of them in, URL slugs out.

import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { DEFAULT_SLUG_OPTIONS, slugifyLines } from '../../web/slug';
import type { SlugOptions } from '../../web/slug';
import { Bar, Check, CopyButton, Pane, Seg } from '../dev/parts';

export default function SlugTool() {
  const [input, setInput] = useState('');
  const [o, setO] = useState<SlugOptions>({ ...DEFAULT_SLUG_OPTIONS });
  const set = <K extends keyof SlugOptions>(k: K) => (v: SlugOptions[K]) => setO((cur) => ({ ...cur, [k]: v }));
  const rows = useMemo(() => slugifyLines(input, o), [input, o]);
  const all = rows.map((r) => r.slug).join('\n');
  const one = rows.length === 1 ? rows[0].slug : '';

  return (
    <div className="dev web">
      <Pane
        label="Title or text (one per line for many)"
        value={input}
        onChange={setInput}
        rows={4}
        mono={false}
        placeholder="For example: 10 Tips for Café Owners & Bakers!"
        actions={
          input ? (
            <button className="btn icon" aria-label="Clear" title="Clear" onClick={() => setInput('')}>
              <Trash2 size={15} strokeWidth={1.5} />
            </button>
          ) : null
        }
      />
      <Bar>
        <Seg
          label="Separator"
          value={o.separator}
          onChange={set('separator')}
          options={[
            { id: '-', label: 'my-slug' },
            { id: '_', label: 'my_slug' },
            { id: '.', label: 'my.slug' },
          ]}
        />
        <label className="dev-num">
          Max length
          <input
            type="number"
            min={0}
            max={200}
            value={o.maxLength || ''}
            placeholder="None"
            aria-label="Max length"
            onChange={(e) => set('maxLength')(Math.max(0, Math.min(200, Number(e.target.value) || 0)))}
          />
        </label>
      </Bar>
      <Bar>
        <Check checked={o.lowercase} onChange={set('lowercase')}>
          Lowercase
        </Check>
        <Check checked={o.ampersand} onChange={set('ampersand')}>
          &amp; as “and”
        </Check>
        <Check checked={o.removeStopWords} onChange={set('removeStopWords')}>
          Drop small words (a, the, of …)
        </Check>
        <Check checked={o.keepUnicode} onChange={set('keepUnicode')}>
          Keep other scripts
        </Check>
      </Bar>
      {rows.length <= 1 ? (
        <div className="dev-one web-slug">
          <output className="mono" aria-live="polite" aria-label="Slug">
            {one || <span className="muted">your-slug-shows-here</span>}
          </output>
          <CopyButton text={one} className="btn primary" />
        </div>
      ) : (
        <div className="dev-card">
          <div className="dev-pane-head">
            <h2 className="dev-h">{rows.length} slugs</h2>
            <span className="spacer" />
            <CopyButton text={all} label="Copy all" />
          </div>
          <div className="dev-scroll">
            <table className="dev-table web-slugs">
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <th>{r.line}</th>
                    <td className="mono">{r.slug || <span className="muted">(nothing left)</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {one && (
        <p className="web-hint muted">
          {one.length} characters{o.keepUnicode && /[^\x00-\x7f]/.test(one) ? ' · letters outside A–Z show as %-codes in some places, such as when the link is copied' : ''}
        </p>
      )}
    </div>
  );
}
