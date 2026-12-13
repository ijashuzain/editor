// Shared parts of the video and audio tools: opening a file, the timeline with its
// two handles, time fields, the video preview, progress with a Stop button, and the
// result with its download.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Pause, Play } from 'lucide-react';
import { track } from '../../analytics';
import { useEditor } from '../../store';
import { DropZone } from '../Tools';
import { Results, downloadBlob } from '../image/Shell';
import { fmtSize } from '../../image/io';
import { closeMedia, isMediaFile, openMedia } from '../../media/probe';
import type { MediaInfo } from '../../media/probe';
import { clampRange, fmtTime, parseTime } from '../../media/time';
import type { Range } from '../../media/time';
import { Canceled } from '../../media/video';
import type { Job, MediaOutput } from '../../media/video';
import './media.css';

/* ---------- opening a file ---------- */

export function useMediaFile(kind: 'video' | 'audio') {
  const [info, setInfo] = useState<MediaInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const toast = useEditor((s) => s.toast);
  const live = useRef(info);
  live.current = info;
  useEffect(() => () => closeMedia(live.current), []);

  const open = async (files: File[]) => {
    const file = files.find((f) => isMediaFile(f, kind));
    if (!file) {
      toast(kind === 'video' ? 'Choose a video file, such as MP4, MOV or WebM.' : 'Choose an audio file, such as MP3, WAV or M4A, or a video.', 'error');
      return;
    }
    setLoading(true);
    try {
      const m = await openMedia(file);
      if (kind === 'video' && !m.video) throw new Error(`${file.name} has no video in it. To cut its sound, use the audio cutter.`);
      if (kind === 'audio' && !m.audio) throw new Error(`${file.name} has no sound in it.`);
      closeMedia(live.current);
      setInfo(m);
    } catch (e) {
      toast((e as Error).message, 'error');
      track('error');
    } finally {
      setLoading(false);
    }
  };
  const clear = () => {
    closeMedia(live.current);
    setInfo(null);
  };
  return { info, loading, open, clear };
}

export function MediaDrop({ kind, label, onFiles, loading, accept }: { kind: 'video' | 'audio'; label: string; onFiles: (f: File[]) => void; loading?: boolean; accept: string }) {
  return (
    <>
      <DropZone
        multiple={false}
        label={label}
        accept={accept}
        hint={kind === 'video' ? 'or click to choose · MP4, MOV, WebM, MKV' : 'or click to choose · MP3, WAV, M4A, OGG, FLAC, or a video'}
        onFiles={onFiles}
      />
      {loading && (
        <p className="busy tool-note">
          <span className="spin" /> Opening…
        </p>
      )}
    </>
  );
}

export function FileCard({ info, onChange, label }: { info: MediaInfo; onChange: () => void; label: string }) {
  const v = info.video;
  return (
    <div className="media-file">
      <div className="merge-info">
        <b>{info.file.name}</b>
        <span className="muted mono">
          {fmtTime(info.duration)}
          {v ? ` · ${v.width} × ${v.height}` : ''} · {fmtSize(info.file.size)}
        </span>
      </div>
      <button className="btn" onClick={onChange}>
        {label}
      </button>
    </div>
  );
}

/* ---------- selection ---------- */

export function useRange(duration: number, initial?: (d: number) => Range) {
  const [range, setRangeRaw] = useState<Range>(() => clampRange(initial ? initial(duration) : { start: 0, end: duration }, duration));
  const setRange = useCallback((r: Range) => setRangeRaw(clampRange(r, duration)), [duration]);
  return [range, setRange] as const;
}

type Drag = { kind: 'start' | 'end' | 'move'; x0: number; r0: Range };

/**
 * A bar the length of the file with two handles for the start and end, a playhead,
 * and whatever is drawn behind it (frames or a waveform). Click to move the playhead.
 */
export function Timeline({
  duration,
  range,
  onRange,
  time,
  onSeek,
  background,
  maxLength,
}: {
  duration: number;
  range: Range;
  onRange: (r: Range, moved: 'start' | 'end' | 'move') => void;
  time?: number;
  onSeek?: (t: number) => void;
  background?: ReactNode;
  /** Longest selection allowed, in seconds. */
  maxLength?: number;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const pct = (t: number) => `${(Math.max(0, Math.min(duration, t)) / duration) * 100}%`;
  const at = (clientX: number) => {
    const b = bar.current!.getBoundingClientRect();
    return (Math.max(0, Math.min(b.width, clientX - b.left)) / b.width) * duration;
  };

  const limit = (r: Range, moved: Drag['kind']): Range => {
    if (!maxLength || r.end - r.start <= maxLength) return r;
    return moved === 'start' ? { start: r.start, end: r.start + maxLength } : { start: r.end - maxLength, end: r.end };
  };

  const down = (kind: Drag['kind']) => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { kind, x0: e.clientX, r0: range };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const b = bar.current!.getBoundingClientRect();
    const dt = ((e.clientX - d.x0) / b.width) * duration;
    if (d.kind === 'start') onRange(limit({ start: d.r0.start + dt, end: d.r0.end }, 'start'), 'start');
    else if (d.kind === 'end') onRange(limit({ start: d.r0.start, end: d.r0.end + dt }, 'end'), 'end');
    else {
      const len = d.r0.end - d.r0.start;
      const start = Math.max(0, Math.min(duration - len, d.r0.start + dt));
      onRange({ start, end: start + len }, 'move');
    }
  };
  const up = () => {
    drag.current = null;
  };

  const key = (kind: 'start' | 'end') => (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 1 : 0.1;
    const dir = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : 0;
    if (!dir) return;
    e.preventDefault();
    const r = kind === 'start' ? { start: range.start + dir * step, end: range.end } : { start: range.start, end: range.end + dir * step };
    onRange(limit(r, kind), kind);
  };

  return (
    <div className="timeline">
      <div
        className="tl-bar"
        ref={bar}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains('tl-bg')) onSeek?.(at(e.clientX));
        }}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <div className="tl-bg">{background}</div>
        <div className="tl-shade" style={{ left: 0, width: pct(range.start) }} />
        <div className="tl-shade" style={{ left: pct(range.end), right: 0 }} />
        <div className="tl-sel" style={{ left: pct(range.start), width: `calc(${pct(range.end)} - ${pct(range.start)})` }} onPointerDown={down('move')} />
        {time !== undefined && <div className="tl-head" style={{ left: pct(time) }} />}
        <div
          className="tl-handle start"
          style={{ left: pct(range.start) }}
          role="slider"
          tabIndex={0}
          aria-label="Start"
          aria-valuemin={0}
          aria-valuemax={duration}
          aria-valuenow={range.start}
          aria-valuetext={fmtTime(range.start)}
          onPointerDown={down('start')}
          onKeyDown={key('start')}
        />
        <div
          className="tl-handle end"
          style={{ left: pct(range.end) }}
          role="slider"
          tabIndex={0}
          aria-label="End"
          aria-valuemin={0}
          aria-valuemax={duration}
          aria-valuenow={range.end}
          aria-valuetext={fmtTime(range.end)}
          onPointerDown={down('end')}
          onKeyDown={key('end')}
        />
      </div>
    </div>
  );
}

function TimeInput({ label, value, onCommit }: { label: string; value: number; onCommit: (t: number) => void }) {
  const [text, setText] = useState(fmtTime(value));
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setText(fmtTime(value));
    setBad(false);
  }, [value]);
  const commit = () => {
    const t = parseTime(text);
    if (t === null) {
      setBad(true);
      return;
    }
    onCommit(t);
  };
  return (
    <label className="time-field">
      <span className="muted">{label}</span>
      <input
        className={`mono${bad ? ' bad' : ''}`}
        inputMode="decimal"
        value={text}
        aria-label={`${label} time`}
        aria-invalid={bad}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
      />
    </label>
  );
}

/** Start and end as text fields, the length, and buttons to use the playhead. */
export function TimeFields({ range, onRange, time, extra }: { range: Range; onRange: (r: Range, moved: 'start' | 'end') => void; time?: number; extra?: ReactNode }) {
  return (
    <div className="time-fields">
      <TimeInput label="Start" value={range.start} onCommit={(t) => onRange({ start: t, end: range.end }, 'start')} />
      <TimeInput label="End" value={range.end} onCommit={(t) => onRange({ start: range.start, end: t }, 'end')} />
      <span className="time-len muted">
        Length <b className="mono">{fmtTime(range.end - range.start)}</b>
      </span>
      {time !== undefined && (
        <span className="time-set">
          <button className="btn" onClick={() => onRange({ start: time, end: range.end }, 'start')}>
            Start here
          </button>
          <button className="btn" onClick={() => onRange({ start: range.start, end: time }, 'end')}>
            End here
          </button>
        </span>
      )}
      {extra}
    </div>
  );
}

/* ---------- video preview ---------- */

/**
 * A <video> for the file, with a "Play selection" button that plays from the start
 * handle and stops at the end handle. Seeks to a handle while it is dragged.
 */
export function useVideoPreview(file: File) {
  const ref = useRef<HTMLVideoElement>(null);
  const [url, setUrl] = useState('');
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const stopAt = useRef<number | null>(null);

  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    setFailed(false);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    let raf = 0;
    const tick = () => {
      setTime(v.currentTime);
      if (stopAt.current !== null && v.currentTime >= stopAt.current) {
        v.pause();
        stopAt.current = null;
      }
      if (!v.paused) raf = requestAnimationFrame(tick);
    };
    const onPlay = () => {
      setPlaying(true);
      raf = requestAnimationFrame(tick);
    };
    const onPause = () => {
      setPlaying(false);
      cancelAnimationFrame(raf);
      setTime(v.currentTime);
    };
    const onSeeked = () => setTime(v.currentTime);
    v.addEventListener('play', onPlay);
    v.addEventListener('pause', onPause);
    v.addEventListener('seeked', onSeeked);
    return () => {
      cancelAnimationFrame(raf);
      v.removeEventListener('play', onPlay);
      v.removeEventListener('pause', onPause);
      v.removeEventListener('seeked', onSeeked);
    };
  }, [url]);

  const seek = (t: number) => {
    const v = ref.current;
    if (!v || failed) return;
    stopAt.current = null;
    v.currentTime = t;
    setTime(t);
  };
  const playRange = (r: Range) => {
    const v = ref.current;
    if (!v || failed) return;
    if (!v.paused) {
      v.pause();
      return;
    }
    v.currentTime = r.start;
    stopAt.current = r.end;
    void v.play().catch(() => setFailed(true));
  };

  const view = (
    <div className="media-stage">
      {failed ? (
        <p className="muted media-nopreview">This browser can’t play this video, so there is no preview. You can still pick the times by typing them.</p>
      ) : (
        <video ref={ref} src={url || undefined} preload="auto" playsInline controls={false} onError={() => setFailed(true)} onClick={(e) => (e.currentTarget.paused ? void e.currentTarget.play() : e.currentTarget.pause())} />
      )}
    </div>
  );
  return { view, time, seek, playRange, playing, failed };
}

export function PlayButton({ playing, onClick, disabled }: { playing: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button className="btn" onClick={onClick} disabled={disabled}>
      {playing ? <Pause size={15} strokeWidth={1.75} /> : <Play size={15} strokeWidth={1.75} />}
      {playing ? 'Pause' : 'Play selection'}
    </button>
  );
}

/* ---------- running a job ---------- */

export function useJob() {
  const [progress, setProgress] = useState<number | null>(null);
  const [label, setLabel] = useState('');
  const [output, setOutput] = useState<MediaOutput | null>(null);
  const job = useRef<Job | null>(null);
  const toast = useEditor((s) => s.toast);

  const run = async (what: string, fn: (job: Job) => Promise<MediaOutput>) => {
    const j: Job = { onProgress: (p) => setProgress(p) };
    job.current = j;
    setOutput(null);
    setLabel(what);
    setProgress(0);
    try {
      const out = await fn(j);
      if (job.current !== j) return;
      setOutput(out);
      downloadBlob(out.name, out.blob);
    } catch (e) {
      if (!(e instanceof Canceled)) {
        console.error(e);
        toast((e as Error).message || 'Something went wrong.', 'error');
        track('error');
      }
    } finally {
      if (job.current === j) {
        job.current = null;
        setProgress(null);
      }
    }
  };
  const cancel = () => job.current?.cancel?.();
  const reset = () => setOutput(null);
  return { progress, label, output, run, cancel, reset, busy: progress !== null };
}

export function Working({ progress, label, onCancel }: { progress: number; label: string; onCancel: () => void }) {
  const pct = Math.round(progress * 100);
  return (
    <div className="media-work" role="status" aria-live="polite">
      <div className="progress-bar">
        <span style={{ width: `${Math.max(3, pct)}%` }} />
      </div>
      <div className="media-work-row">
        <span>
          <span className="spin" /> {label} {pct}%
        </span>
        <button className="btn" onClick={onCancel}>
          Stop
        </button>
      </div>
      <p className="note">Keep this tab open. Your device does the work, so long videos take a while.</p>
    </div>
  );
}

/** The finished file: a preview, its size and the download. */
export function MediaResult({ output, kind }: { output: MediaOutput; kind: 'video' | 'gif' | 'audio' }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const u = URL.createObjectURL(output.blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [output]);
  return (
    <>
      {url && (
        <div className="media-out">
          {kind === 'gif' ? (
            <img src={url} alt="The GIF you made" width={output.width} height={output.height} />
          ) : kind === 'video' ? (
            <video src={url} controls playsInline preload="metadata" />
          ) : (
            <audio src={url} controls preload="metadata" />
          )}
        </div>
      )}
      <Results outputs={[{ ...output, before: output.before || undefined }]} zipName="" />
    </>
  );
}
