/** Narrative / Free Look toggle above the timeline. */
export function initCameraMode(store) {
  const root = document.getElementById('camera-mode');
  const buttons = [...root.querySelectorAll('[data-camera]')];
  const hint = root.querySelector('.camera-mode__hint');

  for (const b of buttons) b.addEventListener('click', () => store.set({ camera: b.dataset.camera }));

  const render = (s) => {
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.camera === s.camera));
  };
  render(store.get());
  store.subscribe(render);

  return {
    /** Briefly explain why the camera can't be moved. */
    flashHint(text) {
      hint.textContent = text;
      root.classList.add('show-hint');
      clearTimeout(root._t);
      root._t = setTimeout(() => root.classList.remove('show-hint'), 2600);
    },
  };
}
