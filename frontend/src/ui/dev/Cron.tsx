import { useMemo, useState } from 'react';
import { CronError, FIELDS, PRESETS, describe, nextRuns, parseCron } from '../../dev/cron';
import type { FieldId } from '../../dev/cron';
import { localZone } from '../../dev/timestamp';
import { Bar, CopyButton, Seg } from './parts';

const HINTS: Record<FieldId, string> = {
  minute: '0–59',
  hour: '0–23',
  dom: '1–31',
  month: '1–12 or JAN–DEC',
  dow: '0–6 or SUN–SAT',
};

export function CronTool() {
  const [expr, setExpr] = useState('0 9 * * 1-5');
  const [zone, setZone] = useState<'local' | 'UTC'>('local');
  const tz = zone === 'UTC' ? 'UTC' : localZone();

  const result = useMemo(() => {
    try {
      const cron = parseCron(expr);
      return { ok: true as const, cron, text: describe(cron), runs: nextRuns(cron, 8, Date.now(), tz) };
    } catch (e) {
      return { ok: false as const, error: e instanceof CronError ? e.message : 'Could not read this expression.', field: e instanceof CronError ? e.field : undefined };
    }
  }, [expr, tz]);

  // The five boxes edit one field each; a shortcut such as @daily is shown spelled out.
  const parts = (result.ok ? result.cron.expression : expr.trim()).split(/\s+/);
  // While a box is being edited it may be empty; the expression then uses * there
  // so the other fields keep their places.
  const [draft, setDraft] = useState<{ i: number; v: string } | null>(null);
  const setPart = (i: number, raw: string) => {
    const v = raw.replace(/\s+/g, '');
    setDraft({ i, v });
    setExpr(Array.from({ length: 5 }, (_, j) => (j === i ? v || '*' : parts[j] ?? '*')).join(' '));
  };

  const fmt = new Intl.DateTimeFormat(undefined, { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  return (
    <div className="dev">
      <div className="dev-pane">
        <div className="dev-pane-head">
          <label htmlFor="cron-expr">Cron expression</label>
          <span className="spacer" />
          <CopyButton text={result.ok ? expr.trim() : ''} />
        </div>
        <input
          id="cron-expr"
          className={`dev-field mono cron-input${result.ok ? '' : ' invalid'}`}
          value={expr}
          onChange={(e) => setExpr(e.target.value)}
          placeholder="* * * * *"
          spellCheck={false}
          autoComplete="off"
        />
      </div>

      <div className="cron-fields">
        {FIELDS.map((f, i) => (
          <label key={f.id} className={result.ok === false && result.field === f.id ? 'bad' : undefined}>
            <input className={`dev-field mono${result.ok === false && result.field === f.id ? ' invalid' : ''}`} value={draft?.i === i ? draft.v : parts[i] ?? ''} onChange={(e) => setPart(i, e.target.value)} onBlur={() => setDraft(null)} spellCheck={false} aria-label={f.label} />
            <span>{f.label}</span>
            <span className="faint">{HINTS[f.id]}</span>
          </label>
        ))}
      </div>

      <p className="dev-status cron-say" role="status">
        {result.ok ? <span>{result.text}</span> : <span className="bad">{result.error}</span>}
      </p>

      <div className="dev-card">
        <Bar>
          <h2 className="dev-h">Next runs</h2>
          <span className="spacer" />
          <Seg label="Time zone" value={zone} onChange={setZone} options={[{ id: 'local', label: `Your time (${localZone().replace(/_/g, ' ')})` }, { id: 'UTC', label: 'UTC' }]} />
        </Bar>
        {result.ok && result.runs.length > 0 && (
          <ol className="cron-runs mono">
            {result.runs.map((t) => (
              <li key={t}>{fmt.format(new Date(t))}</li>
            ))}
          </ol>
        )}
        {result.ok && result.runs.length === 0 && <p className="muted">This schedule never runs, for example 30 February.</p>}
        <p className="muted dev-note">Cron uses the time zone of the computer or service that runs it. Servers and GitHub Actions usually run in UTC.</p>
      </div>

      <div className="dev-card">
        <h2 className="dev-h">Common schedules</h2>
        <div className="cron-presets">
          {PRESETS.map((p) => (
            <button key={p.expr} className="btn outline" aria-pressed={expr.trim() === p.expr} onClick={() => setExpr(p.expr)}>
              {p.label} <code className="mono faint">{p.expr}</code>
            </button>
          ))}
        </div>
      </div>

      <details className="dev-card rx-cheats">
        <summary>Cron syntax</summary>
        <table className="dev-table">
          <tbody>
            <tr><th className="mono">*</th><td>Every value</td></tr>
            <tr><th className="mono">5</th><td>Exactly 5</td></tr>
            <tr><th className="mono">1,15</th><td>1 and 15</td></tr>
            <tr><th className="mono">9-17</th><td>9 through 17</td></tr>
            <tr><th className="mono">*/10</th><td>Every 10th: 0, 10, 20 …</td></tr>
            <tr><th className="mono">8-18/2</th><td>Every 2nd from 8 through 18</td></tr>
            <tr><th className="mono">@daily</th><td>Shortcuts: @hourly, @daily, @weekly, @monthly, @yearly</td></tr>
            <tr><th>Day rule</th><td>When both day of month and day of week are set, cron runs on either one.</td></tr>
          </tbody>
        </table>
      </details>
    </div>
  );
}
