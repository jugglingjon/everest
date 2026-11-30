/**
 * Sun position and weather over time, for day/night and storm effects.
 */
const rad = Math.PI / 180;

/**
 * Approximate solar elevation and azimuth (degrees; azimuth clockwise from
 * north) for a time and place. Accurate to well under a degree, which is
 * plenty for lighting: it puts sunrise on 10 May 1996 at Everest at about
 * 05:15 Nepal time and sunset at about 18:35.
 */
export function solarPosition(ms, latDeg, lonDeg) {
  const d = ms / 86400000 + 2440587.5 - 2451545.0; // days since J2000
  const g = ((357.529 + 0.98560028 * d) % 360) * rad;
  const q = (280.459 + 0.98564736 * d) % 360;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const e = (23.439 - 0.00000036 * d) * rad;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const ha = (gmst * 15 + lonDeg) * rad - ra;
  const lat = latDeg * rad;
  const el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(ha));
  return { elevation: el / rad, azimuth: ((az / rad) % 360 + 360) % 360 };
}

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 0 at night, 1 in full daylight, blending through civil twilight. */
export function daylight(sun) {
  return smoothstep(-9, 4, sun.elevation);
}

/**
 * Storm intensity (0–1) and the label of the latest weather keyframe at
 * `ms`, linearly interpolated between keyframes.
 */
export function createStormCurve(weather) {
  const keys = weather.storm.map((k) => ({ ...k, ms: Date.parse(k.t) }));
  return (ms) => {
    if (ms <= keys[0].ms) return { intensity: keys[0].intensity, key: null };
    for (let i = 1; i < keys.length; i++) {
      const b = keys[i];
      if (ms < b.ms) {
        const a = keys[i - 1];
        const f = (ms - a.ms) / (b.ms - a.ms);
        return { intensity: a.intensity + (b.intensity - a.intensity) * f, key: a };
      }
    }
    return { intensity: keys.at(-1).intensity, key: null };
  };
}
