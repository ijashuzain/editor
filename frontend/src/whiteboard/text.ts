// Text measuring and wrapping. SVG has no automatic wrapping, so lines are laid out
// here, the same way on screen and in exports.

import { FONT, LINE_HEIGHT, STICKY_PAD } from './types';
import type { StickyEl, TextEl } from './types';

export type Measure = (text: string, fontSize: number) => number;

let ctx: CanvasRenderingContext2D | null | undefined;

/** Width of one line of text in the board font. Estimates when no canvas is available (tests, prerender). */
export const measure: Measure = (text, fontSize) => {
  if (ctx === undefined) ctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
  if (!ctx) return text.length * fontSize * 0.55;
  ctx.font = `${fontSize}px ${FONT}`;
  return ctx.measureText(text).width;
};

/** Size of a free text element. Empty text keeps the width of one character so the caret has room. */
export function textSize(text: string, fontSize: number, m: Measure = measure) {
  const lines = text.split('\n');
  const w = Math.max(fontSize * 0.6, ...lines.map((l) => m(l, fontSize)));
  return { w: Math.ceil(w), h: Math.ceil(lines.length * fontSize * LINE_HEIGHT) };
}

export function withText(el: TextEl, text: string, fontSize = el.fontSize, m: Measure = measure): TextEl {
  return { ...el, text, fontSize, ...textSize(text, fontSize, m) };
}

/** Break text into lines no wider than `width`, breaking long words when they must be. */
export function wrap(text: string, fontSize: number, width: number, m: Measure = measure): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (let word of para.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (m(next, fontSize) <= width) {
        line = next;
        continue;
      }
      if (line) out.push(line);
      // A word wider than the line is broken by characters.
      while (word.length > 1 && m(word, fontSize) > width) {
        let cut = word.length - 1;
        while (cut > 1 && m(word.slice(0, cut), fontSize) > width) cut--;
        out.push(word.slice(0, cut));
        word = word.slice(cut);
      }
      line = word;
    }
    out.push(line);
  }
  return out;
}

/** Lines and font size for a sticky note: the largest size, up to 20px, whose text fits the note. */
export function stickyLayout(el: StickyEl, m: Measure = measure) {
  const width = Math.max(10, el.w - STICKY_PAD * 2);
  const height = Math.max(10, el.h - STICKY_PAD * 2);
  let fontSize = 20;
  let lines = wrap(el.text, fontSize, width, m);
  while (fontSize > 9 && lines.length * fontSize * LINE_HEIGHT > height) {
    fontSize -= 1;
    lines = wrap(el.text, fontSize, width, m);
  }
  return { fontSize, lines };
}
