/**
 * Map style presets. Each preset drives the terrain shader palette, the
 * diorama walls, lighting and the drop shadow. The page backdrop and UI
 * theme for each preset live in src/styles/_tokens.scss (body[data-style]).
 */
export const MAP_STYLES = {
  relief: {
    label: 'Relief',
    terrain: {
      rock1: '#8f7860',
      rock2: '#bda483',
      debris: '#b5a184',
      glacier: '#d3d8d6',
      snow: '#fbf8f1',
      contour: '#7c4a30',
      contourOpacity: 0.32,
      deathTint: '#d0563a',
      deathTintOpacity: 0.16,
      deathLine: '#b23a22',
      strata: 0.22,
      snowline: 5500,
      snowSlope: 0.36,
    },
    walls: { top: '#a68c6c', bottom: '#5b4835', band: '#c9b391', glow: 0.25 },
    sun: { color: '#fff1dc', intensity: 2.7, azimuth: 140, elevation: 36 },
    hemi: { sky: '#eef0f4', ground: '#9a8468', intensity: 1.05 },
    dropShadow: { color: '#4d3b28', opacity: 0.35 },
    route: { color: '#2a2018', casing: '#fdf9f0' },
    exposure: 1.0,
  },
  alpine: {
    label: 'Alpine',
    terrain: {
      rock1: '#57504a',
      rock2: '#7b7064',
      debris: '#8a8277',
      glacier: '#b9c7d3',
      snow: '#f5f9fd',
      contour: '#24344a',
      contourOpacity: 0.22,
      deathTint: '#d8493a',
      deathTintOpacity: 0.1,
      deathLine: '#c23a2c',
      strata: 0.25,
      snowline: 5450,
      snowSlope: 0.37,
    },
    walls: { top: '#665d53', bottom: '#2c2823', band: '#857a6d', glow: 0.25 },
    sun: { color: '#fff4e2', intensity: 3.1, azimuth: 150, elevation: 40 },
    hemi: { sky: '#c3d8ef', ground: '#5a534c', intensity: 1.1 },
    dropShadow: { color: '#2a3e57', opacity: 0.3 },
    route: { color: '#17202e', casing: '#ffffff' },
    exposure: 1.0,
  },
  twilight: {
    label: 'Twilight',
    terrain: {
      rock1: '#2b2842',
      rock2: '#423a5c',
      debris: '#35334f',
      glacier: '#4b5884',
      snow: '#aebde8',
      contour: '#7fd4ff',
      contourOpacity: 0.38,
      deathTint: '#ff6b6b',
      deathTintOpacity: 0.16,
      deathLine: '#ff8a7a',
      strata: 0.3,
      snowline: 5500,
      snowSlope: 0.36,
    },
    walls: { top: '#2f2b4a', bottom: '#0c0b17', band: '#3a3658', glow: 0.35 },
    sun: { color: '#b9c9ff', intensity: 1.9, azimuth: 245, elevation: 30 },
    hemi: { sky: '#3a4a82', ground: '#141226', intensity: 0.9 },
    dropShadow: { color: '#000000', opacity: 0.5 },
    route: { color: '#f3efe4', casing: '#0d1222' },
    exposure: 1.05,
  },
};

/**
 * "Auto" follows the story clock: Relief by day, Twilight by night, blended
 * through dawn and dusk (see src/sky.js). It is not a preset of its own.
 */
export const AUTO_STYLE = { id: 'auto', label: 'Auto', day: 'relief', night: 'twilight' };

/** Options shown in the settings panel, in order. */
export const STYLE_OPTIONS = [
  { id: 'auto', label: 'Auto', title: 'Follows the time of day: Relief by day, Twilight at night' },
  ...Object.entries(MAP_STYLES).map(([id, s]) => ({ id, label: s.label })),
];

export const DEFAULT_STYLE = 'auto';

const isHexColor = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgbToHex = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** Interpolate two style presets (numbers and hex colours), t = 0 → a, 1 → b. */
export function blendStyles(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const mix = (x, y) => {
    if (typeof x === 'number' && typeof y === 'number') return x + (y - x) * t;
    if (isHexColor(x) && isHexColor(y)) {
      const p = hexToRgb(x);
      const q = hexToRgb(y);
      return rgbToHex(p.map((v, i) => v + (q[i] - v) * t));
    }
    if (x && y && typeof x === 'object') {
      const out = {};
      for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) out[k] = k in x && k in y ? mix(x[k], y[k]) : (x[k] ?? y[k]);
      return out;
    }
    return t < 0.5 ? x : y;
  };
  return mix(a, b);
}
