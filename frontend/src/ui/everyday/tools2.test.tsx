// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { ReactElement } from 'react';
import JsBarcode from 'jsbarcode';
import Barcode from './Barcode';
import QrScanner from './QrScanner';
import TypingTest from './TypingTest';
import TextToSpeech from './TextToSpeech';
import { FORMATS, checkValue } from '../../everyday/barcode';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

function mount(el: ReactElement) {
  const div = document.createElement('div');
  document.body.appendChild(div);
  const root = createRoot(div);
  act(() => root.render(el));
  return {
    div,
    done: () => {
      act(() => root.unmount());
      div.remove();
    },
  };
}
function type(input: HTMLInputElement | HTMLTextAreaElement, text: string) {
  const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const button = (div: HTMLElement, text: string) => [...div.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

// jsdom has no canvas; JsBarcode only measures text with it.
const measureOnly = () =>
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ font: '', measureText: (t: string) => ({ width: t.length * 10 }) } as any);

describe('everyday tool pages, part 2', () => {
  it('draws a barcode and explains a wrong check digit', () => {
    const spy = measureOnly();
    const { div, done } = mount(<Barcode />);
    expect(div.querySelectorAll('.bc-svg rect').length).toBeGreaterThan(10);
    act(() => button(div, 'EAN-13').click());
    const input = div.querySelector<HTMLInputElement>('input.text-field')!;
    expect(input.value).toBe('590123412345');
    expect(div.querySelector('.bc-note')?.textContent).toBe('Check digit 7 added.');
    type(input, '5901234123450');
    expect(div.querySelector('.bc-msg')?.textContent).toMatch(/should be 7/);
    expect(button(div, 'Download PNG').disabled).toBe(true);
    done();
    spy.mockRestore();
  });

  it('draws every format’s example with JsBarcode', () => {
    const spy = measureOnly();
    for (const f of FORMATS) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const v = checkValue(f.id, f.example);
      let valid = false;
      JsBarcode(svg, v.ok ? v.value : '', { format: f.id, valid: (ok: boolean) => (valid = ok) });
      expect(valid, f.id).toBe(true);
      expect(svg.querySelectorAll('rect').length, f.id).toBeGreaterThan(5);
    }
    spy.mockRestore();
  });

  it('asks for a picture to scan', () => {
    const { div, done } = mount(<QrScanner />);
    expect(div.querySelector('.drop')?.textContent).toContain('Drop a picture with a QR code');
    done();
  });

  it('starts the typing test on the first key and colours mistakes', () => {
    const { div, done } = mount(<TypingTest />);
    const chars = [...div.querySelectorAll('.ty-ch')].map((c) => c.textContent).join('');
    const box = div.querySelector<HTMLTextAreaElement>('textarea.ty-input')!;
    expect(div.querySelector('.ty-start')).toBeTruthy();
    type(box, chars.slice(0, 5) + '#');
    expect(div.querySelector('.ty-start')).toBeNull();
    expect(div.querySelectorAll('.ty-ch.correct')).toHaveLength(5);
    expect(div.querySelectorAll('.ty-ch.wrong')).toHaveLength(1);
    act(() => button(div, 'Restart').click());
    expect(div.querySelectorAll('.ty-ch.correct')).toHaveLength(0);
    done();
  });

  it('ends the test when time is up, and shows speed only after a few seconds', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const { div, done } = mount(<TypingTest />);
    act(() => button(div, '15 s').click());
    const chars = [...div.querySelectorAll('.ty-ch')].map((c) => c.textContent).join('');
    type(div.querySelector<HTMLTextAreaElement>('textarea.ty-input')!, chars.slice(0, 10));
    expect(div.querySelector('.ty-stats')?.textContent).toContain('– WPM');
    act(() => vi.advanceTimersByTime(5000));
    expect(div.querySelector('.ty-stats')?.textContent).toMatch(/10 s.*24 WPM/);
    type(div.querySelector<HTMLTextAreaElement>('textarea.ty-input')!, chars.slice(0, 20));
    act(() => vi.advanceTimersByTime(10_100));
    expect(div.querySelector('.ty-big .mono')?.textContent).toBe('16');
    done();
    vi.useRealTimers();
  });

  it('shows a result when the whole text is typed', () => {
    const { div, done } = mount(<TypingTest />);
    const chars = [...div.querySelectorAll('.ty-ch')].map((c) => c.textContent).join('');
    type(div.querySelector<HTMLTextAreaElement>('textarea.ty-input')!, chars);
    expect(div.querySelector('.ty-result')).toBeTruthy();
    expect(div.querySelector('.ty-grid')?.textContent).toContain('100%');
    expect(JSON.parse(localStorage.getItem('editor-typing-best')!)['60'].accuracy).toBe(100);
    done();
  });

  it('explains when the browser has no voices', () => {
    const { div, done } = mount(<TextToSpeech />);
    expect(div.textContent).toMatch(/can’t read text aloud/);
    done();
  });

  it('reads text aloud piece by piece', () => {
    const spoken: string[] = [];
    const synth = {
      getVoices: () => [{ name: 'Amy', lang: 'en-US', default: true, localService: true, voiceURI: 'amy' }],
      addEventListener: () => {},
      removeEventListener: () => {},
      speak: (u: { text: string; onstart?: () => void; onend?: () => void }) => {
        spoken.push(u.text);
        u.onstart?.();
        setTimeout(() => u.onend?.(), 0);
      },
      cancel: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
    };
    vi.stubGlobal('speechSynthesis', synth);
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        text: string;
        constructor(t: string) {
          this.text = t;
        }
      },
    );
    (window as any).speechSynthesis = synth;
    const { div, done } = mount(<TextToSpeech />);
    type(div.querySelector<HTMLTextAreaElement>('textarea.tts-area')!, 'One. Two.');
    act(() => button(div, 'Play').click());
    expect(spoken).toEqual(['One.']);
    expect(div.querySelector('.tts-read mark')?.textContent).toBe('One.');
    expect(button(div, 'Pause')).toBeTruthy();
    act(() => button(div, 'Pause').click());
    expect(synth.pause).toHaveBeenCalled();
    act(() => button(div, 'Stop').click());
    expect(div.querySelector('textarea.tts-area')).toBeTruthy();
    done();
    delete (window as any).speechSynthesis;
  });
});
