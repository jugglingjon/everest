import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { formatAltitude, formatPlaceAltitude } from '../units.js';

const LIFT = { peak: 0, camp: 25, landmark: 25, feature: 400 };
// Lower number = more important; wins when labels overlap.
const BASE_PRIORITY = { peak: 0, camp: 1, landmark: 2, feature: 3 };

/**
 * Map labels for peaks, camps, landmarks and large features, as HTML anchored
 * in 3D (CSS2DRenderer). Each frame the camera moves, labels are:
 *  - hidden when terrain blocks the line of sight (BVH raycast), and
 *  - decluttered: more important / nearer labels win when two overlap.
 * Camps and landmarks are buttons; clicking one calls onSelect(place).
 */
export function createMapLabels(geo, { peaks, landmarks }, { onSelect } = {}) {
  const group = new THREE.Group();
  group.name = 'map-labels';
  let units = 'm';
  let exaggeration = 1;

  const items = [];

  const addItem = (place, kind) => {
    const isButton = kind === 'camp' || kind === 'landmark';
    const el = document.createElement(isButton ? 'button' : 'div');
    el.className = `map-label map-label--${kind}${place.major ? ' map-label--major' : ''}`;
    if (isButton) {
      el.type = 'button';
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        onSelect?.(place);
      });
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
    } else {
      el.setAttribute('aria-hidden', 'true');
    }
    el.innerHTML = `
      <span class="map-label__body">
        ${kind === 'camp' ? '<span class="map-label__icon" aria-hidden="true"></span>' : ''}
        <span class="map-label__name"></span>
        <span class="map-label__alt"></span>
      </span>`;
    el.querySelector('.map-label__name').textContent = place.name;

    const obj = new CSS2DObject(el);
    obj.center.set(0.5, kind === 'feature' ? 0.5 : 1);
    group.add(obj);

    let anchor;
    if (kind === 'peak') {
      const local = geo.toLocal(place.lat, place.lon);
      anchor = geo.peakNear(local.x, local.z, 300);
    } else {
      const { x, z } = geo.toLocal(place.lat, place.lon);
      anchor = { x, z, elevation: geo.elevationAt(x, z) };
    }

    items.push({
      place,
      kind,
      el,
      obj,
      anchor,
      priority: BASE_PRIORITY[kind] - (place.major ? 0.5 : 0) + (place.priority != null ? (place.priority - 1) * 0.3 : 0),
      size: null,
      hidden: false,
    });
  };

  for (const p of peaks) addItem(p, 'peak');
  for (const l of landmarks) if (l.type !== 'site') addItem(l, l.type);

  const renderText = () => {
    for (const it of items) {
      const alt =
        it.kind === 'peak'
          ? formatAltitude(it.place.altitude, units)
          : it.kind === 'feature'
            ? ''
            : formatPlaceAltitude(it.place, units);
      it.el.querySelector('.map-label__alt').textContent = alt;
      if (it.kind === 'camp' || it.kind === 'landmark') {
        it.el.setAttribute('aria-label', `${it.place.name}${alt ? `, ${alt}` : ''}. Show on map`);
      }
      it.size = null; // re-measure
    }
  };

  const placeObjects = () => {
    for (const it of items) {
      const lift = LIFT[it.kind];
      it.obj.position.set(it.anchor.x, (it.anchor.elevation - geo.baseElevation + lift) * exaggeration, it.anchor.z);
    }
  };

  renderText();
  placeObjects();

  const ndc = new THREE.Vector3();
  const world = new THREE.Vector3();
  const placed = [];

  /** Declutter + occlusion. Call after the camera moves or the viewport resizes. */
  const update = (camera, picker, width, height, obstacles = []) => {
    group.updateMatrixWorld();
    const candidates = [];
    for (const it of items) {
      it.obj.getWorldPosition(world);
      ndc.copy(world).project(camera);
      const onScreen = ndc.z < 1 && Math.abs(ndc.x) < 1.05 && Math.abs(ndc.y) < 1.05;
      const dist = camera.position.distanceTo(world);
      let visible = onScreen;
      if (visible && picker?.ready) visible = !picker.isOccluded(world, Math.max(40, dist * 0.012));
      it.screen = { x: ((ndc.x + 1) / 2) * width, y: ((1 - ndc.y) / 2) * height, dist };
      if (visible) candidates.push(it);
      else setHidden(it, true);
    }
    candidates.sort((a, b) => a.priority - b.priority || a.screen.dist - b.screen.dist);
    placed.length = 0;
    placed.push(...obstacles);
    const pad = 4;
    for (const it of candidates) {
      if (!it.size) {
        const w = it.el.offsetWidth;
        const h = it.el.offsetHeight;
        if (w && h) it.size = { w, h };
      }
      const { w = 80, h = 30 } = it.size ?? {};
      const top = it.kind === 'feature' ? it.screen.y - h / 2 : it.screen.y - h;
      const rect = { l: it.screen.x - w / 2 - pad, r: it.screen.x + w / 2 + pad, t: top - pad, b: top + h + pad };
      const overlaps = placed.some((p) => rect.l < p.r && rect.r > p.l && rect.t < p.b && rect.b > p.t);
      setHidden(it, overlaps);
      if (!overlaps) placed.push(rect);
    }
  };

  function setHidden(it, hidden) {
    if (it.hidden === hidden) return;
    it.hidden = hidden;
    it.el.classList.toggle('is-hidden', hidden);
    if (it.el.tagName === 'BUTTON') it.el.tabIndex = hidden ? -1 : 0;
  }

  return {
    group,
    update,
    setUnits(u) {
      if (u === units) return;
      units = u;
      renderText();
    },
    setExaggeration(v) {
      exaggeration = v;
      placeObjects();
    },
    /** Scene-space anchor (exaggerated) for a place id, for camera focusing. */
    anchorOf(id) {
      const it = items.find((i) => i.place.id === id);
      return it ? it.obj.position.clone() : null;
    },
  };
}
