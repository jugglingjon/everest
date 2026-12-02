import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

const LIFT = 30; // metres above terrain
const CLUSTER_RADIUS = 16; // px
const CLUSTER_WORLD = 500; // m: markers further apart than this never merge

/**
 * One marker per climber, coloured and shaped by team (circle / diamond /
 * square). Markers that overlap on screen merge into a cluster badge with
 * per-team counts. After a climber's death the marker becomes a hollow
 * memorial ring; after evacuation it disappears.
 */
export function createClimberMarkers(geo, trackSet, { overlay, onSelect, onClusterSelect }) {
  const group = new THREE.Group();
  group.name = 'climber-markers';
  let focusId = null;
  let exaggeration = 1;

  const items = trackSet.tracks.map((track) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `climber-marker climber-marker--${track.team.shape}`;
    el.style.setProperty('--team', track.team.color);
    const short = track.climber.name.replace(/ Sherpa$/, '').split(' ').at(-1);
    el.innerHTML = `<span class="climber-marker__shape" aria-hidden="true"></span><span class="climber-marker__name"></span>`;
    el.querySelector('.climber-marker__name').textContent = track.climber.name;
    el.setAttribute('aria-label', `${track.climber.name}, ${track.team.name}`);
    el.dataset.short = short;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      onSelect?.(track.id);
    });
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    const obj = new CSS2DObject(el);
    obj.center.set(0.5, 0.5);
    obj.visible = false;
    group.add(obj);
    return { track, el, obj, state: null, flags: {} };
  });

  // Cluster badges live in a plain overlay positioned in screen space.
  const pool = [];
  const getBadge = (i) => {
    while (pool.length <= i) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'climber-cluster';
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (b._world) onClusterSelect?.(b._world.clone(), b._ids);
      });
      overlay.append(b);
      pool.push(b);
    }
    return pool[i];
  };

  const setFlag = (it, name, on) => {
    if (it.flags[name] === on) return;
    it.flags[name] = on;
    it.el.classList.toggle(name, on);
  };

  const world = new THREE.Vector3();
  const ndc = new THREE.Vector3();

  const update = (time, camera, picker, width, height) => {
    group.updateMatrixWorld();
    const visible = [];
    for (const it of items) {
      const s = trackSet.stateAt(it.track, time);
      it.state = s;
      const show = !!s && s.status !== 'evacuated';
      it.obj.visible = show;
      if (!show) continue;
      it.obj.position.set(
        s.x + it.track.offset.x,
        (s.y - geo.baseElevation + LIFT) * exaggeration,
        s.z + it.track.offset.z,
      );
      it.obj.updateMatrixWorld();
      it.obj.getWorldPosition(world);
      ndc.copy(world).project(camera);
      if (ndc.z > 1 || Math.abs(ndc.x) > 1.1 || Math.abs(ndc.y) > 1.1) continue;
      it.screen = { x: ((ndc.x + 1) / 2) * width, y: ((1 - ndc.y) / 2) * height };
      it.world = world.clone();
      const dist = camera.position.distanceTo(world);
      setFlag(it, 'is-occluded', !!picker?.ready && picker.isOccluded(world, Math.max(40, dist * 0.012)));
      setFlag(it, 'is-memorial', s.status === 'died');
      setFlag(it, 'is-moving', s.moving);
      setFlag(it, 'is-focus', it.track.id === focusId);
      setFlag(it, 'is-dimmed', !!focusId && it.track.id !== focusId);
      visible.push(it);
    }

    // Greedy screen-space clustering (the focused climber is never clustered).
    const clusters = [];
    const used = new Set();
    for (const it of visible) {
      if (used.has(it) || it.track.id === focusId) continue;
      const members = [it];
      for (const other of visible) {
        if (other === it || used.has(other) || other.track.id === focusId) continue;
        if (other.world.distanceTo(it.world) > CLUSTER_WORLD) continue;
        if (Math.hypot(other.screen.x - it.screen.x, other.screen.y - it.screen.y) < CLUSTER_RADIUS) members.push(other);
      }
      if (members.length > 1) {
        members.forEach((m) => used.add(m));
        clusters.push(members);
      }
    }
    // Badges that would overlap on screen merge into one (names stay in the tooltip).
    const centre = (ms) => ({
      x: ms.reduce((a, m) => a + m.screen.x, 0) / ms.length,
      y: ms.reduce((a, m) => a + m.screen.y, 0) / ms.length,
    });
    for (let merged = true; merged; ) {
      merged = false;
      outer: for (let i = 0; i < clusters.length; i++) {
        for (let j = i + 1; j < clusters.length; j++) {
          const a = centre(clusters[i]);
          const b = centre(clusters[j]);
          if (Math.abs(a.x - b.x) < 56 && Math.abs(a.y - b.y) < 22) {
            clusters[i].push(...clusters[j]);
            clusters.splice(j, 1);
            merged = true;
            break outer;
          }
        }
      }
    }
    const onScreen = new Set(visible);
    for (const it of items) {
      setFlag(it, 'is-clustered', used.has(it));
      // Only markers you can see are in the tab order (clustered ones are reached through their badge).
      const tab = it.obj.visible && onScreen.has(it) && !used.has(it) ? 0 : -1;
      if (it.el.tabIndex !== tab) it.el.tabIndex = tab;
    }

    clusters.forEach((members, i) => {
      const b = getBadge(i);
      const { x: cx, y: cy } = centre(members);
      const center = members.reduce((a, m) => a.add(m.world), new THREE.Vector3()).divideScalar(members.length);
      const byTeam = new Map();
      for (const m of members) {
        const k = m.track.team.id;
        if (!byTeam.has(k)) byTeam.set(k, { team: m.track.team, n: 0 });
        byTeam.get(k).n++;
      }
      const key = [...byTeam.values()].map((v) => `${v.team.id}:${v.n}`).join('|');
      if (b._key !== key) {
        b._key = key;
        b.innerHTML = [...byTeam.values()]
          .map(
            (v) =>
              `<span class="climber-cluster__team climber-cluster__team--${v.team.shape}" style="--team:${v.team.color}"><span class="climber-cluster__shape"></span>${v.n}</span>`,
          )
          .join('');
      }
      const names = members.map((m) => m.track.climber.name).join(', ');
      b.setAttribute('aria-label', `${members.length} climbers: ${names}. Zoom in`);
      b.title = names;
      b._world = center;
      b._ids = members.map((m) => m.track.id);
      b.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%)`;
      b.classList.toggle('is-dimmed', !!focusId);
      b.hidden = false;
    });
    for (let i = clusters.length; i < pool.length; i++) pool[i].hidden = true;
  };

  return {
    group,
    update,
    setFocus(id) {
      focusId = id;
    },
    setExaggeration(v) {
      exaggeration = v;
    },
    /** Where a climber's marker is at `time` (null when not on the mountain). */
    positionAt(id, time) {
      const it = items.find((i) => i.track.id === id);
      const s = it && trackSet.stateAt(it.track, time);
      if (!s || s.status === 'evacuated') return null;
      return new THREE.Vector3(s.x + it.track.offset.x, (s.y - geo.baseElevation + LIFT) * exaggeration, s.z + it.track.offset.z);
    },
    /** Current world position of a climber's marker (for camera focus). */
    worldPositionOf(id) {
      const it = items.find((i) => i.track.id === id);
      return it?.obj.visible ? it.obj.getWorldPosition(new THREE.Vector3()) : null;
    },
    stateOf(id) {
      return items.find((i) => i.track.id === id)?.state ?? null;
    },
  };
}
