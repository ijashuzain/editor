// Social post character counter: one text box, the length on every network,
// and the part that won't fit on the network picked.

import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { countAll, textStats } from '../../web/social';
import type { NetworkId } from '../../web/social';
import { CopyButton, Pane } from '../dev/parts';

const fmt = (n: number) => n.toLocaleString('en-US');

export default function SocialCounter() {
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<NetworkId>('x');
  const counts = useMemo(() => countAll(text), [text]);
  const stats = useMemo(() => textStats(text), [text]);
  const sel = counts.find((c) => c.network.id === picked)!;
  const nfc = text.normalize('NFC');

  return (
    <div className="dev web">
      <Pane
        label="Your post"
        value={text}
        onChange={setText}
        rows={7}
        mono={false}
        placeholder="Type or paste your post, caption or title."
        actions={
          <>
            <CopyButton text={text} />
            {text ? (
              <button className="btn icon" aria-label="Clear" title="Clear" onClick={() => setText('')}>
                <Trash2 size={15} strokeWidth={1.5} />
              </button>
            ) : null}
          </>
        }
      />
      <ul className="web-stats" aria-label="Totals">
        <li><b>{fmt(stats.characters)}</b> characters</li>
        <li><b>{fmt(stats.words)}</b> words</li>
        <li><b>{fmt(stats.hashtags)}</b> hashtags</li>
        <li><b>{fmt(stats.mentions)}</b> mentions</li>
        <li><b>{fmt(stats.links)}</b> links</li>
        <li><b>{fmt(stats.emoji)}</b> emoji</li>
      </ul>
      <ul className="sc-list">
        {counts.map((c) => {
          const pct = Math.min(100, (c.count / c.network.limit) * 100);
          const state = c.over ? 'over' : c.remaining <= c.network.limit * 0.1 ? 'near' : 'ok';
          return (
            <li key={c.network.id}>
              <button className={`sc-row ${state}`} aria-pressed={picked === c.network.id} onClick={() => setPicked(c.network.id)}>
                <span className="sc-name">{c.network.name}</span>
                <span className="sc-num">
                  {fmt(c.count)} / {fmt(c.network.limit)}
                </span>
                <span className="sc-bar" aria-hidden>
                  <span style={{ width: `${pct}%` }} />
                </span>
                <span className="sc-left">
                  {c.over ? `${fmt(-c.remaining)} over` : `${fmt(c.remaining)} left`}
                  {c.forbidden.length ? ` · can’t use ${c.forbidden.join(' ')}` : ''}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="dev-card">
        <h2 className="dev-h">{sel.network.name}</h2>
        {sel.network.note && <p className="web-hint muted">{sel.network.note}</p>}
        {!text ? (
          <p className="web-hint muted">Type something to see how it fits.</p>
        ) : sel.over ? (
          <>
            <p className="dev-status"><span className="bad">The highlighted part won’t fit. Cut {fmt(-sel.remaining)} to post it here.</span></p>
            <div className="sc-cut">
              {nfc.slice(0, sel.cutAt)}
              <mark>{nfc.slice(sel.cutAt)}</mark>
            </div>
            <div>
              <CopyButton text={nfc.slice(0, sel.cutAt).trimEnd()} label="Copy the part that fits" />
            </div>
          </>
        ) : (
          <p className="dev-status"><span className="ok">It fits, with {fmt(sel.remaining)} to spare.</span></p>
        )}
      </div>
    </div>
  );
}
