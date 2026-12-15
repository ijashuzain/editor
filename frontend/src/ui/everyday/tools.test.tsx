// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { ReactElement } from 'react';
import Password from './Password';
import UnitConverter from './UnitConverter';
import Pomodoro from './Pomodoro';
import QrCode from './QrCode';
import Countdown from './Countdown';
import Stopwatch from './Stopwatch';
import Wheel from './Wheel';
import WorldClock from './WorldClock';
import ScreenRecorder from './ScreenRecorder';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

function mount(el: ReactElement) {
  const div = document.createElement('div');
  document.body.appendChild(div);
  const root = createRoot(div);
  act(() => root.render(el));
  return { div, done: () => act(() => root.unmount()) };
}
function type(input: HTMLInputElement | HTMLTextAreaElement, text: string) {
  const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('everyday tool pages', () => {
  it('shows a password', () => {
    const { div, done } = mount(<Password />);
    expect(div.querySelector('.pw-value')?.textContent?.length).toBe(20);
    expect(div.textContent).toContain('bits');
    done();
  });

  it('converts as you type, both ways', () => {
    const { div, done } = mount(<UnitConverter />);
    const [a, b] = [...div.querySelectorAll<HTMLInputElement>('input.uc-input')];
    type(a, '1');
    expect(b.value).toBe('3.280839895');
    type(b, '3');
    expect(a.value).toBe('0.9144');
    done();
  });

  it('shows the timer', () => {
    localStorage.clear();
    const { div, done } = mount(<Pomodoro />);
    expect(div.querySelector('.pomo-time')?.textContent).toBe('25:00');
    done();
  });

  it('draws a QR code for a link', () => {
    const { div, done } = mount(<QrCode />);
    expect(div.querySelector('.qr-svg svg')).toBeNull();
    const input = div.querySelector<HTMLInputElement>('input.text-field')!;
    type(input, 'example.com');
    expect(div.querySelector('.qr-svg svg')).toBeTruthy();
    done();
  });

  it('sets and starts a countdown', () => {
    localStorage.clear();
    const { div, done } = mount(<Countdown />);
    const [h, m, sec] = [...div.querySelectorAll<HTMLInputElement>('input.xt-num')];
    expect(m.value).toBe('05');
    type(h, '1');
    type(sec, '30');
    expect(JSON.parse(localStorage.getItem('editor-countdown')!).timer.total).toBe(3_930_000);
    const start = [...div.querySelectorAll('button')].find((b) => b.textContent === 'Start')!;
    act(() => start.click());
    expect(div.querySelector('.pomo-time')?.textContent).toBe('1:05:30');
    done();
  });

  it('counts down to a date from a shared link', () => {
    localStorage.clear();
    history.replaceState(null, '', '/countdown-timer?to=2099-01-01T00:00&name=Launch');
    const { div, done } = mount(<Countdown />);
    expect(div.querySelector('.xt-until-name')?.textContent).toBe('Launch');
    expect(div.querySelectorAll('.xt-until-cell')).toHaveLength(4);
    history.replaceState(null, '', '/');
    done();
  });

  it('runs the stopwatch and marks laps', () => {
    localStorage.clear();
    const { div, done } = mount(<Stopwatch />);
    expect(div.querySelector('.xt-watch')?.textContent).toBe('00:00.00');
    const btn = (t: string) => [...div.querySelectorAll('button')].find((b) => b.textContent === t)!;
    act(() => btn('Start').click());
    act(() => btn('Lap').click());
    act(() => btn('Lap').click());
    expect(div.querySelectorAll('.xt-laps tbody tr')).toHaveLength(3);
    act(() => btn('Stop').click());
    act(() => btn('Reset').click());
    expect(div.querySelector('.xt-laps')).toBeNull();
    done();
  });

  it('draws a slice for each wheel entry', () => {
    localStorage.clear();
    const { div, done } = mount(<Wheel />);
    expect(div.querySelectorAll('.wheel-svg path')).toHaveLength(6);
    type(div.querySelector('textarea')!, 'One\nTwo\n\nThree');
    expect(div.querySelectorAll('.wheel-svg path')).toHaveLength(3);
    expect(div.querySelector('.wheel-svg text')?.textContent).toBe('One');
    done();
  });

  it('lists clocks and adds a city', () => {
    localStorage.clear();
    const { div, done } = mount(<WorldClock />);
    expect(div.querySelectorAll('.wc-row')).toHaveLength(4);
    const input = div.querySelector<HTMLInputElement>('.wc-add input')!;
    type(input, 'mumbai');
    const option = div.querySelector<HTMLElement>('.wc-matches li')!;
    expect(option.textContent).toContain('Mumbai');
    act(() => option.click());
    expect(div.querySelectorAll('.wc-row')).toHaveLength(5);
    expect(div.querySelector('.wc-row:last-child strong')?.textContent).toBe('Mumbai');
    done();
  });

  it('explains when the browser cannot record the screen', () => {
    const { div, done } = mount(<ScreenRecorder />);
    expect(div.querySelector('.rec-unsupported')?.textContent).toMatch(/share its screen|https|Phones|record video/);
    done();
  });
});
