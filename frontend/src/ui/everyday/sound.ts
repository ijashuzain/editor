// Sounds and alerts for the timers, made in the browser (no sound files).

let audio: AudioContext | null = null;

/** Browsers only play sound that a click allowed, so call this from the click that starts a timer. */
export function unlockAudio() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    /* no sound available */
  }
}

/** A soft bell: `rings` two-note chimes in a row. */
export function bell(rings = 1) {
  try {
    audio ??= new AudioContext();
    const ctx = audio;
    void ctx.resume();
    for (let r = 0; r < rings; r++) {
      [0, 0.35].forEach((delay, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = i ? 660 : 880;
        const t = ctx.currentTime + r * 1.6 + delay;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
        o.connect(g).connect(ctx.destination);
        o.start(t);
        o.stop(t + 1.5);
      });
    }
  } catch {
    /* no sound available */
  }
}

export function notify(title: string, body: string, tag: string) {
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification(title, { body, tag });
  } catch {
    /* some mobile browsers only allow notifications from a service worker */
  }
}

/** Asks for notification permission; true when allowed. */
export async function allowNotifications(): Promise<boolean | 'unsupported'> {
  if (typeof Notification === 'undefined') return 'unsupported';
  const p = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
  return p === 'granted';
}

/** Full screen for one element, or back out of it. */
export function toggleFullscreen(el: HTMLElement | null) {
  try {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el?.requestFullscreen?.();
  } catch {
    /* not allowed here */
  }
}

/** Keys for a tool, unless the visitor is typing in a field or pressing a button. */
export function shortcuts(map: Record<string, () => void>) {
  return (e: KeyboardEvent) => {
    const el = e.target as HTMLElement;
    if (e.metaKey || e.ctrlKey || e.altKey || el?.closest?.('input, textarea, select, button, [contenteditable]')) return;
    const fn = map[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (fn) {
      e.preventDefault();
      fn();
    }
  };
}

export function loadJson<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}

export function saveJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode: keep going without saving */
  }
}
