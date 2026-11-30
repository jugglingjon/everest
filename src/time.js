/** Time helpers. All story times are Nepal time (UTC+5:45). */
const NPT_OFFSET = (5 * 60 + 45) * 60000;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const npt = (ms) => new Date(ms + NPT_OFFSET);
const pad = (n) => String(n).padStart(2, '0');

/** "14:32" */
export function formatTime(ms) {
  const d = npt(ms);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** "10 May" */
export function formatDay(ms) {
  const d = npt(ms);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** "Fri 10 May 1996" */
export function formatDate(ms) {
  const d = npt(ms);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** "about 14:32, 10 May" (approximate times get "about") */
export function formatWhen(ms, approx = true) {
  return `${approx ? 'about ' : ''}${formatTime(ms)}, ${formatDay(ms)}`;
}

/** Midnight (Nepal time) at or before `ms`. */
export function nptMidnight(ms) {
  const d = npt(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - NPT_OFFSET;
}
