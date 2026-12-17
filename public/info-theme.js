// Use the planner preference before the first paint, even on standalone pages.
try {
  const settings = JSON.parse(localStorage.getItem('droid-tycoon-planner'));
  if (settings?.dark === false) document.body.dataset.theme = 'light';
} catch {
  // Keep the default dark theme when storage is unavailable.
}
