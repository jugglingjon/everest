import { formatAltitude, formatPlaceAltitude } from '../units.js';

const POSITION_TEXT = {
  documented: 'Position from published coordinates.',
  derived: 'Position placed on the terrain model where the documented altitude falls along the route.',
  estimated: 'Approximate position, estimated from written accounts.',
  reconstructed: 'Approximate position, reconstructed from written accounts.',
};

/**
 * Small card describing a camp or landmark. It shows the documented altitude
 * and, where sources disagree, every published figure. Phase 5's info panel
 * will grow out of this.
 */
export function initPlaceCard({ sources, getUnits, onClose }) {
  const el = document.getElementById('place-card');
  const title = el.querySelector('.place-card__title');
  const alt = el.querySelector('.place-card__alt');
  const desc = el.querySelector('.place-card__desc');
  const meta = el.querySelector('.place-card__meta');
  const close = el.querySelector('.place-card__close');
  const sourceName = (id) => {
    const s = sources.find((x) => x.id === id);
    return s?.short ?? s?.title ?? id;
  };
  let current = null;

  const render = () => {
    if (!current) return;
    const units = getUnits();
    const p = current;
    title.textContent = p.name;
    alt.textContent = formatPlaceAltitude(p, units);
    desc.textContent = p.description ?? '';

    meta.replaceChildren();
    const values = [...new Set((p.altitudes ?? []).map((a) => a.value))];
    if (values.length > 1) {
      const li = document.createElement('li');
      li.textContent = `Sources differ: ${(p.altitudes ?? [])
        .map((a) => `${formatAltitude(a.value, units)} (${sourceName(a.source)}${a.note ? `, ${a.note.toLowerCase()}` : ''})`)
        .join(' · ')}`;
      meta.append(li);
    }
    const pos = document.createElement('li');
    pos.textContent = p.positionNote ?? POSITION_TEXT[p.position] ?? '';
    if (pos.textContent) meta.append(pos);
  };

  close.addEventListener('click', () => {
    hide();
    onClose?.();
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close.click();
  });

  function hide() {
    current = null;
    el.hidden = true;
  }

  return {
    show(place) {
      current = place;
      render();
      el.hidden = false;
    },
    hide,
    render,
  };
}
