// The four video and audio tools.

import { useEffect, useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { Check, Num, Options, Privacy, Row, Seg } from '../image/Shell';
import { AUDIO_ACCEPT, NO_DECODE, VIDEO_ACCEPT, hasWebCodecs } from '../../media/probe';
import type { MediaInfo } from '../../media/probe';
import { RESOLUTIONS, compressVideo, thumbnails, trimVideo, trimContainer } from '../../media/video';
import type { CompressLevel } from '../../media/video';
import { GIF_MAX_SECONDS, gifSize, videoToGif } from '../../media/gif';
import { audioFormats, cutAudio, decodeAudio, defaultAudioFormat, peaks, pcmDuration } from '../../media/audio';
import type { AudioFormat, Pcm } from '../../media/audio';
import { fmtTime } from '../../media/time';
import type { Range } from '../../media/time';
import { FileCard, MediaDrop, MediaResult, PlayButton, TimeFields, Timeline, Working, useJob, useMediaFile, useRange, useVideoPreview } from './Shell';

const PRIVATE_VIDEO = 'Your video never leaves your device. Everything happens in your browser.';

/** Shown instead of a tool when the browser has no WebCodecs at all. */
function NoCodecs() {
  return <p className="note media-warn">This browser can’t process video. Use the latest Chrome, Edge, Firefox or Safari.</p>;
}

/** Frames from the video, drawn behind the timeline. */
function Filmstrip({ info }: { info: MediaInfo }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let alive = true;
    thumbnails(info, 10)
      .then((cs) => {
        if (!alive || !host.current) return;
        cs.forEach((c) => c.classList.add('tl-frame'));
        host.current.replaceChildren(...cs);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [info]);
  return <div className="tl-strip" ref={host} />;
}

/** The video preview, the timeline under it and the time fields. */
function VideoRange({ info, range, setRange, maxLength }: { info: MediaInfo; range: Range; setRange: (r: Range) => void; maxLength?: number }) {
  const p = useVideoPreview(info.file);
  const change = (r: Range, moved: 'start' | 'end' | 'move') => {
    const clamped = maxLength && r.end - r.start > maxLength ? (moved === 'start' ? { start: r.start, end: r.start + maxLength } : { start: r.end - maxLength, end: r.end }) : r;
    setRange(clamped);
    p.seek(moved === 'end' ? clamped.end : clamped.start);
  };
  return (
    <>
      {p.view}
      <Timeline duration={info.duration} range={range} onRange={change} time={p.time} onSeek={p.seek} background={<Filmstrip info={info} />} maxLength={maxLength} />
      <TimeFields range={range} onRange={change} time={p.failed ? undefined : p.time} extra={<PlayButton playing={p.playing} onClick={() => p.playRange(range)} disabled={p.failed} />} />
    </>
  );
}

/* ---------- trim video ---------- */

export function TrimVideo() {
  const { info, loading, open, clear } = useMediaFile('video');
  if (!info) return <MediaDrop kind="video" label="Drop a video to trim" accept={VIDEO_ACCEPT} onFiles={open} loading={loading} />;
  return <TrimVideoFile key={info.file.name + info.file.size} info={info} onChange={clear} />;
}

function TrimVideoFile({ info, onChange }: { info: MediaInfo; onChange: () => void }) {
  const [range, setRange] = useRange(info.duration);
  // Exact needs the browser to decode and encode; Fast only copies, so it works everywhere.
  const exactOk = hasWebCodecs() && !!info.video?.canDecode;
  const [mode, setMode] = useState<'exact' | 'fast'>(exactOk ? 'exact' : 'fast');
  const [mute, setMute] = useState(false);
  const job = useJob();
  useEffect(() => job.reset(), [range.start, range.end, mode, mute]); // eslint-disable-line react-hooks/exhaustive-deps

  const ext = trimContainer(info.container).toUpperCase();
  return (
    <>
      <FileCard info={info} onChange={onChange} label="Change video" />
      <VideoRange info={info} range={range} setRange={setRange} />
      <Options>
        <Row label="Cut" hint={mode === 'exact' ? 'Cuts exactly where you put the handles. Re-encodes the clip at high quality.' : 'No re-encoding and no quality loss. The clip starts at the key frame before your start, which can be a few seconds earlier.'}>
          <Seg
            label="Cut"
            value={mode}
            onChange={setMode}
            options={[
              { id: 'exact', label: 'Exact', disabled: !exactOk },
              { id: 'fast', label: 'Fast, no quality loss' },
            ]}
          />
        </Row>
        <Row label="Sound">
          <Check checked={mute} onChange={setMute}>
            Remove sound
          </Check>
        </Row>
        <Row label="Saved as">
          <span className="muted">{ext}, like the original</span>
        </Row>
      </Options>
      {job.busy ? (
        <Working progress={job.progress!} label={job.label} onCancel={job.cancel} />
      ) : job.output ? (
        <MediaResult output={job.output} kind="video" />
      ) : (
        <div className="tool-actions centered">
          <button className="btn primary big" onClick={() => job.run('Trimming…', (j) => trimVideo(info, { range, mode, mute }, j))}>
            <Download size={15} strokeWidth={1.75} /> Trim video ({fmtTime(range.end - range.start)})
          </button>
        </div>
      )}
      <Privacy>{PRIVATE_VIDEO}</Privacy>
    </>
  );
}

/* ---------- compress video ---------- */

export function CompressVideo() {
  const { info, loading, open, clear } = useMediaFile('video');
  if (!hasWebCodecs()) return <NoCodecs />;
  if (!info) return <MediaDrop kind="video" label="Drop a video to compress" accept={VIDEO_ACCEPT} onFiles={open} loading={loading} />;
  return <CompressVideoFile key={info.file.name + info.file.size} info={info} onChange={clear} />;
}

function CompressVideoFile({ info, onChange }: { info: MediaInfo; onChange: () => void }) {
  const [level, setLevel] = useState<CompressLevel>('balanced');
  const [res, setRes] = useState<number | 'original'>('original');
  const [fps, setFps] = useState<number | 'original'>('original');
  const [mute, setMute] = useState(false);
  const [aim, setAim] = useState(false);
  const sizeMb = info.file.size / 1e6;
  const [targetMb, setTargetMb] = useState(() => Math.max(1, Math.round(sizeMb / 3)));
  const job = useJob();
  useEffect(() => job.reset(), [level, res, fps, mute, aim, targetMb]); // eslint-disable-line react-hooks/exhaustive-deps

  const short = Math.min(info.video!.width, info.video!.height);
  const resOptions = [{ id: 'original' as const, label: `Original (${short}p)` }, ...RESOLUTIONS.filter((r) => r < short).map((r) => ({ id: r, label: `${r}p` }))];

  return (
    <>
      <FileCard info={info} onChange={onChange} label="Change video" />
      {!info.video?.canDecode && <p className="note media-warn">{NO_DECODE}</p>}
      <Options>
        <Row label="Aim for">
          <Seg
            label="Aim for"
            value={aim ? 'size' : 'quality'}
            onChange={(v) => setAim(v === 'size')}
            options={[
              { id: 'quality', label: 'A quality' },
              { id: 'size', label: 'A file size' },
            ]}
          />
        </Row>
        {aim ? (
          <Row label="Target size" hint={`The original is ${sizeMb.toFixed(1)} MB. The result comes out close to this.`}>
            <Num label="Target size" value={targetMb} onChange={setTargetMb} min={1} max={Math.max(2, Math.ceil(sizeMb))} suffix="MB" />
          </Row>
        ) : (
          <Row label="Quality">
            <Seg
              label="Quality"
              value={level}
              onChange={setLevel}
              options={[
                { id: 'small', label: 'Small file' },
                { id: 'balanced', label: 'Balanced' },
                { id: 'high', label: 'High quality' },
              ]}
            />
          </Row>
        )}
        <Row label="Resolution">
          <Seg label="Resolution" value={res} onChange={setRes} options={resOptions} />
        </Row>
        <Row label="Frame rate">
          <Seg
            label="Frame rate"
            value={fps}
            onChange={setFps}
            options={[
              { id: 'original', label: 'Original' },
              { id: 30, label: '30 fps' },
              { id: 24, label: '24 fps' },
            ]}
          />
        </Row>
        {info.audio && (
          <Row label="Sound">
            <Check checked={mute} onChange={setMute}>
              Remove sound
            </Check>
          </Row>
        )}
      </Options>
      {job.busy ? (
        <Working progress={job.progress!} label={job.label} onCancel={job.cancel} />
      ) : job.output ? (
        <MediaResult output={job.output} kind="video" />
      ) : (
        <div className="tool-actions centered">
          <button
            className="btn primary big"
            disabled={!info.video?.canDecode}
            onClick={() => job.run('Compressing…', (j) => compressVideo(info, { level, resolution: res, fps, mute, targetBytes: aim ? targetMb * 1e6 : undefined }, j))}
          >
            <Download size={15} strokeWidth={1.75} /> Compress video
          </button>
        </div>
      )}
      <Privacy>{PRIVATE_VIDEO}</Privacy>
    </>
  );
}

/* ---------- video to GIF ---------- */

export function VideoToGif() {
  const { info, loading, open, clear } = useMediaFile('video');
  if (!hasWebCodecs()) return <NoCodecs />;
  if (!info) return <MediaDrop kind="video" label="Drop a video to make a GIF" accept={VIDEO_ACCEPT} onFiles={open} loading={loading} />;
  return <GifFile key={info.file.name + info.file.size} info={info} onChange={clear} />;
}

function GifFile({ info, onChange }: { info: MediaInfo; onChange: () => void }) {
  const [range, setRange] = useRange(info.duration, (d) => ({ start: 0, end: Math.min(d, 5) }));
  const [width, setWidth] = useState<number | 'original'>(480);
  const [fps, setFps] = useState(12);
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(true);
  const job = useJob();
  useEffect(() => job.reset(), [range.start, range.end, width, fps, speed, loop]); // eslint-disable-line react-hooks/exhaustive-deps

  const v = info.video!;
  const size = gifSize(v.width, v.height, width);
  const frames = Math.floor((range.end - range.start) * fps);
  // A rough guess from typical GIFs: about 0.35 bytes per pixel per frame after compression.
  const guessMb = (size.w * size.h * frames * 0.35) / 1e6;
  const widths = [320, 480, 640].filter((w) => w < v.width);

  return (
    <>
      <FileCard info={info} onChange={onChange} label="Change video" />
      {!v.canDecode && <p className="note media-warn">{NO_DECODE}</p>}
      <VideoRange info={info} range={range} setRange={setRange} maxLength={GIF_MAX_SECONDS} />
      <Options>
        <Row label="Width">
          <Seg label="Width" value={width} onChange={setWidth} options={[...widths.map((w) => ({ id: w, label: `${w}px` })), { id: 'original' as const, label: `Original${v.width > 800 ? ' (800px)' : ''}` }]} />
        </Row>
        <Row label="Smoothness">
          <Seg
            label="Frames per second"
            value={fps}
            onChange={setFps}
            options={[
              { id: 8, label: '8 fps' },
              { id: 12, label: '12 fps' },
              { id: 15, label: '15 fps' },
              { id: 20, label: '20 fps' },
              { id: 25, label: '25 fps' },
            ]}
          />
        </Row>
        <Row label="Speed">
          <Seg
            label="Speed"
            value={speed}
            onChange={setSpeed}
            options={[
              { id: 0.5, label: '0.5×' },
              { id: 1, label: '1×' },
              { id: 1.5, label: '1.5×' },
              { id: 2, label: '2×' },
            ]}
          />
        </Row>
        <Row label="Repeat">
          <Check checked={loop} onChange={setLoop}>
            Loop forever
          </Check>
        </Row>
        <Row label="">
          <span className="note">
            {size.w} × {size.h} · {frames} frames · about {guessMb < 1 ? `${Math.max(0.1, guessMb).toFixed(1)}` : Math.round(guessMb)} MB
          </span>
        </Row>
      </Options>
      {job.busy ? (
        <Working progress={job.progress!} label={job.label} onCancel={job.cancel} />
      ) : job.output ? (
        <MediaResult output={job.output} kind="gif" />
      ) : (
        <div className="tool-actions centered">
          <button className="btn primary big" disabled={!v.canDecode} onClick={() => job.run('Making GIF…', (j) => videoToGif(info, { range, fps, width, loop, speed }, j))}>
            <Download size={15} strokeWidth={1.75} /> Make GIF
          </button>
        </div>
      )}
      <Privacy>{PRIVATE_VIDEO}</Privacy>
    </>
  );
}

/* ---------- audio cutter ---------- */

export function CutAudio() {
  const { info, loading, open, clear } = useMediaFile('audio');
  if (!info) return <MediaDrop kind="audio" label="Drop an audio file to cut" accept={AUDIO_ACCEPT} onFiles={open} loading={loading} />;
  return <CutAudioFile key={info.file.name + info.file.size} info={info} onChange={clear} />;
}

function Waveform({ pcm }: { pcm: Pcm }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const data = useMemo(() => peaks(pcm, 600), [pcm]);
  useEffect(() => {
    const c = ref.current!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = (c.width = Math.round(c.clientWidth * dpr) || 600);
    const h = (c.height = Math.round(c.clientHeight * dpr) || 64);
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = getComputedStyle(c).color;
    const bw = w / data.length;
    for (let i = 0; i < data.length; i++) {
      const bh = Math.max(1, data[i] * (h - 4));
      ctx.fillRect(i * bw, (h - bh) / 2, Math.max(1, bw - 0.5), bh);
    }
  }, [data]);
  return <canvas className="tl-wave" ref={ref} />;
}

/** Plays part of the decoded sound with Web Audio, with the fades applied. */
function usePcmPlayer(pcm: Pcm | null) {
  const ctx = useRef<AudioContext | null>(null);
  const node = useRef<AudioBufferSourceNode | null>(null);
  const started = useRef<{ at: number; from: number } | null>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(
    () => () => {
      node.current?.stop();
      void ctx.current?.close();
    },
    [],
  );
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      if (ctx.current && started.current) setTime(started.current.from + ctx.current.currentTime - started.current.at);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const stop = () => {
    node.current?.stop();
    node.current = null;
  };
  const play = (r: Range, fadeIn: number, fadeOut: number) => {
    if (!pcm) return;
    if (node.current) {
      stop();
      return;
    }
    ctx.current ??= new AudioContext();
    const ac = ctx.current;
    void ac.resume();
    const from = Math.round(r.start * pcm.sampleRate);
    const len = Math.max(1, Math.round((r.end - r.start) * pcm.sampleRate));
    const buf = ac.createBuffer(pcm.channels.length, len, pcm.sampleRate);
    pcm.channels.forEach((c, i) => buf.copyToChannel(c.subarray(from, from + len), i));
    const src = ac.createBufferSource();
    src.buffer = buf;
    const gain = ac.createGain();
    const t0 = ac.currentTime + 0.02;
    const dur = len / pcm.sampleRate;
    const fi = Math.min(fadeIn, dur / 2);
    const fo = Math.min(fadeOut, dur - fi);
    gain.gain.setValueAtTime(fi ? 0 : 1, t0);
    if (fi) gain.gain.linearRampToValueAtTime(1, t0 + fi);
    if (fo) {
      gain.gain.setValueAtTime(1, t0 + dur - fo);
      gain.gain.linearRampToValueAtTime(0, t0 + dur);
    }
    src.connect(gain).connect(ac.destination);
    src.onended = () => {
      if (node.current === src) node.current = null;
      setPlaying(false);
      setTime(r.start);
    };
    src.start(t0);
    node.current = src;
    started.current = { at: t0, from: r.start };
    setPlaying(true);
  };
  return { time, playing, play, stop };
}

const FADES = [0, 0.5, 1, 2, 3];

function CutAudioFile({ info, onChange }: { info: MediaInfo; onChange: () => void }) {
  const [pcm, setPcm] = useState<Pcm | null>(null);
  const [decoding, setDecoding] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [formats, setFormats] = useState<AudioFormat[]>(['mp3', 'wav']);
  const [format, setFormat] = useState<AudioFormat>(() => defaultAudioFormat(info, ['mp3', 'wav']));
  const [fadeIn, setFadeIn] = useState(0);
  const [fadeOut, setFadeOut] = useState(0);
  const [range, setRange] = useRange(info.duration);
  const player = usePcmPlayer(pcm);
  const job = useJob();
  useEffect(() => job.reset(), [range.start, range.end, fadeIn, fadeOut, format]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let alive = true;
    audioFormats().then((f) => {
      if (!alive) return;
      setFormats(f);
      setFormat(defaultAudioFormat(info, f));
    });
    decodeAudio(info, { onProgress: (p) => alive && setDecoding(p) })
      .then((p) => alive && setPcm(p))
      .catch((e) => alive && setError((e as Error).message));
    return () => {
      alive = false;
    };
  }, [info]);

  // The decoded length is exact; the file's own length can be off by a fraction.
  const duration = pcm ? pcmDuration(pcm) : info.duration;
  const change = (r: Range) => {
    player.stop();
    setRange(r);
  };

  return (
    <>
      <FileCard info={info} onChange={onChange} label="Change file" />
      {error ? (
        <p className="note media-warn">{error}</p>
      ) : !pcm ? (
        <p className="busy tool-note">
          <span className="spin" /> Reading the sound… {Math.round(decoding * 100)}%
        </p>
      ) : (
        <>
          <Timeline duration={duration} range={range} onRange={change} time={player.playing ? player.time : undefined} background={<Waveform pcm={pcm} />} />
          <TimeFields range={range} onRange={change} extra={<PlayButton playing={player.playing} onClick={() => player.play(range, fadeIn, fadeOut)} />} />
          <Options>
            <Row label="Fade in">
              <Seg label="Fade in" value={fadeIn} onChange={setFadeIn} options={FADES.map((f) => ({ id: f, label: f ? `${f} s` : 'None' }))} />
            </Row>
            <Row label="Fade out">
              <Seg label="Fade out" value={fadeOut} onChange={setFadeOut} options={FADES.map((f) => ({ id: f, label: f ? `${f} s` : 'None' }))} />
            </Row>
            <Row label="Save as" hint={format === 'wav' ? 'Exact copy of the sound, larger file.' : format === 'm4a' ? 'AAC at 192 kbps. Best for iPhone ringtones and Apple devices.' : '192 kbps. Plays everywhere.'}>
              <Seg
                label="Save as"
                value={format}
                onChange={setFormat}
                options={formats.map((f) => ({ id: f, label: f.toUpperCase() }))}
              />
            </Row>
          </Options>
          {job.busy ? (
            <Working progress={job.progress!} label={job.label} onCancel={job.cancel} />
          ) : job.output ? (
            <MediaResult output={job.output} kind="audio" />
          ) : (
            <div className="tool-actions centered">
              <button className="btn primary big" onClick={() => job.run('Saving…', (j) => cutAudio(info.file, pcm, { range, fadeIn, fadeOut, format, bitrate: 192_000 }, j))}>
                <Download size={15} strokeWidth={1.75} /> Cut audio ({fmtTime(range.end - range.start)})
              </button>
            </div>
          )}
        </>
      )}
      <Privacy>Your audio never leaves your device. Everything happens in your browser.</Privacy>
    </>
  );
}
