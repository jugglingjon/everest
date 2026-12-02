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

/**
 * When an event happened, for display: "about 14:32, 10 May", or the event's
 * own label (e.g. "Mid-April 1996") when it is outside the timeline's week.
 */
export function formatEventWhen(event) {
  return event.when ?? formatWhen(Date.parse(event.time), event.timeApprox !== false);
}

/** Midnight (Nepal time) at or before `ms`. */
export function nptMidnight(ms) {
  const d = npt(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - NPT_OFFSET;
}

/** "1996-05-10T14:32" in Nepal time (for links). */
export function toNptIso(ms) {
  const d = npt(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** Parse "1996-05-10T14:32" (Nepal time unless an offset is given); NaN if invalid. */
export function parseNpt(text) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text ?? '')) return NaN;
  return Date.parse(/[+-]\d{2}:\d{2}$|Z$/.test(text) ? text : `${text}+05:45`);
}
