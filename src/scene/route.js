import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

const SAMPLE_SPACING = 15; // metres between draped samples
const LIFT = 14; // metres above the terrain surface, so the line never sinks into it

/**
 * Builds the climbing route from control points: smooths them with a
 * centripetal Catmull-Rom curve, drapes it on the terrain and records
 * chainage (distance along the route, in true metres) for every sample.
 * Later phases move climbers along the route by chainage so they follow
 * the mountain instead of cutting through it.
 */
export function buildRoute(geo, routeData) {
  const controls = routeData.points.map((p) => {
    const { x, z } = geo.toLocal(p.lat, p.lon);
    return new THREE.Vector3(x, 0, z);
  });
  const curve = new THREE.CatmullRomCurve3(controls, false, 'centripetal');
  const flatLength = curve.getLength();
  const count = Math.max(2, Math.ceil(flatLength / SAMPLE_SPACING));
  const flat = curve.getSpacedPoints(count);

  const points = flat.map((p) => new THREE.Vector3(p.x, geo.elevationAt(p.x, p.z), p.z)); // y = elevation (m)
  const chainage = new Float32Array(points.length);
  for (let i = 1; i < points.length; i++) chainage[i] = chainage[i - 1] + points[i].distanceTo(points[i - 1]);

  // Chainage of each waypoint = nearest sample to its control point.
  const waypoints = {};
  routeData.points.forEach((p, k) => {
    if (!p.waypoint) return;
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < flat.length; i++) {
      const d = flat[i].distanceToSquared(controls[k]);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    waypoints[p.waypoint] = chainage[best];
  });

  /** Position (x, elevation, z in metres) at a chainage, linearly interpolated. */
  const positionAt = (s) => {
    const total = chainage[chainage.length - 1];
    s = Math.min(total, Math.max(0, s));
    let lo = 0;
    let hi = chainage.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (chainage[mid] <= s) lo = mid;
      else hi = mid;
    }
    const t = (s - chainage[lo]) / Math.max(1e-6, chainage[hi] - chainage[lo]);
    return points[lo].clone().lerp(points[hi], t);
  };

  return { points, chainage, waypoints, length: chainage[chainage.length - 1], positionAt };
}

/**
 * Route line: a light casing under a solid line for contrast, plus a faint
 * dashed copy drawn on top of everything so the hidden parts of the route
 * stay readable behind ridges.
 */
export function createRouteLine(geo, route) {
  const positions = [];
  for (const p of route.points) positions.push(p.x, p.y - geo.baseElevation + LIFT, p.z);

  const make = (params) => {
    const geometry = new LineGeometry();
    geometry.setPositions(positions);
    const material = new LineMaterial({ transparent: true, worldUnits: false, ...params });
    const line = new Line2(geometry, material);
    line.computeLineDistances();
    return line;
  };

  const hidden = make({ linewidth: 1.5, dashed: true, dashSize: 70, gapSize: 55, depthTest: false, depthWrite: false, opacity: 0.35 });
  hidden.renderOrder = 2;
  const casing = make({ linewidth: 6, opacity: 0.75, depthWrite: false });
  casing.renderOrder = 3;
  const line = make({ linewidth: 2.5, opacity: 1 });
  line.renderOrder = 4;

  const group = new THREE.Group();
  group.name = 'route';
  group.add(hidden, casing, line);

  return {
    group,
    applyStyle(style) {
      line.material.color.set(style.route.color);
      hidden.material.color.set(style.route.color);
      casing.material.color.set(style.route.casing);
    },
    setResolution(width, height) {
      for (const l of [hidden, casing, line]) l.material.resolution.set(width, height);
    },
  };
}
