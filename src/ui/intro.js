const SEEN_KEY = 'everest1996.introSeen';

/**
 * The intro: what the map covers, a content note and how to use it. Shown on
 * a visitor's first visit (remembered in this browser) and from "About this map".
 */
export function initIntro() {
  const dialog = document.getElementById('intro');
  const seen = () => {
    try {
      return localStorage.getItem(SEEN_KEY) === '1';
    } catch {
      return false;
    }
  };
  const open = () => {
    if (!dialog.open) dialog.showModal();
  };
  dialog.addEventListener('close', () => {
    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {
      /* storage unavailable — the intro will simply show again next time */
    }
  });
  // Clicking the dimmed backdrop closes it too.
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  for (const b of document.querySelectorAll('[data-open-intro]')) b.addEventListener('click', open);

  return {
    /** Show the intro unless this browser has seen it before. */
    showIfNew() {
      if (!seen()) open();
    },
    open,
  };
}
