/**
 * Tiny HTML-string helpers for the pages rendered at build time (text
 * timeline, sources and credits). Interpolated values are escaped unless
 * wrapped in raw(); arrays are joined; null / false / undefined render nothing.
 */
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);

const RAW = Symbol('raw');
export const raw = (s) => ({ [RAW]: s });
export const out = (v) => (v == null || v === false ? '' : Array.isArray(v) ? v.map(out).join('') : v[RAW] ?? esc(v));
export const html = (strings, ...values) => raw(strings.reduce((acc, s, i) => acc + s + (i < values.length ? out(values[i]) : ''), ''));
