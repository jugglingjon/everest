import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

const LIFT = 22; // metres above the terrain (above the route line)
const FADE_AFTER = 18 * 3600000; // trails older than this fade back
const STYLE = {
  up: { dashed: false, opacity: 0.9 },
  down: { dashed: true, dashSize: 45, gapSize: 28, opacity: 0.9 },
  reconstructed: { dashed: true, dashSize: 8, gapSize: 22, opacity: 0.75 },
};

/**
 * Climber paths in team colours, revealed up to the current time.
 * Solid = ascending, dashed = descending, dotted = reconstructed position.
 * Consecutive segments with the same style are merged into one line.
 */
export function createPaths(geo, trackSet) {
  const group = new THREE.Group();
  group.name = 'climber-paths';
  const runs = [];
  const byClimber = new Map();
  let focusId = null;

  for (const track of trackSet.tracks) {
    const list = [];
    let current = null;
    for (const seg of track.segments) {
      const key = seg.conf === 'reconstructed' ? 'reconstructed' : seg.dir;
      if (current && (current.key === key || !seg.moving)) {
        current.i1 = seg.i1;
        continue;
      }
      if (!seg.moving && !current) continue; // leading pause: nothing to draw yet
      current = { key: seg.moving ? key : 'up', i0: seg.i0, i1: seg.i1 };
      list.push(current);
    }

    for (const run of list) {
      if (run.i1 - run.i0 < 1) continue;
      const positions = [];
      const times = [];
      for (let i = run.i0; i <= run.i1; i++) {
        positions.push(track.x[i] + track.offset.x, track.y[i] - geo.baseElevation + LIFT, track.z[i] + track.offset.z);
        times.push(track.t[i]);
      }
      const geometry = new LineGeometry();
      geometry.setPositions(positions);
      const style = STYLE[run.key];
      const material = new LineMaterial({
        color: track.team.color,
        linewidth: 2.2,
        transparent: true,
        opacity: style.opacity,
        dashed: style.dashed,
        dashSize: style.dashSize ?? 1,
        gapSize: style.gapSize ?? 0,
        depthWrite: false,
      });
      const line = new Line2(geometry, material);
      line.computeLineDistances();
      line.renderOrder = 5;
      line.visible = false;
      group.add(line);
      const entry = { line, times: Float64Array.from(times), track, style, segments: times.length - 1 };
      runs.push(entry);
      if (!byClimber.has(track.id)) byClimber.set(track.id, []);
      byClimber.get(track.id).push(entry);
    }
  }

  // Faint preview of the focused climber's whole route, including the future.
  let ghost = null;
  const makeGhost = (track) => {
    const positions = [];
    for (let i = 0; i < track.t.length; i++) {
      positions.push(track.x[i] + track.offset.x, track.y[i] - geo.baseElevation + LIFT - 2, track.z[i] + track.offset.z);
    }
    const geometry = new LineGeometry();
    geometry.setPositions(positions);
    const material = new LineMaterial({
      color: track.team.color,
      linewidth: 1.5,
      transparent: true,
      opacity: 0.35,
      dashed: true,
      dashSize: 20,
      gapSize: 30,
      depthTest: false,
      depthWrite: false,
    });
    const line = new Line2(geometry, material);
    line.computeLineDistances();
    line.renderOrder = 4;
    return line;
  };

  const upperBound = (arr, v) => {
    let lo = 0;
    let hi = arr.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (arr[mid] <= v) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };

  let lastTime = 0;
  const applyFocus = () => {
    for (const r of runs) {
      const focused = r.track.id === focusId;
      const old = lastTime - r.times[r.times.length - 1] > FADE_AFTER;
      r.line.material.linewidth = focused ? 4 : 2.2;
      r.line.material.opacity = focused ? 1 : focusId ? 0.12 : r.style.opacity * (old ? 0.3 : 1);
      r.line.renderOrder = focused ? 6 : 5;
    }
  };

  return {
    group,
    /** Reveal each path up to `time` (ms). */
    update(time) {
      lastTime = time;
      applyFocus();
      for (const r of runs) {
        const n = upperBound(r.times, time);
        if (n < 2) {
          r.line.visible = false;
        } else {
          r.line.visible = true;
          r.line.geometry.instanceCount = Math.min(n - 1, r.segments);
        }
      }
    },
    setFocus(id) {
      focusId = id;
      if (ghost) {
        group.remove(ghost);
        ghost.geometry.dispose();
        ghost.material.dispose();
        ghost = null;
      }
      if (id && byClimber.has(id)) {
        ghost = makeGhost(byClimber.get(id)[0].track);
        ghost.material.resolution.copy(resolution);
        group.add(ghost);
      }
      applyFocus();
    },
    setResolution(w, h) {
      resolution.set(w, h);
      for (const r of runs) r.line.material.resolution.set(w, h);
      if (ghost) ghost.material.resolution.set(w, h);
    },
  };
}

const resolution = new THREE.Vector2(1, 1);
