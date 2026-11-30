#!/usr/bin/env node
/**
 * Validates the content data in public/data/: every reference resolves,
 * times are well-formed, and required fields are present.
 * Usage: npm run validate
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data');
const load = async (name) => JSON.parse(await readFile(path.join(DATA, `${name}.json`), 'utf8'));

const [teams, climbers, sources, chapters, events, landmarks, route] = await Promise.all(
  ['teams', 'climbers', 'sources', 'chapters', 'events', 'landmarks', 'route'].map(load),
);

const errors = [];
const warnings = [];
const ids = (list) => new Set(list.map((x) => x.id));
const teamIds = ids(teams);
const climberIds = ids(climbers);
const sourceIds = ids(sources);
const chapterIds = ids(chapters);
const placeIds = ids(landmarks);

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}\+05:45$/;
const checkTime = (where, t) => {
  if (!ISO.test(t) || Number.isNaN(Date.parse(t))) errors.push(`${where}: bad time "${t}" (expected YYYY-MM-DDTHH:MM+05:45)`);
};
const checkSources = (where, list) => {
  if (!list?.length) errors.push(`${where}: no sources`);
  for (const s of list ?? []) if (!sourceIds.has(s)) errors.push(`${where}: unknown source "${s}"`);
};
const dupes = (name, list) => {
  const seen = new Set();
  for (const { id } of list) {
    if (seen.has(id)) errors.push(`${name}: duplicate id "${id}"`);
    seen.add(id);
  }
};

[['teams', teams], ['climbers', climbers], ['sources', sources], ['chapters', chapters], ['events', events], ['landmarks', landmarks]].forEach(
  ([n, l]) => dupes(n, l),
);

for (const t of teams) if (t.leader && !climberIds.has(t.leader)) errors.push(`team ${t.id}: unknown leader "${t.leader}"`);

for (const c of climbers) {
  const w = `climber ${c.id}`;
  if (!teamIds.has(c.team)) errors.push(`${w}: unknown team "${c.team}"`);
  if (!c.name || !c.bio || !c.role) errors.push(`${w}: missing name, role or bio`);
  if (!['survived', 'died'].includes(c.fate)) errors.push(`${w}: fate must be "survived" or "died"`);
  if (c.summit) checkTime(`${w} summit`, c.summit.time);
  if (c.turnedBack) checkTime(`${w} turnedBack`, c.turnedBack.time);
  if (c.stoppedAt) {
    checkTime(`${w} stoppedAt`, c.stoppedAt.time);
    if (!placeIds.has(c.stoppedAt.where)) errors.push(`${w}: unknown place "${c.stoppedAt.where}"`);
  }
  checkSources(w, c.sources);
  if (c.verify?.length) warnings.push(`${w}: to verify — ${c.verify.join('; ')}`);
}

for (const ch of chapters) {
  checkTime(`chapter ${ch.id} start`, ch.start);
  checkTime(`chapter ${ch.id} end`, ch.end);
  if (Date.parse(ch.end) <= Date.parse(ch.start)) errors.push(`chapter ${ch.id}: end before start`);
}

for (const e of events) {
  const w = `event ${e.id}`;
  if (!chapterIds.has(e.chapter)) errors.push(`${w}: unknown chapter "${e.chapter}"`);
  if (!placeIds.has(e.place)) errors.push(`${w}: unknown place "${e.place}"`);
  checkTime(w, e.time);
  for (const c of e.climbers ?? []) if (!climberIds.has(c)) errors.push(`${w}: unknown climber "${c}"`);
  checkSources(w, e.sources);
  for (const a of e.accountsDiffer ?? []) checkSources(`${w} accountsDiffer`, a.sources);
  if (!e.title || !e.summary || !e.body) errors.push(`${w}: missing title, summary or body`);
}

for (const l of landmarks) {
  const w = `landmark ${l.id}`;
  if (typeof l.lat !== 'number' || typeof l.lon !== 'number') errors.push(`${w}: missing lat/lon`);
  for (const a of l.altitudes ?? []) if (!sourceIds.has(a.source)) errors.push(`${w}: unknown altitude source "${a.source}"`);
  for (const s of l.positionSources ?? []) if (!sourceIds.has(s)) errors.push(`${w}: unknown position source "${s}"`);
  if (l.positionSource && !sourceIds.has(l.positionSource)) errors.push(`${w}: unknown position source "${l.positionSource}"`);
}

for (const p of route.points) if (p.waypoint && !placeIds.has(p.waypoint)) errors.push(`route: unknown waypoint "${p.waypoint}"`);

for (const w of warnings) console.log(`  note  ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`  ERROR ${e}`);
  console.error(`\n${errors.length} error(s).`);
  process.exit(1);
}
console.log(
  `\nData OK: ${teams.length} teams, ${climbers.length} people, ${events.length} events, ${chapters.length} chapters, ${landmarks.length} places, ${sources.length} sources.`,
);
