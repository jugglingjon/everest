import * as THREE from 'three';
import { formatLatLon } from '../units.js';

/**
 * Authoring mode (open the app with ?author=1).
 * Click the terrain to record a point; its lat/lon/elevation is listed and
 * copied to the clipboard. In polyline mode the points are joined so a path
 * (e.g. a climber's off-route wanderings) can be traced and exported as JSON.
 */
export function initAuthorMode({ geo, picker, domElement, parent, requestRender }) {
  const panel = document.createElement('section');
  panel.className = 'panel author';
  panel.setAttribute('aria-label', 'Authoring tools');
  panel.innerHTML = `
    <h2 class="panel__title">Authoring</h2>
    <div class="segmented segmented--2" role="group" aria-label="Capture mode">
      <button type="button" data-mode="point" aria-pressed="true">Point</button>
      <button type="button" data-mode="line" aria-pressed="false">Polyline</button>
    </div>
    <p class="author__hint">Click the terrain to record a point. The point's JSON is copied to the clipboard.</p>
    <ol class="author__list"></ol>
    <div class="author__actions">
      <button type="button" class="button" data-act="copy">Copy all</button>
      <button type="button" class="button" data-act="undo">Undo</button>
      <button type="button" class="button" data-act="clear">Clear</button>
    </div>
    <p class="author__status" role="status" aria-live="polite"></p>
    <label class="field">
      <span class="field__label">JSON</span>
      <textarea class="author__json" rows="4" readonly spellcheck="false"></textarea>
    </label>`;
  document.querySelector('.app').append(panel);

  const list = panel.querySelector('.author__list');
  const status = panel.querySelector('.author__status');
  const jsonBox = panel.querySelector('.author__json');
  const modeButtons = panel.querySelectorAll('[data-mode]');
  let mode = 'point';
  const points = [];

  const markers = new THREE.Group();
  markers.name = 'author-markers';
  parent.add(markers);
  const markerGeo = new THREE.SphereGeometry(22, 12, 8);
  const markerMat = new THREE.MeshBasicMaterial({ color: '#ff2d55', depthTest: false });
  const lineMat = new THREE.LineBasicMaterial({ color: '#ff2d55', depthTest: false });
  let line = null;

  const round = (v, d) => Number(v.toFixed(d));
  const toJson = (p) => ({ lat: round(p.lat, 5), lon: round(p.lon, 5), elevation: Math.round(p.elevation) });

  const copy = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = `${label} copied to clipboard.`;
    } catch {
      status.textContent = 'Clipboard unavailable. Copy the JSON below instead.';
    }
  };

  const redraw = () => {
    list.replaceChildren(
      ...points.map((p, i) => {
        const li = document.createElement('li');
        li.textContent = `${formatLatLon(p.lat, p.lon)} · ${Math.round(p.elevation).toLocaleString('en-US')} m`;
        li.title = JSON.stringify(toJson(p));
        li.value = i + 1;
        return li;
      }),
    );
    jsonBox.value = JSON.stringify(points.map(toJson));
    markers.clear();
    for (const p of points) {
      const m = new THREE.Mesh(markerGeo, markerMat);
      m.position.set(p.x, p.elevation - geo.baseElevation + 20, p.z);
      m.renderOrder = 10;
      markers.add(m);
    }
    if (line) line.geometry.dispose();
    line = null;
    if (mode === 'line' && points.length > 1) {
      const g = new THREE.BufferGeometry().setFromPoints(
        points.map((p) => new THREE.Vector3(p.x, p.elevation - geo.baseElevation + 20, p.z)),
      );
      line = new THREE.Line(g, lineMat);
      line.renderOrder = 10;
      markers.add(line);
    }
    requestRender();
  };

  modeButtons.forEach((b) =>
    b.addEventListener('click', () => {
      mode = b.dataset.mode;
      modeButtons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      redraw();
    }),
  );

  panel.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'copy') copy(JSON.stringify(points.map(toJson), null, 2), `${points.length} point(s)`);
    if (act === 'undo') points.pop();
    if (act === 'clear') points.length = 0;
    if (act === 'undo' || act === 'clear') redraw();
  });

  // Record on click (not drag).
  let down = null;
  domElement.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY, button: e.button }));
  domElement.addEventListener('pointerup', (e) => {
    if (!down || down.button !== 0 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) return;
    const hit = picker.pickClient(e.clientX, e.clientY);
    if (!hit) return;
    const { lat, lon } = geo.toLatLon(hit.x, hit.z);
    const p = { x: hit.x, z: hit.z, lat, lon, elevation: geo.elevationAt(hit.x, hit.z) };
    points.push(p);
    redraw();
    copy(JSON.stringify(toJson(p)), 'Point');
  });
}
