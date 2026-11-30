/** Altitude formatting in metres or feet (1996 accounts mostly use feet). */
const FT_PER_M = 3.28084;
const fmt = new Intl.NumberFormat('en-US');

export const toFeet = (m) => m * FT_PER_M;

/** "8,849 m" / "29,032 ft". */
export function formatAltitude(metres, units = 'm', { approx = false } = {}) {
  const value = units === 'ft' ? Math.round(toFeet(metres)) : Math.round(metres);
  return `${approx ? '≈' : ''}${fmt.format(value)} ${units === 'ft' ? 'ft' : 'm'}`;
}

/** "5,400–6,000 m". */
export function formatRange([lo, hi], units = 'm') {
  const conv = (v) => fmt.format(Math.round(units === 'ft' ? toFeet(v) : v));
  return `${conv(lo)}–${conv(hi)} ${units === 'ft' ? 'ft' : 'm'}`;
}

/** Altitude text for a place: documented value (≈ when approximate) or a range. */
export function formatPlaceAltitude(place, units = 'm') {
  if (typeof place.altitude === 'number') return formatAltitude(place.altitude, units, { approx: place.approx });
  if (place.altitudeRange) return formatRange(place.altitudeRange, units);
  return '';
}

/** "27.9740° N, 86.9310° E". */
export function formatLatLon(lat, lon) {
  return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'W'}`;
}
