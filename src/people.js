import { formatTime, formatWhen } from './time.js';

/** "Reached the summit about 14:30 on 10 May · Died near the South Summit…" */
export function outcomeLine(c) {
  const parts = [];
  if (c.summit) parts.push(`Reached the summit ${c.summit.approx ? 'about ' : 'at '}${formatTime(Date.parse(c.summit.time))} on 10 May`);
  else if (c.turnedBack) parts.push(`Turned back ${formatWhen(Date.parse(c.turnedBack.time))}, ${c.turnedBack.where.toLowerCase()}`);
  else if (c.stoppedAt) parts.push(c.stoppedAt.reason);
  parts.push(c.fate === 'died' ? c.fateNote ?? 'Died' : c.fateNote ?? 'Survived');
  return parts.join(' · ');
}

/** "Expedition leader and guide · New Zealand · 35 in 1996" */
export function factsLine(c) {
  return [c.role, c.nationality, c.ageIn1996 ? `${c.ageIn1996} in 1996` : null].filter(Boolean).join(' · ');
}
