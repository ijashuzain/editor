// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { ReactElement } from 'react';
import InvoiceMaker from './Invoice';
import ResumeBuilder from './Resume';
import CsvViewer from './CsvViewer';
import ExcelToCsv from './ExcelToCsv';
import MarkdownEditor from './Markdown';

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
const button = (div: HTMLElement, text: string) => [...div.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(text))!;
const click = (el: Element) => {
  act(() => {
    (el as HTMLElement).click();
  });
};

beforeEach(() => localStorage.clear());

describe('office tool pages', () => {
  it('adds up an invoice as you type', () => {
    const { div, done } = mount(<InvoiceMaker />);
    type(div.querySelector<HTMLInputElement>('[aria-label="Item 1 quantity"]')!, '3');
    type(div.querySelector<HTMLInputElement>('[aria-label="Item 1 rate"]')!, '250');
    type(div.querySelector<HTMLInputElement>('[aria-label="Item 1 tax percent"]')!, '10');
    const sheet = div.querySelector('.off-preview .sheet')!;
    expect(sheet.querySelectorAll('.inv-items tbody tr').length).toBe(1);
    expect(sheet.querySelector('.inv-totals')!.textContent).toMatch(/825/);
    expect(button(div, 'Download PDF').disabled).toBe(false);
    done();
  });

  it('fills in an example resume and shows it on the sheet', () => {
    const { div, done } = mount(<ResumeBuilder />);
    click(button(div, 'Fill in an example'));
    const sheet = div.querySelector('.off-preview .sheet')!;
    expect(sheet.querySelector('h2')!.textContent).toBe('Asha Menon');
    expect(sheet.querySelectorAll('.cv-entry').length).toBeGreaterThan(1);
    done();
  });

  it('shows a CSV as a table that searches and sorts', () => {
    const { div, done } = mount(<CsvViewer />);
    click(button(div, 'Try a sample'));
    const rows = () => [...div.querySelectorAll('.off-table tbody tr')];
    expect(rows().length).toBe(7);
    // Sort by Orders, which holds numbers: 3 comes first, 31 last.
    click([...div.querySelectorAll('.off-table thead th button')].find((b) => b.textContent === 'Orders')!);
    expect(rows()[0].textContent).toContain('Ben Carter');
    expect(rows()[6].textContent).toContain('Elif Kaya');
    type(div.querySelector<HTMLInputElement>('input[type="search"]')!, 'kochi');
    expect(rows().length).toBe(1);
    done();
  });

  it('asks for a workbook', () => {
    const { div, done } = mount(<ExcelToCsv />);
    expect(div.textContent).toContain('Drop an Excel workbook here');
    done();
  });

  it('previews Markdown and never runs pasted HTML', () => {
    const { div, done } = mount(<MarkdownEditor />);
    click(button(div, 'Side by side'));
    const area = div.querySelector<HTMLTextAreaElement>('textarea.md-input')!;
    type(area, '# Hello\n\n- [x] done\n\n<script>alert(1)</script>');
    const preview = div.querySelector('.md-preview')!;
    expect(preview.querySelector('h1')!.textContent).toBe('Hello');
    expect(preview.querySelector('li.task input[type="checkbox"]')).toBeTruthy();
    expect(preview.querySelector('script')).toBeNull();
    // Bold from the toolbar wraps the selection.
    area.setSelectionRange(2, 7);
    click(div.querySelector('[aria-label="Bold (Ctrl+B)"]')!);
    expect(area.value.startsWith('# **Hello**\n')).toBe(true);
    done();
  });
});
