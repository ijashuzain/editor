import { useEffect, useMemo, useState } from 'react';
import { Clock } from 'lucide-react';
import { relative } from '../../dev/jwt';
import { TimeError, UNIT_LABEL, calendarInfo, isoInZone, localZone, offsetText, parseTime, readable, timeZones, zoneOffset } from '../../dev/timestamp';
import type { TsUnit } from '../../dev/timestamp';
import { Bar, CopyButton, Seg } from './parts';

function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <li>
      <span className="muted">{label}</span>
      <code className="mono">{value}</code>
      <CopyButton text={value} />
    </li>
  );
}

export function TimestampTool() {
  const now = useNow();
  const [input, setInput] = useState(() => String(Math.floor(Date.now() / 1000)));
  const [unit, setUnit] = useState<TsUnit | 'auto'>('auto');
  const [zone, setZone] = useState(localZone);
  const zones = useMemo(timeZones, []);

  const result = useMemo(() => {
    try {
      return { ok: true as const, t: parseTime(input, zone, unit === 'auto' ? undefined : unit) };
    } catch (e) {
      return { ok: false as const, error: e instanceof TimeError ? e.message : 'Could not read that.' };
    }
  }, [input, zone, unit]);

  const t = result.ok ? result.t : null;
  const ms = t?.ms ?? 0;
  const cal = t ? calendarInfo(ms, zone) : null;
  const sec = Math.floor(ms / 1000);

  return (
    <div className="dev">
      <div className="dev-one ts-now">
        <Clock size={18} strokeWidth={1.5} className="muted" />
        <span className="muted">Now</span>
        <output className="mono">{Math.floor(now / 1000)}</output>
        <CopyButton text={String(Math.floor(now / 1000))} label="Copy seconds" />
        <CopyButton text={String(now)} label="Copy ms" />
      </div>

      <div className="dev-pane">
        <div className="dev-pane-head">
          <label htmlFor="ts-input">Timestamp or date</label>
          <span className="spacer" />
          <button className="btn" onClick={() => setInput(String(Math.floor(Date.now() / 1000)))}>
            Use now
          </button>
        </div>
        <input
          id="ts-input"
          className={`dev-field mono ts-input${result.ok ? '' : ' invalid'}`}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="1734259200, 1734259200000 or 2026-12-15 10:30"
          spellCheck={false}
          autoComplete="off"
        />
      </div>

      <Bar>
        <Seg
          label="Unit of a number"
          value={unit}
          onChange={setUnit}
          options={[
            { id: 'auto', label: 'Auto' },
            { id: 's', label: 'Seconds' },
            { id: 'ms', label: 'Milliseconds' },
            { id: 'us', label: 'µs' },
            { id: 'ns', label: 'ns' },
          ]}
        />
        <label className="dev-num">
          Time zone
          <select className="dev-select" value={zone} onChange={(e) => setZone(e.target.value)} aria-label="Time zone">
            {(zones.includes(zone) ? zones : [zone, ...zones]).map((z) => (
              <option key={z} value={z}>
                {z.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </label>
      </Bar>

      <p className="dev-status" role="status">
        {!result.ok && <span className="bad">{result.error}</span>}
        {t && (
          <span className="ok">
            {t.read === 'number' ? `Read as ${UNIT_LABEL[t.unit!]}` : `Read as a date${/[zZ]|[+-]\d\d:?\d\d$/.test(input.trim()) ? '' : ` in ${zone.replace(/_/g, ' ')}`}`} ·{' '}
            {relative(ms, now)}
          </span>
        )}
      </p>

      {t && (
        <ul className="ts-list">
          <Line label="Unix seconds" value={String(sec)} />
          <Line label="Milliseconds" value={String(ms)} />
          {t.subMs && <Line label={t.unit === 'ns' ? 'Nanoseconds' : 'Microseconds'} value={input.trim()} />}
          <Line label={`In ${zone.replace(/_/g, ' ')}`} value={readable(ms, zone)} />
          <Line label="ISO 8601" value={isoInZone(ms, zone)} />
          <Line label="ISO 8601 (UTC)" value={new Date(ms).toISOString()} />
          <Line label="UTC" value={readable(ms, 'UTC')} />
          <Line label="HTTP / RFC 7231" value={new Date(ms).toUTCString()} />
          <Line label="Offset from UTC" value={`UTC${offsetText(zoneOffset(ms, zone))}`} />
          {cal && <Line label="Week and day" value={`Week ${cal.week} of ${cal.weekYear} · day ${cal.dayOfYear} of the year`} />}
        </ul>
      )}
    </div>
  );
}
