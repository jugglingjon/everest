/**
 * The text timeline: the whole story as one readable, printable page. It is
 * rendered to static HTML at build time (see vite.config.js), so it needs no
 * WebGL and no JavaScript, and doubles as the fallback when the 3D map can't run.
 */
import { formatDate, formatDay, formatTime } from './time.js';
import { formatPlaceAltitude } from './units.js';
import { outcomeLine, factsLine } from './people.js';
import { storyEvents } from './story.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);

// Tagged template: interpolated values are escaped unless wrapped in raw().
// Arrays are joined, and null / false / undefined render nothing.
const RAW = Symbol('raw');
const raw = (s) => ({ [RAW]: s });
const out = (v) => (v == null || v === false ? '' : Array.isArray(v) ? v.map(out).join('') : v[RAW] ?? esc(v));
const html = (strings, ...values) => raw(strings.reduce((acc, s, i) => acc + s + (i < values.length ? out(values[i]) : ''), ''));

/** "Fri 10 May 1996", "10–11 May 1996" or "30 Apr – 2 May 1996". */
const daySpan = (start, end) => {
  const [d1, m1] = formatDay(start).split(' ');
  const [d2, m2] = formatDay(end).split(' ');
  if (d1 === d2 && m1 === m2) return formatDate(start);
  return m1 === m2 ? `${d1}–${d2} ${m2} 1996` : `${d1} ${m1} – ${d2} ${m2} 1996`;
};

/** Metres with feet, e.g. "8,849 m (29,032 ft)". */
const bothUnits = (place) => {
  const m = formatPlaceAltitude(place, 'm');
  return m ? `${m} (${formatPlaceAltitude(place, 'ft').replace('≈', '')})` : '';
};

/**
 * @param data  { events, chapters, climbers, teams, landmarks, sources, tracks }
 * @param opts  { rangeStart, rangeEnd } — the 3D timeline's week (for event numbers)
 * @returns HTML for the page's <main> content and table of contents
 */
export function renderTextTimeline(data, { rangeStart, rangeEnd }) {
  const teamById = Object.fromEntries(data.teams.map((t) => [t.id, t]));
  const climberById = Object.fromEntries(data.climbers.map((c) => [c.id, c]));
  const placeById = Object.fromEntries(data.landmarks.map((l) => [l.id, l]));
  const sourceById = Object.fromEntries(data.sources.map((s) => [s.id, s]));
  const tracked = new Set(data.tracks.tracks.map((t) => t.climber));
  const number = Object.fromEntries(storyEvents(data.events, rangeStart, rangeEnd).map((s, i) => [s.event.id, i + 1]));
  const chapters = [...data.chapters].sort((a, b) => a.number - b.number);

  const sourceLink = (id) => {
    const s = sourceById[id];
    const name = s?.short ?? s?.title ?? id;
    return s?.url ? html`<a href="${s.url}">${name}</a>` : name;
  };
  const sourcesLine = (ids) =>
    ids?.length ? html`<p class="tp-sources">Sources: ${ids.map((id, i) => [i ? ' · ' : '', sourceLink(id)])}</p>` : null;
  const shape = (team) => html`<span class="shape shape--${team.shape}" style="--team:${team.color}" aria-hidden="true"></span>`;

  // ----- Events, chapter by chapter -------------------------------------------
  const renderEvent = (e) => {
    const n = number[e.id];
    const place = placeById[e.place];
    const alt = place ? bothUnits(place) : '';
    const where = [place?.name, alt, e.placeConfidence ? `${e.placeConfidence} position` : null].filter(Boolean).join(' · ');
    const people = (e.climbers ?? []).map((id) => climberById[id]).filter(Boolean);
    return html`
      <li>
        <article class="tp-event" id="event-${e.id}" aria-labelledby="event-${e.id}-title">
          <p class="tp-event__when">
            ${n ? html`<span class="event-num" title="Event ${n}: the numbered marker on the 3D map">${n}</span>` : null}
            ${e.when
              ? html`<span class="tp-event__date">${e.when}</span>`
              : html`<time datetime="${e.time}">${formatDate(Date.parse(e.time))}, ${e.timeApprox === false ? '' : 'about '}${formatTime(Date.parse(e.time))}</time>`}
          </p>
          <h3 class="tp-event__title" id="event-${e.id}-title">${e.title}</h3>
          ${where ? html`<p class="tp-event__where">${where}</p>` : null}
          <p>${e.body}</p>
          ${people.length
            ? html`<p class="tp-event__people"><span class="tp-label">People involved:</span> ${people.map((c, i) => [
                i ? ', ' : '',
                html`<a href="#person-${c.id}">${shape(teamById[c.team])}${c.name}</a>`,
              ])}</p>`
            : null}
          ${(e.accountsDiffer ?? []).map(
            (a) => html`<p class="tp-differ"><strong>Where accounts differ:</strong> ${a.note} (${a.sources.map((id, i) => [i ? ' · ' : '', sourceLink(id)])})</p>`,
          )}
          <div class="tp-event__foot">
            ${sourcesLine(e.sources)}
            ${place ? html`<a class="tp-maplink" href="./#event=${e.id}">See it on the 3D map</a>` : null}
          </div>
        </article>
      </li>`;
  };

  const renderChapter = (ch) => {
    const events = data.events.filter((e) => e.chapter === ch.id).sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
    if (!events.length) return null;
    const span = ch.id === 'prologue' ? 'March to early May 1996' : ch.id === 'epilogue' ? 'After 14 May 1996' : daySpan(Date.parse(ch.start), Date.parse(ch.end));
    return html`
      <section class="tp-chapter" id="chapter-${ch.id}" aria-labelledby="chapter-${ch.id}-title">
        <header class="tp-chapter__head">
          <p class="tp-kicker">Chapter ${ch.number} · ${span}</p>
          <h2 id="chapter-${ch.id}-title">${ch.title}</h2>
          <p class="tp-chapter__summary">${ch.summary}</p>
        </header>
        <ol class="tp-events">${events.map(renderEvent)}</ol>
      </section>`;
  };

  // ----- People, team by team -------------------------------------------------
  const renderPerson = (c) => html`
    <li>
      <article class="tp-person" id="person-${c.id}" aria-labelledby="person-${c.id}-name">
        <h4 class="tp-person__name" id="person-${c.id}-name">${c.name}</h4>
        <p class="tp-person__facts">${factsLine(c)}${c.expedition ? ` · ${c.expedition}` : ''}</p>
        <p class="tp-person__outcome${c.fate === 'died' ? ' is-died' : ''}">${outcomeLine(c)}</p>
        <p>${c.bio}</p>
        <div class="tp-event__foot">
          ${sourcesLine(c.sources)}
          <a class="tp-maplink" href="./#climber=${c.id}">${tracked.has(c.id) ? 'Follow on the 3D map' : 'Open on the 3D map'}</a>
        </div>
      </article>
    </li>`;

  const people = html`
    <section class="tp-chapter" id="people" aria-labelledby="people-title">
      <header class="tp-chapter__head">
        <p class="tp-kicker">Who's who</p>
        <h2 id="people-title">The people</h2>
        <p class="tp-chapter__summary">Everyone in this account, by team. Ages are as given in the sources and may be a year out.</p>
      </header>
      ${data.teams.map((t) => {
        const members = data.climbers.filter((c) => c.team === t.id);
        return html`
          <section class="tp-team" aria-labelledby="team-${t.id}">
            <h3 class="tp-team__name" id="team-${t.id}">${shape(t)}${t.name}</h3>
            <p class="tp-team__blurb">${t.blurb}</p>
            <ol class="tp-people">${members.map(renderPerson)}</ol>
          </section>`;
      })}
    </section>`;

  // ----- Places ---------------------------------------------------------------
  const places = data.landmarks.filter((l) => l.type !== 'site' && l.description);
  const placesSection = html`
    <section class="tp-chapter" id="places" aria-labelledby="places-title">
      <header class="tp-chapter__head">
        <p class="tp-kicker">The route</p>
        <h2 id="places-title">Places</h2>
        <p class="tp-chapter__summary">Camps and landmarks on the South Col route, from Base Camp to the summit, and on the north side.</p>
      </header>
      <dl class="tp-places">
        ${places.map(
          (p) => html`
            <div class="tp-place" id="place-${p.id}">
              <dt>${p.name}${bothUnits(p) ? html` <span class="tp-place__alt">${bothUnits(p)}</span>` : null}</dt>
              <dd>${p.description} <a class="tp-maplink" href="./#place=${p.id}">Show on the 3D map</a></dd>
            </div>`,
        )}
      </dl>
    </section>`;

  // ----- Sources --------------------------------------------------------------
  const consulted = data.sources.filter((s) => s.consulted);
  const toCheck = data.sources.filter((s) => !s.consulted);
  const sourceItem = (s) =>
    html`<li>${s.author ? `${s.author}. ` : ''}${s.url ? html`<a href="${s.url}">${s.title}</a>` : html`<cite>${s.title}</cite>`}${s.publisher ? ` (${s.publisher})` : ''}${s.year ? ` (${s.year})` : ''}${s.note ? html`. <span class="tp-muted">${s.note}</span>` : ''}</li>`;
  const sourcesSection = html`
    <section class="tp-chapter" id="sources" aria-labelledby="sources-title">
      <header class="tp-chapter__head">
        <p class="tp-kicker">Where this comes from</p>
        <h2 id="sources-title">Sources</h2>
        <p class="tp-chapter__summary">The text paraphrases these published accounts. Times and positions on the mountain are approximate, and the accounts sometimes disagree. Where they do, the event says so.</p>
      </header>
      <h3 class="tp-subhead">Consulted</h3>
      <ul class="tp-list">${consulted.map(sourceItem)}</ul>
      <h3 class="tp-subhead">Books and films cited by those sources, still to be checked directly</h3>
      <ul class="tp-list">${toCheck.map(sourceItem)}</ul>
    </section>`;

  const toc = html`
    <ol class="tp-toc__list">
      ${chapters.map((ch) => (data.events.some((e) => e.chapter === ch.id) ? html`<li><a href="#chapter-${ch.id}"><span class="tp-toc__num">${ch.number}</span> ${ch.title}</a></li>` : null))}
    </ol>
    <ul class="tp-toc__list tp-toc__list--more">
      <li><a href="#people">The people</a></li>
      <li><a href="#places">Places</a></li>
      <li><a href="#sources">Sources</a></li>
    </ul>`;

  return {
    toc: out(toc),
    main: out([chapters.map(renderChapter), people, placesSection, sourcesSection]),
    eventCount: data.events.length,
  };
}
