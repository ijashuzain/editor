// Password generator page. Passwords are made with crypto.getRandomValues in this
// browser and live only in this component's state: never sent, stored or counted.

import { useEffect, useState } from 'react';
import { Check as CheckIcon, Copy, RefreshCw } from 'lucide-react';
import { Check, Num, Options, Privacy, Range, Row, Seg } from '../image/Shell';
import { crackTime, entropyBits, generatePassword, generateSayable, sayableBits, strength } from '../../everyday/password';
import type { SetId } from '../../everyday/password';
import { copyText } from './copy';

type Mode = 'random' | 'sayable';

const SET_LABELS: { id: SetId; label: string }[] = [
  { id: 'upper', label: 'A–Z' },
  { id: 'lower', label: 'a–z' },
  { id: 'digits', label: '0–9' },
  { id: 'symbols', label: '!@#$' },
];

export default function PasswordGenerator() {
  const [mode, setMode] = useState<Mode>('random');
  const [length, setLength] = useState(20);
  const [sets, setSets] = useState<SetId[]>(['upper', 'lower', 'digits', 'symbols']);
  const [noAmbiguous, setNoAmbiguous] = useState(false);
  const [words, setWords] = useState(4);
  const [separator, setSeparator] = useState('-');
  const [capital, setCapital] = useState(true);
  const [digit, setDigit] = useState(true);
  const [howMany, setHowMany] = useState(1);
  const [list, setList] = useState<string[]>([]);
  const [copied, setCopied] = useState<number | null>(null);

  const make = () =>
    mode === 'random' ? generatePassword({ length, sets, noAmbiguous }) : generateSayable({ words, separator, capital, digit });

  const regenerate = () => {
    setList(Array.from({ length: howMany }, make));
    setCopied(null);
  };
  // A new password whenever an option changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(regenerate, [mode, length, sets.join(), noAmbiguous, words, separator, capital, digit, howMany]);

  const bits = mode === 'random' ? entropyBits({ length, sets, noAmbiguous }) : sayableBits({ words, separator, capital, digit });
  const s = strength(bits);

  const toggleSet = (id: SetId, on: boolean) => setSets((cur) => (on ? [...cur, id] : cur.length > 1 ? cur.filter((x) => x !== id) : cur));

  const copy = async (i: number) => {
    if (await copyText(i < 0 ? list.join('\n') : list[i], i < 0 ? 'Passwords copied' : 'Password copied')) setCopied(i);
  };

  return (
    <div className="ev">
      <div className="pw-main">
        <output className="pw-value mono" aria-live="polite" aria-label="Generated password">
          {list[0] ?? ''}
        </output>
        <div className="pw-acts">
          <button className="btn icon outline" aria-label="Make a new password" data-tip="New password" onClick={regenerate}>
            <RefreshCw size={16} strokeWidth={1.5} />
          </button>
          <button className="btn primary" onClick={() => copy(0)}>
            {copied === 0 ? <CheckIcon size={15} strokeWidth={2} /> : <Copy size={15} strokeWidth={1.75} />} {copied === 0 ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
      <div className={`pw-meter l${s.level}`} aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={i <= s.level ? 'on' : ''} />
        ))}
      </div>
      <p className="pw-strength">
        <b>{s.label}</b>
        <span className="muted">
          {' '}
          · {Math.round(bits)} bits · about {crackTime(bits)} to guess
        </span>
      </p>

      <Options>
        <Row label="Kind">
          <Seg
            label="Kind of password"
            value={mode}
            onChange={setMode}
            options={[
              { id: 'random', label: 'Random' },
              { id: 'sayable', label: 'Easy to say' },
            ]}
          />
        </Row>
        {mode === 'random' ? (
          <>
            <Row label="Length">
              <Range label="Length" min={6} max={64} value={length} onChange={setLength} />
            </Row>
            <Row label="Characters">
              {SET_LABELS.map((x) => (
                <Check key={x.id} checked={sets.includes(x.id)} onChange={(on) => toggleSet(x.id, on)}>
                  <span className="mono">{x.label}</span>
                </Check>
              ))}
            </Row>
            <Row label="">
              <Check checked={noAmbiguous} onChange={setNoAmbiguous}>
                Avoid look-alike characters (I, l, 1, O, 0)
              </Check>
            </Row>
          </>
        ) : (
          <>
            <Row label="Groups">
              <Range label="Syllable groups" min={2} max={8} value={words} onChange={setWords} />
            </Row>
            <Row label="Separator">
              <Seg
                label="Separator"
                value={separator}
                onChange={setSeparator}
                options={[
                  { id: '-', label: '-' },
                  { id: '.', label: '.' },
                  { id: '_', label: '_' },
                  { id: ' ', label: 'Space' },
                  { id: '', label: 'None' },
                ]}
              />
            </Row>
            <Row label="">
              <Check checked={capital} onChange={setCapital}>
                One capital letter
              </Check>
              <Check checked={digit} onChange={setDigit}>
                A number at the end
              </Check>
            </Row>
          </>
        )}
        <Row label="How many">
          <Num label="How many passwords" min={1} max={50} value={howMany} onChange={setHowMany} />
        </Row>
      </Options>

      {list.length > 1 && (
        <>
          <ul className="pw-list">
            {list.map((p, i) => (
              <li key={i}>
                <span className="mono">{p}</span>
                <button className="btn icon" aria-label={`Copy password ${i + 1}`} data-tip="Copy" onClick={() => copy(i)}>
                  {copied === i ? <CheckIcon size={14} strokeWidth={2} /> : <Copy size={14} strokeWidth={1.5} />}
                </button>
              </li>
            ))}
          </ul>
          <div className="tool-actions centered">
            <button className="btn outline" onClick={() => copy(-1)}>
              <Copy size={15} strokeWidth={1.5} /> Copy all
            </button>
          </div>
        </>
      )}
      <Privacy>Passwords are made on your device with your browser’s secure random generator. They are never sent anywhere or saved.</Privacy>
    </div>
  );
}
