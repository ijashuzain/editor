// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { loadingNote, routeElement } from './routes';
import { routes } from '../seo/ssr';
import { FeedbackShell } from './FeedbackShell';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('prerendered pages', () => {
  it('match what the app renders, so nothing moves when it starts', async () => {
    for (const r of routes()) {
      const el = document.createElement('div');
      const root = createRoot(el);
      await act(async () => root.render(<>{routeElement(r.slug, {
              image: () => loadingNote,
              whiteboard: () => loadingNote,
              pdftool: () => loadingNote,
              text: () => loadingNote,
              dev: () => loadingNote,
              media: () => loadingNote,
              everyday: () => loadingNote,
              office: () => loadingNote,
              calc: () => loadingNote,
              web: () => loadingNote,
              design: () => loadingNote,
              feedback: (kind) => <FeedbackShell kind={kind} />,
            })}</>));
      expect(el.innerHTML, `/${r.slug}`).toBe(r.body);
      expect(document.title, `/${r.slug}`).toBe(r.head.title);
      act(() => root.unmount());
    }
  });
});
