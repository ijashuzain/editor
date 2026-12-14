// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { ReactElement } from 'react';
import Password from './Password';
import UnitConverter from './UnitConverter';
import Pomodoro from './Pomodoro';
import QrCode from './QrCode';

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
});
