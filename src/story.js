/**
 * The story's running order, shared by the 3D map and the text timeline (so
 * it uses no three.js and runs in Node at build time too).
 */

/** Events closer together than this are presented one after another. */
const TIE_GAP = 15 * 60000;

/**
 * Events the narrative camera presents (those with an authored shot, except
 * the epilogue), in order, each with `at`: when it is presented. Simultaneous
 * events are spread out so each gets its own moment.
 */
export function storyShots(events, rangeStart, rangeEnd) {
  const list = events
    .filter((e) => e.camera && e.chapter !== 'epilogue')
    .map((e) => ({ event: e, time: Date.parse(e.time) }))
    .filter((s) => s.time >= rangeStart && s.time <= rangeEnd)
    .sort((a, b) => a.time - b.time);
  let prev = -Infinity;
  for (const s of list) {
    s.at = Math.max(s.time, prev + TIE_GAP);
    prev = s.at;
  }
  return list;
}

/**
 * Every event inside the timeline's range, in the order it is presented and
 * numbered (1…n): { event, ms (when it happened), at (when it is shown) }.
 * Events at the same moment are at least a minute apart.
 */
export function storyEvents(events, rangeStart, rangeEnd) {
  const shotAt = new Map(storyShots(events, rangeStart, rangeEnd).map((s) => [s.event.id, s.at]));
  const list = events
    .map((event) => ({ event, ms: Date.parse(event.time) }))
    .filter((s) => s.ms >= rangeStart && s.ms <= rangeEnd)
    .map((s) => ({ ...s, at: shotAt.get(s.event.id) ?? s.ms }))
    .sort((a, b) => a.at - b.at || a.ms - b.ms);
  for (let i = 1; i < list.length; i++) list[i].at = Math.max(list[i].at, list[i - 1].at + 60000);
  return list;
}
