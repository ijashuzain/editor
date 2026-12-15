// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { ReactElement } from 'react';
import Gst from './Gst';
import Emi from './Emi';
import Percentage from './Percentage';
import Age from './Age';
import DateDiff from './DateDiff';
import Discount from './Discount';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

function mount(el: ReactElement) {
  const div = document.createElement('div');
  document.body.appendChild(div);
  const root = createRoot(div);
  act(() => root.render(el));
  return { div, done: () => act(() => root.unmount()) };
}
function type(input: HTMLInputElement, text: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const click = (el: Element) => act(() => (el as HTMLElement).click());
const byText = (div: HTMLElement, sel: string, text: string) => [...div.querySelectorAll(sel)].find((e) => e.textContent?.trim() === text)!;
const value = (div: HTMLElement) => div.querySelector('.cx-value')?.textContent;

describe('calculator pages', () => {
  it('adds and removes GST', () => {
    const { div, done } = mount(<Gst />);
    expect(value(div)).toBe('₹1,180');
    expect(div.textContent).toContain('CGST at 9%');
    click(byText(div, 'button', 'Remove GST'));
    type(div.querySelector('input')!, '1,180');
    expect(value(div)).toBe('₹1,000');
    click(byText(div, 'button', 'To another state'));
    expect(div.textContent).toContain('IGST at 18%');
    click(byText(div, 'button', 'Other'));
    expect(div.querySelectorAll('input')).toHaveLength(2);
    done();
  });

  it('works out an EMI and its schedule', () => {
    const { div, done } = mount(<Emi />);
    const [amount, rate, tenure] = [...div.querySelectorAll('input')];
    type(amount, '1000000');
    type(rate, '10');
    type(tenure, '20');
    expect(value(div)).toBe('₹9,650.22');
    expect(div.querySelectorAll('.cx-table tbody tr')).toHaveLength(20);
    click(byText(div, 'button', 'Show every month'));
    expect(div.querySelectorAll('.cx-table tbody tr')).toHaveLength(240);
    done();
  });

  it('answers percentage questions', () => {
    const { div, done } = mount(<Percentage />);
    const answers = [...div.querySelectorAll('.cx-q-ans b')].map((b) => b.textContent);
    expect(answers).toEqual(['30', '15%', '+25%', '200', '220']);
    type(div.querySelectorAll('input')[3], '0');
    expect(div.textContent).toContain('dividing by zero');
    done();
  });

  it('shows an age', () => {
    const { div, done } = mount(<Age />);
    const [born, on] = [...div.querySelectorAll('input')];
    type(born, '1990-06-20');
    type(on, '2026-12-15');
    expect(value(div)).toBe('36 years, 5 months, 25 days');
    expect(div.textContent).toContain('Wednesday');
    done();
  });

  it('counts days between dates and moves a date', () => {
    const { div, done } = mount(<DateDiff />);
    const [from, to] = [...div.querySelectorAll('input')];
    type(from, '2026-12-01');
    type(to, '2026-12-31');
    expect(value(div)).toBe('30 days');
    expect(div.textContent).toContain('22 days'); // working days, end date not counted
    click(div.querySelector('input[type=checkbox]')!);
    expect(value(div)).toBe('31 days');
    expect(div.textContent).toContain('23 days');
    click(byText(div, 'button', 'Add or subtract days'));
    const [start, n] = [...div.querySelectorAll('input')];
    type(start, '2026-12-15');
    type(n, '100');
    expect(value(div)).toBe('Thursday, 25 March 2027');
    done();
  });

  it('applies discounts', () => {
    const { div, done } = mount(<Discount />);
    const [price, off, extra] = [...div.querySelectorAll('input')];
    type(price, '1000');
    type(off, '50');
    type(extra, '10');
    expect(value(div)).toBe('450');
    expect(div.textContent).toContain('55%');
    click(byText(div, 'button', 'Find the discount'));
    type(div.querySelectorAll('input')[1], '750');
    expect(value(div)).toBe('25%');
    done();
  });
});
