// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { installUpdateNotice } from './updateNotice';

describe('update notice', () => {
  it('offers a reload once when a part of the app fails to load', () => {
    installUpdateNotice(window);
    expect(document.querySelector('.update-notice')).toBeNull();
    window.dispatchEvent(new Event('vite:preloadError'));
    window.dispatchEvent(new Event('vite:preloadError'));
    const bars = document.querySelectorAll('.update-notice');
    expect(bars).toHaveLength(1);
    expect(bars[0].textContent).toContain('Reload');
    expect(bars[0].getAttribute('role')).toBe('alert');
  });
});
