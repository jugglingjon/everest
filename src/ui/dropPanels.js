/**
 * Toolbar buttons that open drop-down panels (Teams, View settings). Only one
 * panel is open at a time; Escape closes it and returns focus to its button.
 */
export function initDropPanels() {
  const buttons = [...document.querySelectorAll('.toolbar__button[aria-controls]')];
  const panelOf = (b) => document.getElementById(b.getAttribute('aria-controls'));
  const isOpen = (b) => b.getAttribute('aria-expanded') === 'true';
  const set = (b, open) => {
    b.setAttribute('aria-expanded', String(open));
    panelOf(b).hidden = !open;
  };

  for (const b of buttons) {
    b.addEventListener('click', () => {
      const open = !isOpen(b);
      for (const other of buttons) set(other, other === b && open);
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const b = buttons.find(isOpen);
    if (b && (b === document.activeElement || panelOf(b).contains(document.activeElement))) {
      set(b, false);
      b.focus();
    }
  });

  return {
    /** Close the panel with this id (e.g. 'teams'). */
    close(id) {
      const b = buttons.find((x) => x.getAttribute('aria-controls') === id);
      if (b) set(b, false);
    },
  };
}
