// Apply the saved theme before first paint to avoid a light flash in dark mode.
try {
  var t = localStorage.getItem('editor.theme') || 'system';
  if (t !== 'system') document.documentElement.dataset.theme = t;
} catch (e) {}
