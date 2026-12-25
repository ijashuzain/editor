// Font pair finder: heading and body font pairs from open-licence Google Fonts,
// previewed with your own words, with the <link> and CSS to copy.

import { useEffect, useMemo, useState } from 'react';
import { MOODS, PAIRS, fontsUrl, linkHtml, pairCss, pairName, pairsFor, stack } from '../../design/fonts';
import type { FontPair, Mood } from '../../design/fonts';
import { CopyButton, Pane, Seg } from '../dev/parts';

/** Adds a pair's stylesheet to the page once. */
function useFonts(pairs: FontPair[]) {
  useEffect(() => {
    for (const p of pairs) {
      const href = fontsUrl(p);
      if (document.head.querySelector(`link[data-font-pair="${p.id}"]`)) continue;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.dataset.fontPair = p.id;
      document.head.appendChild(link);
    }
  }, [pairs]);
}

export default function FontPairTool() {
  const [mood, setMood] = useState<Mood | 'all'>('all');
  const [heading, setHeading] = useState('Make something people love');
  const [body, setBody] = useState('Good type disappears. Readers notice the ideas, not the letters, and keep reading because nothing gets in the way.');
  const [pick, setPick] = useState<FontPair>(PAIRS[0]);
  const shown = useMemo(() => pairsFor(mood), [mood]);
  useFonts(useMemo(() => (shown.includes(pick) ? shown : [...shown, pick]), [shown, pick]));

  const code = `${linkHtml(pick)}\n\n<style>\n${pairCss(pick)}\n</style>`;

  return (
    <div className="dev design dz-fonts">
      <div className="web-grid">
        <label className="dz-field">
          <span className="dev-label">Heading</span>
          <input className="dev-field" value={heading} onChange={(e) => setHeading(e.target.value)} />
        </label>
        <label className="dz-field">
          <span className="dev-label">Body text</span>
          <input className="dev-field" value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
      </div>
      <div className="dz-scroll">
        <Seg label="Style" value={mood} onChange={setMood} options={MOODS.map((m) => ({ id: m.id, label: m.label }))} />
      </div>

      <ul className="dz-pairs">
        {shown.map((p) => (
          <li key={p.id}>
            <button className="dz-pair-card" aria-pressed={p.id === pick.id} onClick={() => setPick(p)}>
              <span className="dz-pair-h" style={{ fontFamily: stack(p.heading), fontWeight: p.heading.weight }}>
                {heading || 'Heading'}
              </span>
              <span className="dz-pair-b" style={{ fontFamily: stack(p.body) }}>
                {body || 'Body text'}
              </span>
              <span className="dz-pair-name">{pairName(p)}</span>
            </button>
          </li>
        ))}
      </ul>

      <div className="dev-card">
        <h2 className="dev-h">{pairName(pick)}</h2>
        <p className="note">{pick.note} Both fonts are free under the SIL Open Font License.</p>
        <Pane label="Paste into your page" value={code} readOnly rows={12} actions={<CopyButton text={code} className="btn" label="Copy code" />} />
      </div>
    </div>
  );
}
