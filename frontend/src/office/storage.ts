// Drafts kept in this browser (localStorage) so a reload or a closed tab doesn't
// lose an invoice, a resume or a markdown file. Nothing is sent anywhere.

const PREFIX = 'editor.office.';

export function loadDraft<T>(key: string, normalize: (v: unknown) => T, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? normalize(JSON.parse(raw)) : fallback();
  } catch {
    return fallback();
  }
}

/** Saves; returns false when the browser refused (storage full or blocked). */
export function saveDraft(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadText(key: string, fallback = ''): string {
  try {
    return localStorage.getItem(PREFIX + key) ?? fallback;
  } catch {
    return fallback;
  }
}

export function saveText(key: string, value: string): boolean {
  try {
    if (value) localStorage.setItem(PREFIX + key, value);
    else localStorage.removeItem(PREFIX + key);
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(key: string) {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    /* nothing to clear */
  }
}
