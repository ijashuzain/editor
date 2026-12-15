// World clock page: the time in the cities you pick, next to your own, with a
// slider to compare a time later or earlier (for planning a call across zones).
// The list is kept in this browser (localStorage).

import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { Seg } from '../image/Shell';
import * as wc from '../../everyday/worldclock';
import { loadJson, saveJson } from './sound';
import './extras.css';

const KEY = 'editor-world-clock';

interface Place {
  zone: string;
  name: string;
}

interface Saved {
  places: Place[];
  h24: boolean;
}

function load(): Saved {
  const s = loadJson<Partial<Saved>>(KEY);
  const places = (s?.places ?? wc.DEFAULT_ZONES.map((zone) => ({ zone, name: wc.cityName(zone) }))).filter((p) => p && wc.isZone(p.zone));
  return { places, h24: s?.h24 ?? false };
}

const STEP = 15 * 60_000;

export default function WorldClock() {
  const [saved, setSaved] = useState<Saved>(load);
  const [now, setNow] = useState(() => Date.now());
  const [shift, setShift] = useState(0);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const zones = useMemo(() => wc.allZones(), []);
  const here = useMemo(() => wc.localZone(), []);
  const at = Math.round(now / 60_000) * 60_000 + shift * STEP;
  const matches = useMemo(() => wc.searchZones(query, zones), [query, zones]);

  const save = (next: Partial<Saved>) =>
    setSaved((cur) => {
      const s = { ...cur, ...next };
      saveJson(KEY, s);
      return s;
    });

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const add = (m: wc.ZoneMatch) => {
    const name = m.label.includes(' (') ? m.label.split(' (')[0] : wc.cityName(m.zone);
    if (!saved.places.some((p) => p.zone === m.zone && p.name === name)) save({ places: [...saved.places, { zone: m.zone, name }] });
    setQuery('');
    setActive(0);
  };
  const move = (i: number, by: number) => {
    const list = [...saved.places];
    const j = i + by;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    save({ places: list });
  };

  const fmt = (zone: string, withSeconds: boolean) =>
    new Intl.DateTimeFormat(undefined, { timeZone: zone, hour: 'numeric', minute: '2-digit', second: withSeconds ? '2-digit' : undefined, hourCycle: saved.h24 ? 'h23' : 'h12' }).format(
      shift ? at : now,
    );
  const dateOf = (zone: string) => new Intl.DateTimeFormat(undefined, { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short' }).format(shift ? at : now);
  const moment = shift ? at : now;
  const hereOffset = wc.offsetMinutes(here, moment);

  const shiftLabel = shift === 0 ? 'Now' : `${shift > 0 ? '+' : '−'}${wc.differenceLabel(Math.abs(shift) * 15, 0).slice(1)} from now`;

  return (
    <div className="ev xt wc">
      <div className="wc-here">
        <span className="muted">Your time · {wc.cityName(here)}</span>
        <span className="wc-here-time mono">{fmt(here, !shift)}</span>
        <span className="muted">
          {dateOf(here)} · {wc.offsetLabel(hereOffset)}
        </span>
      </div>

      <div className="wc-compare">
        <label className="xt-label" htmlFor="wc-shift">
          Compare at: <b>{shiftLabel}</b>
        </label>
        <input id="wc-shift" type="range" min={-96} max={96} step={1} value={shift} onChange={(e) => setShift(Number(e.target.value))} />
        {shift !== 0 && (
          <button className="btn xt-link" onClick={() => setShift(0)}>
            Back to now
          </button>
        )}
      </div>

      <ul className="wc-list">
        {saved.places.map((p, i) => {
          const off = wc.offsetMinutes(p.zone, moment);
          const day = wc.dayShift(p.zone, here, moment);
          const part = wc.dayPart(wc.hourIn(p.zone, moment));
          return (
            <li key={`${p.zone}-${p.name}`} className="wc-row">
              <span className={`wc-dot ${part}`} title={part === 'work' ? 'Working hours' : part === 'edge' ? 'Early morning or evening' : 'Night'} />
              <div className="wc-place">
                <strong>{p.name}</strong>
                <span className="muted">
                  {wc.differenceLabel(off, hereOffset)} · {wc.offsetLabel(off)}
                </span>
              </div>
              <div className="wc-time">
                <span className="mono">{fmt(p.zone, false)}</span>
                <span className="muted">{day === 0 ? 'Today' : day > 0 ? 'Tomorrow' : 'Yesterday'}</span>
              </div>
              <div className="wc-acts">
                <button className="btn icon" aria-label={`Move ${p.name} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp size={14} strokeWidth={1.5} />
                </button>
                <button className="btn icon" aria-label={`Move ${p.name} down`} disabled={i === saved.places.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown size={14} strokeWidth={1.5} />
                </button>
                <button className="btn icon" aria-label={`Remove ${p.name}`} onClick={() => save({ places: saved.places.filter((_, j) => j !== i) })}>
                  <X size={14} strokeWidth={1.5} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="wc-add">
        <Plus size={16} strokeWidth={1.5} className="muted" />
        <input
          className="text-field"
          role="combobox"
          aria-expanded={matches.length > 0}
          aria-controls="wc-matches"
          aria-label="Add a city or time zone"
          placeholder="Add a city or time zone…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') setActive((a) => Math.min(matches.length - 1, a + 1));
            else if (e.key === 'ArrowUp') setActive((a) => Math.max(0, a - 1));
            else if (e.key === 'Enter' && matches[active]) add(matches[active]);
            else if (e.key === 'Escape') setQuery('');
            else return;
            e.preventDefault();
          }}
        />
        {matches.length > 0 && (
          <ul id="wc-matches" role="listbox" className="wc-matches">
            {matches.map((m, i) => (
              <li key={`${m.zone}-${m.label}`} role="option" aria-selected={i === active} onMouseDown={(e) => e.preventDefault()} onClick={() => add(m)}>
                <span>{m.label}</span>
                <span className="muted mono">{wc.offsetLabel(wc.offsetMinutes(m.zone, now))}</span>
              </li>
            ))}
          </ul>
        )}
        {query.trim() && matches.length === 0 && <p className="note wc-none">No city or time zone matches “{query.trim()}”. Try a nearby big city.</p>}
      </div>

      <div className="tool-actions">
        <Seg label="Clock" value={saved.h24 ? '24' : '12'} options={[{ id: '12', label: '12 hour' }, { id: '24', label: '24 hour' }]} onChange={(v) => save({ h24: v === '24' })} />
        <span className="wc-legend muted">
          <span className="wc-dot work" /> working hours <span className="wc-dot edge" /> morning or evening <span className="wc-dot night" /> night
        </span>
      </div>
    </div>
  );
}
