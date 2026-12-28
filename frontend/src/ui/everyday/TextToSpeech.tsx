// Text to speech page. Reads text aloud with the voices built into the browser and
// the device (Web Speech API), in short pieces so long text keeps going. The text
// isn't sent anywhere by this site; see the FAQ about online voices.

import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Square } from 'lucide-react';
import { Options, Privacy, Range, Row } from '../image/Shell';
import { MAX_CHARS, groupVoices, pickVoice, readingSeconds, splitText } from '../../everyday/speech';
import { loadJson, saveJson } from './sound';
import './extras2.css';

const KEY = 'editor-tts';
const SAMPLE = 'Hello! This page reads any text aloud with the voices on your device. Paste an article, an email or your own notes, pick a voice and press Play.';

type Stage = 'idle' | 'speaking' | 'paused';
interface Saved {
  voice?: string;
  rate?: number;
  pitch?: number;
}

const synth = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);

export default function TextToSpeech() {
  const saved = useMemo(() => loadJson<Saved>(KEY) ?? {}, []);
  const [text, setText] = useState(SAMPLE);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceName, setVoiceName] = useState(saved.voice ?? '');
  const [rate, setRate] = useState(saved.rate ?? 1);
  const [pitch, setPitch] = useState(saved.pitch ?? 1);
  const [stage, setStage] = useState<Stage>('idle');
  const [piece, setPiece] = useState(-1);
  const run = useRef(0);
  const s = synth();
  const lang = typeof navigator !== 'undefined' ? navigator.language || 'en-US' : 'en-US';

  useEffect(() => {
    if (!s) return;
    const load = () => setVoices(s.getVoices());
    load();
    s.addEventListener?.('voiceschanged', load);
    // Stop reading when leaving the page.
    return () => {
      s.removeEventListener?.('voiceschanged', load);
      run.current++;
      s.cancel();
    };
  }, [s]);

  useEffect(() => saveJson(KEY, { voice: voiceName, rate, pitch }), [voiceName, rate, pitch]);

  const voice = voices.find((v) => v.name === voiceName) ?? pickVoice(voices, lang);
  const groups = useMemo(() => groupVoices(voices, lang), [voices, lang]);
  const pieces = useMemo(() => splitText(text.slice(0, MAX_CHARS)), [text]);

  // The chain of pieces reads these when each piece starts, so changes to speed and
  // pitch apply from the next piece.
  const live = useRef({ rate, pitch, voice, pieces });
  live.current = { rate, pitch, voice, pieces };

  const stop = () => {
    run.current++;
    s?.cancel();
    setStage('idle');
    setPiece(-1);
  };

  const speakFrom = (i: number, id: number) => {
    if (!s || id !== run.current) return;
    const { rate, pitch, voice, pieces } = live.current;
    if (i >= pieces.length) {
      setStage('idle');
      setPiece(-1);
      return;
    }
    const u = new SpeechSynthesisUtterance(pieces[i].text);
    if (voice) {
      u.voice = voice;
      u.lang = voice.lang;
    }
    u.rate = rate;
    u.pitch = pitch;
    u.onstart = () => id === run.current && setPiece(i);
    u.onend = () => speakFrom(i + 1, id);
    u.onerror = (e) => {
      // "interrupted" and "canceled" come from Stop; anything else moves on.
      if (e.error !== 'interrupted' && e.error !== 'canceled') speakFrom(i + 1, id);
    };
    s.speak(u);
  };

  const play = () => {
    if (!s || !pieces.length) return;
    if (stage === 'paused') {
      s.resume();
      setStage('speaking');
      return;
    }
    run.current++;
    s.cancel();
    setStage('speaking');
    speakFrom(0, run.current);
  };
  const pause = () => {
    s?.pause();
    setStage('paused');
  };

  if (!s) {
    return (
      <div className="ev">
        <p className="bc-msg bad">This browser can’t read text aloud. Try Chrome, Edge, Safari or Firefox on a computer or phone.</p>
      </div>
    );
  }

  const secs = readingSeconds(text.slice(0, MAX_CHARS), rate);
  const current = piece >= 0 ? pieces[piece] : null;

  return (
    <div className="ev tts">
      {stage === 'idle' ? (
        <textarea
          className="text-field tts-area"
          aria-label="Text to read aloud"
          placeholder="Type or paste the text to read aloud"
          value={text}
          maxLength={MAX_CHARS}
          onChange={(e) => setText(e.target.value)}
        />
      ) : (
        <div className="tts-read" aria-live="off">
          {current ? (
            <>
              <span className="muted">{text.slice(0, current.start)}</span>
              <mark>{text.slice(current.start, current.start + current.text.length)}</mark>
              <span>{text.slice(current.start + current.text.length, MAX_CHARS)}</span>
            </>
          ) : (
            text.slice(0, MAX_CHARS)
          )}
        </div>
      )}
      <p className="note tts-count">
        {text.length.toLocaleString('en-US')} / {MAX_CHARS.toLocaleString('en-US')} characters
        {secs > 0 && ` · about ${secs < 60 ? `${Math.max(1, secs)} seconds` : `${Math.round(secs / 60)} minute${Math.round(secs / 60) === 1 ? '' : 's'}`}`}
      </p>

      <div className="qr-acts tts-acts">
        {stage === 'speaking' ? (
          <button className="btn primary" onClick={pause}>
            <Pause size={15} strokeWidth={1.75} /> Pause
          </button>
        ) : (
          <button className="btn primary" disabled={!text.trim()} onClick={play}>
            <Play size={15} strokeWidth={1.75} /> {stage === 'paused' ? 'Resume' : 'Play'}
          </button>
        )}
        <button className="btn outline" disabled={stage === 'idle'} onClick={stop}>
          <Square size={14} strokeWidth={1.5} /> Stop
        </button>
        {stage === 'idle' && text && (
          <button className="btn outline" onClick={() => setText('')}>
            Clear
          </button>
        )}
      </div>

      <Options>
        <Row label="Voice" hint={voices.length ? `${voices.length} voices on this device.` : 'Loading the voices on this device…'}>
          <select className="text-field tts-voice" aria-label="Voice" value={voice?.name ?? ''} disabled={stage !== 'idle'} onChange={(e) => setVoiceName(e.target.value)}>
            {groups.map((g) => (
              <optgroup key={g.lang} label={g.name}>
                {g.voices.map((v) => (
                  <option key={v.voiceURI || v.name} value={v.name}>
                    {v.name}
                    {v.localService === false ? ' (online)' : ''}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </Row>
        <Row label="Speed">
          <Range label="Speed" min={0.5} max={2} step={0.1} value={rate} onChange={setRate} suffix="×" />
        </Row>
        <Row label="Pitch">
          <Range label="Pitch" min={0.5} max={1.5} step={0.1} value={pitch} onChange={setPitch} />
        </Row>
        {stage !== 'idle' && <p className="note">Stop to change the voice. Speed and pitch apply from the next sentence.</p>}
      </Options>
      <Privacy>This site doesn’t send or save your text. Voices marked “online” are run by your browser’s maker, so the text goes to them.</Privacy>
    </div>
  );
}
