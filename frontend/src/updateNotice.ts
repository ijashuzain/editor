/**
 * A page left open for a long time can ask for a part of the app (a tool, an
 * encoder, an export step) that a later deploy has since removed. Vite reports
 * that as `vite:preloadError`. Deploys keep older files for two weeks, so this
 * is rare; when it happens, say so and offer a reload instead of failing
 * silently. The reload is the person's choice, because it would clear any file
 * they have open in a tool.
 */
export function installUpdateNotice(win: Window = window): void {
  let shown = false;
  win.addEventListener('vite:preloadError', () => {
    if (shown) return;
    shown = true;
    showUpdateNotice(win.document);
  });
}

export function showUpdateNotice(doc: Document): HTMLElement {
  const bar = doc.createElement('div');
  bar.className = 'update-notice';
  bar.setAttribute('role', 'alert');
  const text = doc.createElement('span');
  text.textContent = 'editor was updated. Reload the page to keep using this tool.';
  const reload = doc.createElement('button');
  reload.type = 'button';
  reload.className = 'btn primary';
  reload.textContent = 'Reload';
  reload.addEventListener('click', () => doc.defaultView?.location.reload());
  bar.append(text, reload);
  doc.body.append(bar);
  return bar;
}
