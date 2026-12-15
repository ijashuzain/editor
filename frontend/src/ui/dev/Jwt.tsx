import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { CLAIM_NAMES, JwtError, decodeJwt, relative } from '../../dev/jwt';
import { CopyButton, Pane } from './parts';

// A made-up token for the sample button: its signature is not real.
const SAMPLE =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFzaGEgTWVub24iLCJlbWFpbCI6ImFzaGFAZXhhbXBsZS5jb20iLCJyb2xlcyI6WyJlZGl0b3IiXSwiaWF0IjoxNzY1NzgyMDAwLCJleHAiOjE3OTczMTgwMDB9.c2FtcGxlLXNpZ25hdHVyZS1ub3QtcmVhbA';

const pretty = (v: unknown) => JSON.stringify(v, null, 2);

function ClaimTable({ obj }: { obj: Record<string, unknown> }) {
  const rows = Object.entries(obj);
  if (!rows.length) return null;
  return (
    <div className="dev-scroll">
      <table className="dev-table">
        <thead>
          <tr><th>Claim</th><th>Value</th><th>Meaning</th></tr>
        </thead>
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <td className="mono">{k}</td>
              <td className="mono">{typeof v === 'string' ? v : JSON.stringify(v)}</td>
              <td className="muted">{CLAIM_NAMES[k] ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function JwtTool() {
  const [input, setInput] = useState('');
  const result = useMemo(() => {
    if (!input.trim()) return null;
    try {
      return { ok: true as const, jwt: decodeJwt(input) };
    } catch (e) {
      return { ok: false as const, error: e instanceof JwtError ? e.message : 'This could not be read as a JWT.' };
    }
  }, [input]);

  const jwt = result?.ok ? result.jwt : null;
  const payloadText = jwt ? (jwt.payloadText ?? pretty(jwt.payload)) : '';
  const now = Date.now();

  return (
    <div className="dev">
      <Pane
        label="Your token"
        value={input}
        onChange={setInput}
        rows={5}
        invalid={result?.ok === false}
        placeholder="Paste a JWT, such as eyJhbGciOi… (a Bearer prefix is fine)"
        actions={
          <>
            {!input && (
              <button className="btn" onClick={() => setInput(SAMPLE)}>
                Try a sample
              </button>
            )}
            {input && (
              <button className="btn icon" aria-label="Clear" title="Clear" onClick={() => setInput('')}>
                <Trash2 size={15} strokeWidth={1.5} />
              </button>
            )}
          </>
        }
      />
      <div className="dev-status" role="status">
        {result?.ok === false && <span className="bad">{result.error}</span>}
        {jwt && !jwt.encrypted && (
          <span className={jwt.status === 'expired' || jwt.status === 'not-yet' ? 'bad' : 'ok'}>
            {jwt.status === 'expired' && `Expired ${relative(jwt.times.find((t) => t.claim === 'exp')!.date.getTime(), now)}`}
            {jwt.status === 'not-yet' && `Not valid yet: starts ${relative(jwt.times.find((t) => t.claim === 'nbf')!.date.getTime(), now)}`}
            {jwt.status === 'valid' && `Not expired · expires ${relative(jwt.times.find((t) => t.claim === 'exp')!.date.getTime(), now)}`}
            {jwt.status === 'no-exp' && 'Decoded · this token has no expiry time'}
            <span className="muted"> · signature not checked</span>
          </span>
        )}
        {jwt?.encrypted && <span className="ok">This is an encrypted token (JWE). Only its header can be read without the key.</span>}
      </div>
      {jwt && (
        <>
          <div className="dev-split">
            <Pane label="Header" value={pretty(jwt.header)} readOnly rows={6} actions={<CopyButton text={pretty(jwt.header)} />} />
            {!jwt.encrypted && <Pane label="Payload" value={payloadText} readOnly rows={Math.min(16, payloadText.split('\n').length + 1)} actions={<CopyButton text={payloadText} />} />}
          </div>
          {jwt.times.length > 0 && (
            <div className="dev-card">
              <h2 className="dev-h">Times</h2>
              <table className="dev-table">
                <tbody>
                  {jwt.times.map((t) => (
                    <tr key={t.claim}>
                      <th>{t.label} <span className="mono">({t.claim})</span></th>
                      <td>
                        {Number.isNaN(t.date.getTime()) ? 'not a valid time' : t.date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' })}{' '}
                        <span className="muted">· {relative(t.date.getTime(), now)} · <span className="mono">{t.seconds}</span></span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!jwt.encrypted && jwt.payload !== null && typeof jwt.payload === 'object' && !Array.isArray(jwt.payload) && (
            <div className="dev-card">
              <h2 className="dev-h">Claims</h2>
              <ClaimTable obj={jwt.payload as Record<string, unknown>} />
            </div>
          )}
        </>
      )}
      <p className="muted dev-note">
        Your token is decoded in this browser and never sent anywhere. Decoding does not prove a token is genuine: only the server that checks its signature can do that.
      </p>
    </div>
  );
}
