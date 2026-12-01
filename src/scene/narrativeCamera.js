import * as THREE from 'three';

const TIE_GAP = 15 * 60000; // events closer than this are presented one after another
const MOVE_FROM = 0.45; // fraction of an interval spent holding on the current shot…
const MOVE_TO = 0.92; // …before gliding to arrive at the next one just before it happens

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * t * (t * (t * 6 - 15) + 10); // smootherstep
};
const lerp = (a, b, t) => a + (b - a) * t;
const lerpBearing = (a, b, t) => a + ((((b - a) % 360) + 540) % 360 - 180) * t;

/**
 * The narrative camera: a camera pose that is a pure function of story time.
 *
 * Each timeline event has an authored shot (target place, distance, compass
 * bearing from target to camera, polar angle from vertical). Between two
 * events the camera holds on the first shot, then glides — panning across the
 * mountain and pulling back for long moves — to arrive at the next shot just
 * before that event happens. Because the pose depends only on time, switching
 * back from Free Look lands exactly where the story is.
 */
export function createNarrativeCamera({ geo, events, landmarks, chapters, rangeStart, rangeEnd, homePose }) {
  const placeById = Object.fromEntries(landmarks.map((l) => [l.id, l]));
  const chapterById = Object.fromEntries(chapters.map((c) => [c.id, c]));
  let exaggeration = 1;

  // Events in the timeline's range that have a shot, in story order. The
  // epilogue (e.g. the north side) is told separately, not by the camera.
  const list = events
    .filter((e) => e.camera && e.chapter !== 'epilogue')
    .map((e) => ({ event: e, time: Date.parse(e.time) }))
    .filter((s) => s.time >= rangeStart && s.time <= rangeEnd)
    .sort((a, b) => a.time - b.time);
  // Simultaneous events are presented one after another.
  let prev = -Infinity;
  for (const s of list) {
    s.at = Math.max(s.time, prev + TIE_GAP);
    prev = s.at;
    s.chapter = chapterById[s.event.chapter];
  }

  // Scene-space pose for each shot; recomputed when exaggeration changes or
  // when line-of-sight correction becomes possible.
  const shotPose = (shot, bearing = shot.event.camera.bearing, polar = shot.event.camera.polar) => {
    const cam = shot.event.camera;
    const place = placeById[cam.target];
    const { x, z } = geo.toLocal(place.lat, place.lon);
    const target = new THREE.Vector3(x, (geo.elevationAt(x, z) - geo.baseElevation + 40) * exaggeration, z);
    return { target, distance: cam.distance, bearing, polar };
  };
  const toPosition = ({ target, distance, bearing, polar }) => {
    const b = THREE.MathUtils.degToRad(bearing);
    const p = THREE.MathUtils.degToRad(polar);
    // Compass bearing: x = east, z = south (north is −z).
    return target.clone().add(new THREE.Vector3(Math.sin(b) * Math.sin(p), Math.cos(p), -Math.cos(b) * Math.sin(p)).multiplyScalar(distance));
  };

  const resolveAll = (isBlocked) => {
    for (const s of list) {
      const base = shotPose(s);
      s.pose = base;
      if (!isBlocked) continue;
      // If terrain hides the target, try steeper and then rotated views.
      search: for (const dp of [0, -8, -16, -24]) {
        for (const db of [0, 20, -20, 40, -40, 70, -70]) {
          const pose = { ...base, bearing: base.bearing + db, polar: Math.max(15, base.polar + dp) };
          const pos = toPosition(pose);
          const ground = (geo.elevationAt(pos.x, pos.z) - geo.baseElevation) * exaggeration + 150;
          if (pos.y > ground && !isBlocked(pos, pose.target, 40)) {
            s.pose = pose;
            break search;
          }
        }
      }
    }
  };
  resolveAll(null);

  const homeShot = () => {
    const { target, position } = homePose();
    const off = position.clone().sub(target);
    const distance = off.length();
    const polar = THREE.MathUtils.radToDeg(Math.acos(off.y / distance));
    const bearing = (THREE.MathUtils.radToDeg(Math.atan2(off.x, -off.z)) + 360) % 360;
    return { target, distance, bearing, polar };
  };

  /** Index of the shot being shown at `time` (−1 before the first). */
  const indexAt = (time) => {
    let i = -1;
    for (let k = 0; k < list.length; k++) if (list[k].at <= time) i = k;
    return i;
  };

  /** Camera { position, target } at `time`. */
  const poseAt = (time) => {
    const i = indexAt(time);
    // Before the first event: the overview, gliding in towards the first shot.
    const from = i < 0 ? { at: rangeStart, pose: homeShot() } : list[i];
    const to = list[i + 1];
    if (!to) return { position: toPosition(from.pose), target: from.pose.target.clone() };
    const f = (time - from.at) / Math.max(1, to.at - from.at);
    const t = smooth(MOVE_FROM, MOVE_TO, f);
    const a = from.pose;
    const b = to.pose;
    const target = a.target.clone().lerp(b.target, t);
    // Pull back while travelling between distant targets so the move reads as a pan across the mountain.
    const travel = a.target.distanceTo(b.target);
    const distance =
      Math.exp(lerp(Math.log(a.distance), Math.log(b.distance), t)) + travel * 0.5 * Math.sin(Math.PI * t);
    const pose = { target, distance, bearing: lerpBearing(a.bearing, b.bearing, t), polar: lerp(a.polar, b.polar, t) };
    return { position: toPosition(pose), target };
  };

  return {
    shots: list,
    poseAt,
    /** The event on screen at `time`, with its chapter (null before the first). */
    currentAt(time) {
      const i = indexAt(time);
      return i < 0 ? null : list[i];
    },
    /** When an event is presented (its time, nudged later if it ties with another). */
    timeOf(eventId) {
      return list.find((s) => s.event.id === eventId)?.at ?? null;
    },
    setExaggeration(v, isBlocked) {
      exaggeration = v;
      resolveAll(isBlocked);
    },
    /** Correct shots whose target is hidden by terrain (needs the picking BVH). */
    refine(isBlocked) {
      resolveAll(isBlocked);
    },
  };
}
