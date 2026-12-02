#!/usr/bin/env node
/**
 * Validates the content data in public/data/: every reference resolves,
 * times are well-formed, and required fields are present.
 * Usage: npm run validate
 */
import { readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data');
const load = async (name) => JSON.parse(await readFile(path.join(DATA, `${name}.json`), 'utf8'));

const [teams, climbers, sources, chapters, events, landmarks, route, tracks, weather] = await Promise.all(
  ['teams', 'climbers', 'sources', 'chapters', 'events', 'landmarks', 'route', 'tracks', 'weather'].map(load),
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
  for (const a of c.accountsDiffer ?? []) checkSources(`${w} accountsDiffer`, a.sources);
  if (c.born != null && !(c.born > 1900 && c.born < 1990)) errors.push(`${w}: "born" should be a year`);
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
  // Events outside the timeline (e.g. April, 1997) have a placeholder time and a
  // label saying when they happened, shown instead of the time.
  if (e.when != null && (typeof e.when !== 'string' || !e.when)) errors.push(`${w}: "when" must be a short label`);
  for (const c of e.climbers ?? []) if (!climberIds.has(c)) errors.push(`${w}: unknown climber "${c}"`);
  checkSources(w, e.sources);
  for (const a of e.accountsDiffer ?? []) checkSources(`${w} accountsDiffer`, a.sources);
  if (!e.title || !e.summary || !e.body) errors.push(`${w}: missing title, summary or body`);
  if (e.camera) {
    const c = e.camera;
    if (!placeIds.has(c.target)) errors.push(`${w}: camera target "${c.target}" is not a place`);
    if (!(c.distance >= 300 && c.distance <= 60000)) errors.push(`${w}: camera distance out of range`);
    if (!(c.bearing >= 0 && c.bearing < 360)) errors.push(`${w}: camera bearing must be 0–359`);
    if (!(c.polar >= 5 && c.polar <= 80)) errors.push(`${w}: camera polar angle must be 5–80`);
  }
}

for (const l of landmarks) {
  const w = `landmark ${l.id}`;
  if (typeof l.lat !== 'number' || typeof l.lon !== 'number') errors.push(`${w}: missing lat/lon`);
  for (const a of l.altitudes ?? []) if (!sourceIds.has(a.source)) errors.push(`${w}: unknown altitude source "${a.source}"`);
  for (const s of l.positionSources ?? []) if (!sourceIds.has(s)) errors.push(`${w}: unknown position source "${s}"`);
  if (l.positionSource && !sourceIds.has(l.positionSource)) errors.push(`${w}: unknown position source "${l.positionSource}"`);
  if (l.photo) {
    const ph = l.photo;
    for (const k of ['src', 'caption', 'author', 'license', 'licenseUrl', 'source']) {
      if (typeof ph[k] !== 'string' || !ph[k]) errors.push(`${w}: photo needs "${k}"`);
    }
    if (!(ph.width > 0 && ph.height > 0)) errors.push(`${w}: photo needs width and height`);
    for (const k of ['licenseUrl', 'source']) if (ph[k] && !/^https:\/\//.test(ph[k])) errors.push(`${w}: photo ${k} must be an https URL`);
    if (ph.src) {
      try {
        await access(path.join(DATA, '..', ph.src));
      } catch {
        errors.push(`${w}: photo file public/${ph.src} not found`);
      }
    }
  }
}

for (const p of route.points) if (p.waypoint && !placeIds.has(p.waypoint)) errors.push(`route: unknown waypoint "${p.waypoint}"`);

const waypointIds = new Set(route.points.filter((p) => p.waypoint).map((p) => p.waypoint));
const CONFS = new Set(['documented', 'estimated', 'reconstructed']);
const tracked = new Set();
for (const tr of tracks.tracks) {
  const w = `track ${tr.climber}`;
  if (!climberIds.has(tr.climber)) errors.push(`${w}: unknown climber`);
  if (tracked.has(tr.climber)) errors.push(`${w}: duplicate track`);
  tracked.add(tr.climber);
  let prev = -Infinity;
  tr.keyframes.forEach((k, i) => {
    const kw = `${w} keyframe ${i}`;
    checkTime(kw, k.t);
    const t = Date.parse(k.t);
    if (t < prev) errors.push(`${kw}: time goes backwards (${k.t})`);
    prev = t;
    const kinds = [k.at != null, k.between != null, k.lat != null].filter(Boolean).length;
    if (kinds !== 1) errors.push(`${kw}: needs exactly one of at / between / lat+lon`);
    if (k.at != null && !placeIds.has(k.at)) errors.push(`${kw}: unknown place "${k.at}"`);
    if (k.between) {
      for (const b of k.between) if (!waypointIds.has(b)) errors.push(`${kw}: "${b}" is not a route waypoint`);
      if (!(k.f >= 0 && k.f <= 1)) errors.push(`${kw}: f must be between 0 and 1`);
    }
    if (k.lat != null && (typeof k.lat !== 'number' || typeof k.lon !== 'number')) errors.push(`${kw}: bad lat/lon`);
    if (!CONFS.has(k.conf)) errors.push(`${kw}: conf must be documented, estimated or reconstructed`);
    if (k.status && !['died', 'evacuated'].includes(k.status)) errors.push(`${kw}: unknown status "${k.status}"`);
    if (k.status && i !== tr.keyframes.length - 1) errors.push(`${kw}: a status keyframe must be the last one`);
  });
  const c = climbers.find((x) => x.id === tr.climber);
  const last = tr.keyframes.at(-1);
  if (c && c.fate === 'died' && last?.status !== 'died') warnings.push(`${w}: climber died but track has no "died" keyframe`);
  if (c && c.fate !== 'died' && last?.status === 'died') errors.push(`${w}: track says died but climber fate is "${c.fate}"`);
}

let prevStorm = -Infinity;
weather.storm.forEach((k, i) => {
  const w = `weather keyframe ${i}`;
  checkTime(w, k.t);
  if (Date.parse(k.t) < prevStorm) errors.push(`${w}: time goes backwards`);
  prevStorm = Date.parse(k.t);
  if (!(k.intensity >= 0 && k.intensity <= 1)) errors.push(`${w}: intensity must be 0–1`);
  if (!k.label) errors.push(`${w}: missing label`);
  checkSources(w, k.sources);
});

for (const w of warnings) console.log(`  note  ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`  ERROR ${e}`);
  console.error(`\n${errors.length} error(s).`);
  process.exit(1);
}
console.log(
  `\nData OK: ${teams.length} teams, ${climbers.length} people, ${events.length} events, ${chapters.length} chapters, ${landmarks.length} places, ${sources.length} sources, ${tracks.tracks.length} tracks.`,
);
