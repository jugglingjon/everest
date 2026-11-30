/**
 * Climber tracks: turns keyframes (place + time) into densely sampled paths.
 *
 * - Between two positions on the route, the climber follows the route
 *   (by chainage), so paths hug the mountain instead of cutting through it.
 * - Off-route moves (e.g. the South Col huddle) are straight lines draped
 *   on the terrain.
 * - Each sample carries a timestamp, so the path can be revealed up to any
 *   moment and the climber's position interpolated.
 */

const ON_ROUTE_TOLERANCE = 90; // metres: places closer than this to the route snap onto it
const STEP = 15; // metres between off-route samples
const CONF_RANK = { documented: 0, estimated: 1, reconstructed: 2 };
const xz = (v) => ({ x: v.x, z: v.z });

export function buildTracks({ geo, route, landmarks, tracksData, climbers, teams }) {
  const placeById = Object.fromEntries(landmarks.map((l) => [l.id, l]));
  const teamById = Object.fromEntries(teams.map((t) => [t.id, t]));
  const climberById = Object.fromEntries(climbers.map((c) => [c.id, c]));

  // Flat (x,z) route samples for projecting places onto the route.
  const rp = route.points;
  const project = (x, z) => {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < rp.length; i++) {
      const d = (rp[i].x - x) ** 2 + (rp[i].z - z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return { s: route.chainage[best], dist: Math.sqrt(bestD) };
  };

  const resolve = (k) => {
    if (k.between) {
      const [a, b] = k.between;
      const s = route.waypoints[a] + (route.waypoints[b] - route.waypoints[a]) * k.f;
      return { onRoute: true, s, ...xz(route.positionAt(s)) };
    }
    if (k.at && route.waypoints[k.at] != null) {
      const s = route.waypoints[k.at];
      return { onRoute: true, s, ...xz(route.positionAt(s)) };
    }
    const ll = k.at ? placeById[k.at] : k;
    const { x, z } = geo.toLocal(ll.lat, ll.lon);
    const p = project(x, z);
    if (p.dist < ON_ROUTE_TOLERANCE) return { onRoute: true, s: p.s, ...xz(route.positionAt(p.s)) };
    return { onRoute: false, x, z };
  };

  const tracks = tracksData.tracks.map((tr, index) => {
    const climber = climberById[tr.climber];
    const team = teamById[climber.team];
    const t = [];
    const x = [];
    const y = [];
    const z = [];
    const segments = [];
    const push = (time, px, pz, py) => {
      t.push(time);
      x.push(px);
      z.push(pz);
      y.push(py ?? geo.elevationAt(px, pz));
    };

    const kfs = tr.keyframes.map((k) => ({ ...k, time: Date.parse(k.t), pos: resolve(k) }));
    push(kfs[0].time, kfs[0].pos.x, kfs[0].pos.z);

    for (let i = 1; i < kfs.length; i++) {
      const a = kfs[i - 1];
      const b = kfs[i];
      const i0 = t.length - 1;
      const dt = b.time - a.time;
      const conf = CONF_RANK[a.conf] > CONF_RANK[b.conf] ? a.conf : b.conf;

      if (a.pos.onRoute && b.pos.onRoute && Math.abs(b.pos.s - a.pos.s) > 1) {
        // Follow the route between the two chainages.
        const s0 = a.pos.s;
        const s1 = b.pos.s;
        const dir = Math.sign(s1 - s0);
        const span = Math.abs(s1 - s0);
        const inner = [];
        for (let j = 0; j < rp.length; j++) {
          const s = route.chainage[j];
          if (dir > 0 ? s > s0 && s < s1 : s < s0 && s > s1) inner.push(j);
        }
        if (dir < 0) inner.reverse();
        for (const j of inner) push(a.time + (dt * Math.abs(route.chainage[j] - s0)) / span, rp[j].x, rp[j].z, rp[j].y);
        const end = route.positionAt(s1);
        push(b.time, end.x, end.z, end.y);
      } else {
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const dist = Math.hypot(dx, dz);
        const n = Math.max(1, Math.ceil(dist / STEP));
        for (let j = 1; j <= n; j++) push(a.time + (dt * j) / n, a.pos.x + (dx * j) / n, a.pos.z + (dz * j) / n);
      }
      const i1 = t.length - 1;
      const rise = y[i1] - y[i0];
      const moving = Math.hypot(x[i1] - x[i0], z[i1] - z[i0]) > 5 || Math.abs(rise) > 5;
      segments.push({ i0, i1, moving, dir: rise < -5 ? 'down' : 'up', conf, tStart: a.time, tEnd: b.time });
    }

    const last = kfs[kfs.length - 1];
    // Small constant lateral offset per climber so parallel paths and markers
    // at camps separate when zoomed in. Golden-angle spiral.
    const angle = index * 2.39996;
    const radius = 10 + (index % 4) * 6;

    return {
      id: tr.climber,
      climber,
      team,
      keyframes: kfs,
      t: Float64Array.from(t),
      x: Float32Array.from(x),
      y: Float32Array.from(y),
      z: Float32Array.from(z),
      segments,
      offset: { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius },
      start: kfs[0].time,
      end: last.time,
      endStatus: last.status ?? null,
      endNote: last.note ?? null,
    };
  });

  /**
   * State of a track at time `time` (ms):
   *   null before the track starts;
   *   { x, y (elevation), z, status: 'active'|'died'|'evacuated', moving, dir, conf }
   */
  const stateAt = (track, time) => {
    if (time < track.start) return null;
    const { t } = track;
    if (time >= track.end) {
      const n = t.length - 1;
      const status = track.endStatus ?? 'active';
      return { x: track.x[n], y: track.y[n], z: track.z[n], status, moving: false, dir: 'up', conf: track.keyframes.at(-1).conf };
    }
    let lo = 0;
    let hi = t.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (t[mid] <= time) lo = mid;
      else hi = mid;
    }
    const f = t[hi] > t[lo] ? (time - t[lo]) / (t[hi] - t[lo]) : 0;
    const seg = track.segments.find((s) => time >= s.tStart && time < s.tEnd);
    return {
      x: track.x[lo] + (track.x[hi] - track.x[lo]) * f,
      y: track.y[lo] + (track.y[hi] - track.y[lo]) * f,
      z: track.z[lo] + (track.z[hi] - track.z[lo]) * f,
      status: 'active',
      moving: !!seg?.moving,
      dir: seg?.dir ?? 'up',
      conf: seg?.conf ?? 'documented',
    };
  };

  return { tracks, stateAt, byId: Object.fromEntries(tracks.map((tr) => [tr.id, tr])) };
}
