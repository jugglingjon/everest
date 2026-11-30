import { STYLE_OPTIONS } from '../mapStyles.js';

/** Wires the "View" panel controls to the store. */
export function initSettingsPanel(store, { onReset }) {
  const styleWrap = document.getElementById('style-options');
  const exag = document.getElementById('exag');
  const exagValue = document.getElementById('exag-value');
  const contours = document.getElementById('toggle-contours');
  const deathZone = document.getElementById('toggle-deathzone');
  const labels = document.getElementById('toggle-labels');
  const route = document.getElementById('toggle-route');
  const weather = document.getElementById('toggle-weather');
  const unitButtons = [...document.querySelectorAll('#units-options [data-units]')];
  const reset = document.getElementById('reset-view');
  const panel = document.getElementById('settings');

  // Start collapsed on small screens so the mountain gets the space.
  if (window.matchMedia('(max-width: 640px)').matches) panel.open = false;

  const styleButtons = STYLE_OPTIONS.map(({ id, label, title }) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.dataset.style = id;
    if (title) btn.title = title;
    btn.addEventListener('click', () => store.set({ style: id }));
    styleWrap.append(btn);
    return btn;
  });

  exag.addEventListener('input', () => store.set({ exaggeration: Number(exag.value) }));
  contours.addEventListener('change', () => store.set({ contours: contours.checked }));
  deathZone.addEventListener('change', () => store.set({ deathZone: deathZone.checked }));
  labels.addEventListener('change', () => store.set({ labels: labels.checked }));
  route.addEventListener('change', () => store.set({ route: route.checked }));
  weather.addEventListener('change', () => store.set({ weather: weather.checked }));
  for (const btn of unitButtons) btn.addEventListener('click', () => store.set({ units: btn.dataset.units }));
  reset.addEventListener('click', onReset);

  const render = (s) => {
    for (const btn of styleButtons) btn.setAttribute('aria-pressed', String(btn.dataset.style === s.style));
    exag.value = String(s.exaggeration);
    exagValue.textContent = `${s.exaggeration.toFixed(2)}×`;
    contours.checked = s.contours;
    deathZone.checked = s.deathZone;
    labels.checked = s.labels;
    route.checked = s.route;
    weather.checked = s.weather;
    for (const btn of unitButtons) btn.setAttribute('aria-pressed', String(btn.dataset.units === s.units));
  };
  render(store.get());
  store.subscribe(render);
}
