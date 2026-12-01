import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { formatTime, formatDay } from '../time.js';

const LIFT = 25; // metres above terrain, like the place labels

/**
 * Numbered event markers ("hotspots") on the mountain.
 *
 * Only the events of the chapter the story is in are shown, one per place:
 * the latest one that has happened there, otherwise the next one to come.
 * The current event is highlighted. Hovering shows a short teaser; clicking
 * opens the event. Markers hide when terrain blocks the view of them.
 */
export function createEventPins(geo, { events, landmarks }, { onSelect } = {}) {
  const group = new THREE.Group();
  group.name = 'event-pins';
  const placeById = Object.fromEntries(landmarks.map((l) => [l.id, l]));
  let exaggeration = 1;

  const items = events.map((event, index) => {
    const ms = Date.parse(event.time);
    const when = `${event.timeApprox === false ? '' : 'about '}${formatTime(ms)}, ${formatDay(ms)}`;
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'event-pin is-hidden';
    el.tabIndex = -1;
    el.setAttribute('aria-label', `Event ${index + 1}: ${event.title}, ${when}`);
    el.innerHTML = `
      <span class="event-pin__teaser" aria-hidden="true">
        <span class="event-pin__when"></span>
        <strong class="event-pin__title"></strong>
        <span class="event-pin__summary"></span>
      </span>
      <span class="event-pin__badge" aria-hidden="true"></span>
      <span class="event-pin__stem" aria-hidden="true"></span>`;
    el.querySelector('.event-pin__badge').textContent = String(index + 1);
    el.querySelector('.event-pin__when').textContent = `${index + 1} · ${when}`;
    el.querySelector('.event-pin__title').textContent = event.title;
    el.querySelector('.event-pin__summary').textContent = event.summary ?? '';
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      onSelect?.(event);
    });
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    const obj = new CSS2DObject(el);
    obj.center.set(0.5, 1);
    group.add(obj);
    return { event, ms, index, el, obj, place: placeById[event.place], state: null, wanted: false, hidden: true, size: null };
  });

  const placeObjects = () => {
    for (const it of items) {
      if (!it.place) continue;
      const { x, z } = geo.toLocal(it.place.lat, it.place.lon);
      it.obj.position.set(x, (geo.elevationAt(x, z) - geo.baseElevation + LIFT) * exaggeration, z);
    }
  };
  placeObjects();

  const setFlag = (it, name, on) => it.el.classList.toggle(name, on);

  /** Choose which events are shown at `time`. Call when story time changes. */
  const setTime = (time) => {
    let current = null;
    for (const it of items) if (it.ms <= time) current = it;
    const chapter = (current ?? items[0])?.event.chapter;
    const byPlace = new Map();
    for (const it of items) {
      if (it.event.chapter !== chapter || !it.place) continue;
      const prev = byPlace.get(it.event.place);
      const happened = it.ms <= time;
      // Per place: the latest event that has happened, else the earliest to come.
      if (!prev || (happened && (prev.ms > time || it.ms > prev.ms))) byPlace.set(it.event.place, it);
    }
    const shown = new Set(byPlace.values());
    for (const it of items) {
      it.wanted = shown.has(it);
      const state = it === current ? 'current' : it.ms <= time ? 'past' : 'upcoming';
      if (state !== it.state) {
        it.state = state;
        setFlag(it, 'is-current', state === 'current');
        setFlag(it, 'is-upcoming', state === 'upcoming');
      }
    }
  };

  const world = new THREE.Vector3();
  const ndc = new THREE.Vector3();
  const rank = { current: 0, past: 1, upcoming: 2 };

  /** Occlusion and overlap between pins. Call after the camera moves. */
  const update = (camera, picker, width, height) => {
    group.updateMatrixWorld();
    const candidates = [];
    for (const it of items) {
      if (!it.wanted) {
        setHidden(it, true);
        continue;
      }
      it.obj.getWorldPosition(world);
      ndc.copy(world).project(camera);
      const onScreen = ndc.z < 1 && Math.abs(ndc.x) < 1.05 && Math.abs(ndc.y) < 1.05;
      const dist = camera.position.distanceTo(world);
      let visible = onScreen;
      if (visible && picker?.ready) visible = !picker.isOccluded(world, Math.max(40, dist * 0.012));
      if (!visible) {
        setHidden(it, true);
        continue;
      }
      it.screen = { x: ((ndc.x + 1) / 2) * width, y: ((1 - ndc.y) / 2) * height };
      candidates.push(it);
    }
    // When two pins overlap on screen, the current event wins, then the most recent.
    candidates.sort((a, b) => rank[a.state] - rank[b.state] || b.ms - a.ms);
    const placed = [];
    for (const it of candidates) {
      const r = 15; // badge radius + a little room
      const box = { l: it.screen.x - r, r: it.screen.x + r, t: it.screen.y - 82, b: it.screen.y - 52 };
      const overlaps = placed.some((p) => box.l < p.r && box.r > p.l && box.t < p.b && box.b > p.t);
      setHidden(it, overlaps);
      if (!overlaps) placed.push(box);
    }
  };

  function setHidden(it, hidden) {
    if (it.hidden === hidden) return;
    it.hidden = hidden;
    it.el.classList.toggle('is-hidden', hidden);
    it.el.tabIndex = hidden ? -1 : 0;
  }

  return {
    group,
    setTime,
    update,
    setExaggeration(v) {
      exaggeration = v;
      placeObjects();
    },
  };
}
