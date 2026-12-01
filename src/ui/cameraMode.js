/**
 * Camera toggle above the timeline: Narrative / Follow / Free Look.
 * Follow is available once a person who appears on the mountain is selected.
 */
export function initCameraMode(store, { followTarget }) {
  const root = document.getElementById('camera-mode');
  const buttons = [...root.querySelectorAll('[data-camera]')];
  const follow = buttons.find((b) => b.dataset.camera === 'follow');
  const hint = root.querySelector('.camera-mode__hint');

  for (const b of buttons) {
    b.addEventListener('click', () => {
      if (b.getAttribute('aria-disabled') === 'true') {
        flashHint('Choose a person in Teams to follow them');
        return;
      }
      store.set({ camera: b.dataset.camera });
    });
  }

  const render = (s = store.get()) => {
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.camera === s.camera));
    const who = followTarget();
    // aria-disabled (not disabled) so the button can still explain itself.
    follow.setAttribute('aria-disabled', String(!who));
    follow.title = who ? `Keep the camera on ${who.name}` : 'Choose a person to follow';
  };
  render();
  store.subscribe(render);

  function flashHint(text) {
    hint.textContent = text;
    root.classList.add('show-hint');
    clearTimeout(root._t);
    root._t = setTimeout(() => root.classList.remove('show-hint'), 2600);
  }

  return {
    /** Briefly explain why the camera can't be moved. */
    flashHint,
    /** Re-check whether Follow is available (call when the selection changes). */
    refresh: () => render(),
  };
}
