import { formatAltitude, formatLatLon } from '../units.js';

/**
 * Elevation under the cursor (or last tap): altitude in both units, with the
 * selected unit first, plus coordinates.
 */
export function initReadout({ picker, geo, domElement, getUnits }) {
  const el = document.getElementById('readout');
  const altEl = el.querySelector('.readout__alt');
  const altAltEl = el.querySelector('.readout__alt-secondary');
  const coordEl = el.querySelector('.readout__coords');
  let pending = null;
  let last = null;

  const show = (hit) => {
    if (!hit) {
      el.classList.remove('is-active');
      last = null;
      return;
    }
    const elevation = geo.elevationAt(hit.x, hit.z);
    const { lat, lon } = geo.toLatLon(hit.x, hit.z);
    last = { elevation, lat, lon };
    render();
    el.classList.add('is-active');
  };

  const render = () => {
    if (!last) return;
    const units = getUnits();
    altEl.textContent = formatAltitude(last.elevation, units);
    altAltEl.textContent = formatAltitude(last.elevation, units === 'm' ? 'ft' : 'm');
    coordEl.textContent = formatLatLon(last.lat, last.lon);
    el.classList.toggle('is-deathzone', last.elevation >= 8000);
  };

  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    pending = { x: e.clientX, y: e.clientY };
  };
  domElement.addEventListener('pointermove', onMove);
  domElement.addEventListener('pointerleave', () => {
    pending = null;
    show(null);
  });
  // Touch: show the readout for a tap (not a drag).
  let down = null;
  domElement.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY }));
  domElement.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || !down) return;
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) pending = { x: e.clientX, y: e.clientY };
  });

  return {
    /** Call once per animation frame; does at most one raycast. */
    tick() {
      if (!pending) return;
      const { x, y } = pending;
      pending = null;
      show(picker.pickClient(x, y));
    },
    render,
  };
}
