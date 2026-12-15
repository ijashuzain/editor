// Screen recorder page. Records a screen, window or tab with the browser's own
// screen sharing (getDisplayMedia) and MediaRecorder. The recording stays in this
// tab until it is downloaded; nothing is uploaded.
//
// The page needs two things from the site's headers (deploy/nginx): blob: in
// media-src so the finished recording can play here, and microphone=(self) in
// Permissions-Policy so a voice-over can be added. Both are set on this page only.

import { useEffect, useRef, useState } from 'react';
import { Circle, Download, Mic, Monitor, Pause, Play, RotateCcw, Square } from 'lucide-react';
import { Check, Options, Row, Seg, downloadBlob } from '../image/Shell';
import * as rec from '../../everyday/recorder';
import { track } from '../../analytics';
import { toast } from './copy';
import './extras.css';

type Stage = 'idle' | 'starting' | 'counting' | 'recording' | 'paused' | 'done';

interface Result {
  blob: Blob;
  url: string;
  name: string;
  ms: number;
  width: number;
  height: number;
}

const isMobile = () =>
  typeof navigator !== 'undefined' && (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent)));

function environment() {
  const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
  return {
    hasDisplayMedia: !!md && typeof md.getDisplayMedia === 'function',
    hasRecorder: typeof MediaRecorder !== 'undefined',
    secure: typeof window === 'undefined' || window.isSecureContext !== false,
    mobile: isMobile(),
  };
}

export default function ScreenRecorder() {
  const [stage, setStage] = useState<Stage>('idle');
  const [systemAudio, setSystemAudio] = useState(true);
  const [mic, setMic] = useState(false);
  const [quality, setQuality] = useState<'standard' | 'high'>('standard');
  const [countIn, setCountIn] = useState(true);
  const [count, setCount] = useState(3);
  const [elapsed, setElapsed] = useState(0);
  const [size, setSize] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  const [notes, setNotes] = useState<string[]>([]);
  const live = useRef<{ streams: MediaStream[]; recorder: MediaRecorder | null; audio: AudioContext | null; chunks: Blob[]; startedAt: number; pausedFor: number; pausedAt: number | null }>({
    streams: [],
    recorder: null,
    audio: null,
    chunks: [],
    startedAt: 0,
    pausedFor: 0,
    pausedAt: null,
  });
  const reason = rec.unsupportedReason(environment());
  const mimeSupported = (t: string) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t);
  const canMp4 = !reason && rec.pickMime((t) => mimeSupported(t) && t.startsWith('video/mp4')) !== null;
  const [format, setFormat] = useState<'mp4' | 'webm'>('mp4');

  const cleanup = () => {
    const l = live.current;
    l.streams.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    l.streams = [];
    void l.audio?.close().catch(() => {});
    l.audio = null;
  };

  // Leaving the page stops sharing; a recording that wasn't downloaded asks first.
  useEffect(() => () => cleanup(), []);
  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);
  useEffect(() => {
    if (stage !== 'recording' && stage !== 'paused' && !(stage === 'done' && result && !downloaded)) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [stage, result, downloaded]);

  useEffect(() => {
    if (stage !== 'recording') return;
    const id = setInterval(() => {
      const l = live.current;
      setElapsed(Date.now() - l.startedAt - l.pausedFor);
    }, 250);
    return () => clearInterval(id);
  }, [stage]);

  const finish = () => {
    const l = live.current;
    if (l.recorder && l.recorder.state !== 'inactive') l.recorder.stop();
    else cleanup();
  };

  const begin = async () => {
    if (reason) return;
    setNotes([]);
    setStage('starting');
    const l = live.current;
    l.chunks = [];
    const extra: string[] = [];
    let display: MediaStream;
    try {
      display = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30, max: 60 } },
        audio: systemAudio,
        // Offer to share tab and system sound where the browser supports it.
        ...({ systemAudio: systemAudio ? 'include' : 'exclude', surfaceSwitching: 'include', selfBrowserSurface: 'exclude' } as object),
      } as DisplayMediaStreamOptions);
    } catch (e) {
      setStage('idle');
      const name = (e as DOMException)?.name;
      if (name !== 'NotAllowedError' && name !== 'AbortError') toast(`Couldn’t start screen sharing. ${(e as Error).message ?? ''}`.trim(), 'error');
      return;
    }
    l.streams = [display];
    const video = display.getVideoTracks()[0];
    const settings = video?.getSettings?.() ?? {};
    const width = settings.width ?? 1920;
    const height = settings.height ?? 1080;

    let voice: MediaStream | null = null;
    if (mic) {
      try {
        voice = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        l.streams.push(voice);
      } catch {
        extra.push('The microphone wasn’t allowed, so this recording has no voice-over.');
      }
    }
    if (systemAudio && display.getAudioTracks().length === 0) extra.push('No screen or tab sound was shared. To include it, tick “Share audio” in the browser’s sharing window.');

    // One audio track: the shared sound, the microphone, or both mixed together.
    const audioTracks: MediaStreamTrack[] = [];
    const sources = [display, voice].filter((s): s is MediaStream => !!s && s.getAudioTracks().length > 0);
    if (sources.length === 1) audioTracks.push(sources[0].getAudioTracks()[0]);
    else if (sources.length > 1) {
      try {
        const ctx = new AudioContext();
        const out = ctx.createMediaStreamDestination();
        sources.forEach((s) => ctx.createMediaStreamSource(s).connect(out));
        l.audio = ctx;
        audioTracks.push(out.stream.getAudioTracks()[0]);
      } catch {
        audioTracks.push(sources[0].getAudioTracks()[0]);
      }
    }
    const stream = new MediaStream([...(video ? [video] : []), ...audioTracks]);

    const mime = rec.pickMime(mimeSupported, canMp4 ? format : 'webm');
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: rec.videoBitrate(quality, width, height), audioBitsPerSecond: 128_000 });
    } catch (e) {
      cleanup();
      setStage('idle');
      toast(`This browser couldn’t start recording. ${(e as Error).message ?? ''}`.trim(), 'error');
      return;
    }
    l.recorder = recorder;
    setSize(0);
    recorder.ondataavailable = (e) => {
      if (e.data.size) {
        l.chunks.push(e.data);
        setSize((s) => s + e.data.size);
      }
    };
    recorder.onstop = () => {
      const ms = Date.now() - l.startedAt - l.pausedFor - (l.pausedAt ? Date.now() - l.pausedAt : 0);
      const type = recorder.mimeType || mime || 'video/webm';
      const blob = new Blob(l.chunks, { type: type.split(';')[0] });
      l.chunks = [];
      l.recorder = null;
      cleanup();
      if (!blob.size) {
        setStage('idle');
        toast('Nothing was recorded. Try again.', 'error');
        return;
      }
      setResult({ blob, url: URL.createObjectURL(blob), name: rec.fileName(new Date(), type), ms, width, height });
      setDownloaded(false);
      setStage('done');
      track('file');
    };
    // Stopping from the browser's own "Stop sharing" bar ends the recording too.
    video?.addEventListener('ended', finish);
    setNotes(extra);

    const go = () => {
      if (video?.readyState === 'ended') {
        cleanup();
        setStage('idle');
        return;
      }
      l.startedAt = Date.now();
      l.pausedFor = 0;
      l.pausedAt = null;
      setElapsed(0);
      recorder.start(1000);
      setStage('recording');
    };
    if (countIn) {
      setStage('counting');
      for (let i = 3; i > 0; i--) {
        setCount(i);
        await new Promise((r) => setTimeout(r, 1000));
        if (video?.readyState === 'ended') break;
      }
    }
    go();
  };

  const togglePause = () => {
    const l = live.current;
    const r = l.recorder;
    if (!r) return;
    if (r.state === 'recording') {
      r.pause();
      l.pausedAt = Date.now();
      setStage('paused');
    } else if (r.state === 'paused') {
      r.resume();
      if (l.pausedAt) l.pausedFor += Date.now() - l.pausedAt;
      l.pausedAt = null;
      setStage('recording');
    }
  };

  const download = () => {
    if (!result) return;
    downloadBlob(result.name, result.blob);
    setDownloaded(true);
  };

  const again = () => {
    if (result && !downloaded && !confirm('Start again? The recording you haven’t downloaded will be lost.')) return;
    setResult(null);
    setStage('idle');
    setNotes([]);
  };

  if (reason) {
    return (
      <div className="ev xt">
        <div className="rec-unsupported">
          <Monitor size={28} strokeWidth={1.25} className="muted" />
          <p>{reason}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="ev xt rec">
      {(stage === 'idle' || stage === 'starting') && (
        <>
          <Options>
            <Row label="Sound">
              <div className="xt-checks">
                <Check checked={systemAudio} onChange={setSystemAudio}>
                  Record the sound of the tab or screen
                </Check>
                <Check checked={mic} onChange={setMic}>
                  Record my microphone (voice-over)
                </Check>
              </div>
            </Row>
            <Row label="Quality">
              <Seg label="Quality" value={quality} options={[{ id: 'standard', label: 'Standard' }, { id: 'high', label: 'High' }]} onChange={setQuality} />
            </Row>
            <Row label="Format" hint={canMp4 ? 'MP4 plays almost everywhere. WebM files are often smaller.' : 'This browser records WebM. It plays in Chrome, Firefox, Edge and VLC.'}>
              <Seg
                label="Format"
                value={canMp4 ? format : 'webm'}
                options={[
                  { id: 'mp4', label: 'MP4', disabled: !canMp4 },
                  { id: 'webm', label: 'WebM' },
                ]}
                onChange={setFormat}
              />
            </Row>
            <Row label="">
              <Check checked={countIn} onChange={setCountIn}>
                Count down 3 seconds before recording starts
              </Check>
            </Row>
          </Options>
          <div className="tool-actions centered">
            <button className="btn primary pomo-go" onClick={() => void begin()} disabled={stage === 'starting'}>
              <Circle size={16} strokeWidth={2} fill="currentColor" /> {stage === 'starting' ? 'Choose what to share…' : 'Start recording'}
            </button>
          </div>
          <p className="note rec-note">
            Your browser asks which screen, window or tab to share. The recording is made on this device and never uploaded. Stop it here or with the browser’s Stop sharing button.
          </p>
        </>
      )}

      {stage === 'counting' && (
        <div className="rec-count" aria-live="assertive">
          <span className="rec-count-n mono">{count}</span>
          <span className="muted">Recording starts in…</span>
        </div>
      )}

      {(stage === 'recording' || stage === 'paused') && (
        <div className="rec-live">
          <div className={`rec-badge${stage === 'paused' ? ' paused' : ''}`}>
            <span className="rec-dot" /> {stage === 'paused' ? 'Paused' : 'Recording'}
          </div>
          <div className="xt-watch mono" role="timer">
            {rec.duration(elapsed)}
          </div>
          <p className="muted rec-size">
            {rec.formatBytes(size)} so far {mic && live.current.streams.length > 1 && <><Mic size={13} strokeWidth={1.5} /> microphone on</>}
          </p>
          <div className="pomo-acts">
            <button className="btn outline xt-side" onClick={togglePause}>
              {stage === 'paused' ? <Play size={16} strokeWidth={1.5} /> : <Pause size={16} strokeWidth={1.5} />}
              {stage === 'paused' ? 'Resume' : 'Pause'}
            </button>
            <button className="btn primary pomo-go rec-stop" onClick={finish}>
              <Square size={15} strokeWidth={2} fill="currentColor" /> Stop
            </button>
          </div>
        </div>
      )}

      {stage === 'done' && result && (
        <div className="rec-done">
          <video className="rec-video" src={result.url} controls playsInline />
          <p className="muted rec-meta">
            {rec.duration(result.ms)} · {result.width}×{result.height} · {rec.formatBytes(result.blob.size)} · {rec.extensionFor(result.blob.type).toUpperCase()}
          </p>
          <div className="tool-actions centered">
            <button className="btn primary" onClick={download}>
              <Download size={15} strokeWidth={1.5} /> Download
            </button>
            <button className="btn" onClick={again}>
              <RotateCcw size={15} strokeWidth={1.5} /> Record again
            </button>
          </div>
        </div>
      )}

      {notes.map((n) => (
        <p key={n} className="note rec-warn">
          {n}
        </p>
      ))}
    </div>
  );
}
