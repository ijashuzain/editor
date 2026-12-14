// Runs one regex test off the main thread. The page ends this worker and starts a
// new one when a run takes too long, which is the only way to stop a pattern that
// backtracks forever.

import { compile, run } from './regex';

const post = (m: unknown) => (self as unknown as { postMessage(m: unknown): void }).postMessage(m);

self.onmessage = (e: MessageEvent<{ id: number; pattern: string; flags: string; text: string; replacement?: string }>) => {
  const { id, pattern, flags, text, replacement } = e.data;
  const c = compile(pattern, flags);
  if ('error' in c) {
    post({ id, error: c.error });
    return;
  }
  try {
    post({ id, result: run(c.re, text, replacement) });
  } catch (err) {
    post({ id, error: (err as Error).message });
  }
};
