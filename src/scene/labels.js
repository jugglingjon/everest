import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

const fmt = new Intl.NumberFormat('en-US');

/**
 * Peak labels as HTML elements anchored in 3D (CSS2DRenderer).
 * Labels snap to the highest DEM point near the published coordinate so they
 * sit on the summit. Decluttering and occlusion arrive in phase 2.
 */
export function createPeakLabels(geo, peaks) {
  const group = new THREE.Group();
  group.name = 'peak-labels';
  const items = peaks.map((peak) => {
    const local = geo.toLocal(peak.lat, peak.lon);
    const top = geo.peakNear(local.x, local.z, 300);

    const el = document.createElement('div');
    el.className = `peak-label${peak.major ? ' peak-label--major' : ''}`;
    el.innerHTML = `
      <span class="peak-label__name">${peak.name}</span>
      <span class="peak-label__alt">${fmt.format(peak.altitude)} m · ${fmt.format(Math.round(peak.altitude * 3.28084))} ft</span>`;
    const obj = new CSS2DObject(el);
    obj.center.set(0.5, 1);
    group.add(obj);
    return { obj, top };
  });

  const setExaggeration = (value) => {
    for (const { obj, top } of items) {
      obj.position.set(top.x, (top.elevation - geo.baseElevation) * value, top.z);
    }
  };

  return { group, setExaggeration };
}
