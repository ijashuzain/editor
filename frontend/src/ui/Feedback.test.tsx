// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Feedback } from './Feedback';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

function setValue(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : el instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(proto.prototype, 'value')!.set!.call(el, value);
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
}

async function mount(config: object, post: (body: any) => { status: number; json: object }) {
  const sent: any[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (!init || init.method !== 'POST') return new Response(JSON.stringify(config), { status: 200 });
      const body = JSON.parse(String(init.body));
      sent.push(body);
      const r = post(body);
      return new Response(JSON.stringify(r.json), { status: r.status });
    }),
  );
  const div = document.createElement('div');
  document.body.appendChild(div);
  await act(async () => {
    createRoot(div).render(<Feedback initial="bug" />);
  });
  return { div, sent };
}

const PRIVATE = { enabled: true, apps: { editor: { public: false, email: true }, mdify: { public: true, email: false } } };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('Feedback form', () => {
  it('sends a labelled report with the picked tool', async () => {
    history.replaceState(null, '', '/report?app=editor&feature=crop-image&from=%2Fcrop-image');
    const { div, sent } = await mount(PRIVATE, () => ({ status: 200, json: { ok: true, number: 12 } }));
    expect(div.querySelector('h1')!.textContent).toBe('Report a problem');
    expect((div.querySelectorAll('select')[1] as HTMLSelectElement).value).toBe('crop-image');

    const title = div.querySelector('input.fb-input') as HTMLInputElement;
    const text = div.querySelector('textarea') as HTMLTextAreaElement;
    const email = div.querySelector('input[type=email]') as HTMLInputElement;
    expect(email).not.toBeNull();
    act(() => {
      setValue(title, 'Crop handles are stuck');
      setValue(text, 'On my phone the crop handles do not move when I drag them.');
      setValue(email, 'me@example.com');
    });
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 10_000);
    await act(async () => {
      div.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      type: 'bug',
      app: 'editor',
      feature: 'crop-image',
      title: 'Crop handles are stuck',
      email: 'me@example.com',
      page: '/crop-image',
      website: '',
    });
    expect(sent[0].elapsed).toBeGreaterThan(3000);
    expect(div.textContent).toContain('Thanks, we got it.');
    expect(div.textContent).toContain('#12');
  });

  it('checks the fields before sending', async () => {
    history.replaceState(null, '', '/report');
    const { div, sent } = await mount(PRIVATE, () => ({ status: 200, json: { ok: true } }));
    await act(async () => {
      div.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(sent).toHaveLength(0);
    expect(div.querySelectorAll('.fb-err').length).toBe(2);
  });

  it('switches kind and warns when reports are public', async () => {
    history.replaceState(null, '', '/report?app=mdify');
    const { div } = await mount(PRIVATE, () => ({ status: 200, json: { ok: true } }));
    expect(div.querySelector('input[type=email]')).toBeNull();
    expect(div.textContent).toContain('posted publicly');
    const request = [...div.querySelectorAll<HTMLButtonElement>('.fb-kind')].find((b) => b.textContent === 'Request a feature')!;
    act(() => request.click());
    expect(div.querySelector('h1')!.textContent).toBe('Request a feature');
    expect(location.pathname).toBe('/request');
    expect(document.title).toBe('Request a feature | editor');
  });

  it('shows the server error and keeps what was typed', async () => {
    history.replaceState(null, '', '/support');
    const { div } = await mount(PRIVATE, () => ({ status: 429, json: { error: 'Slow down please.' } }));
    act(() => {
      setValue(div.querySelector('input.fb-input') as HTMLInputElement, 'How do I merge files');
      setValue(div.querySelector('textarea')!, 'I want to merge three PDFs into one file.');
    });
    await act(async () => {
      div.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(div.querySelector('[role=alert]')!.textContent).toBe('Slow down please.');
    expect((div.querySelector('textarea') as HTMLTextAreaElement).value).toContain('merge three PDFs');
  });

  it('says so when the form is not set up', async () => {
    history.replaceState(null, '', '/report');
    const { div } = await mount({ enabled: false, apps: {} }, () => ({ status: 503, json: {} }));
    expect(div.querySelector('form')).toBeNull();
    expect(div.textContent).toContain('isn’t available right now');
  });
});
