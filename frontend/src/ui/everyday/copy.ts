import { track } from '../../analytics';
import { useEditor } from '../../store';

export const toast = (text: string, kind?: 'error' | 'ok' | 'info') => useEditor.getState().toast(text, kind);

/** Copies text and says so. Returns false when the browser refused. */
export async function copyText(text: string, done = 'Copied'): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    // Counts as using the tool's result, like a download. Only the action is counted, never the text.
    track('export');
    toast(done, 'ok');
    return true;
  } catch {
    toast('Your browser didn’t allow copying. Select the text and copy it instead.', 'error');
    return false;
  }
}
