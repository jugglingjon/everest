/**
 * Screen-reader announcements through one polite live region (#announcer),
 * so changing cards are summed up in a sentence instead of re-read in full.
 */
let el = null;
let timer = 0;

export function announce(text) {
  el ??= document.getElementById('announcer');
  if (!el || !text) return;
  // Clear first so the same text is announced again if repeated.
  el.textContent = '';
  clearTimeout(timer);
  timer = setTimeout(() => (el.textContent = text), 60);
}
