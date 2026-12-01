import { formatAltitude, formatPlaceAltitude } from '../units.js';
import { formatWhen, formatTime, formatDay } from '../time.js';
import { createStepNav } from './stepNav.js';

const POSITION_TEXT = {
  documented: 'Position from published coordinates.',
  derived: 'Position placed on the terrain model where the documented altitude falls along the route.',
  estimated: 'Approximate position, estimated from written accounts.',
  reconstructed: 'Approximate position, reconstructed from written accounts.',
};

/**
 * Info card for a place, a climber or an event. Phase 5 will grow this into
 * the full side panel; the content model is already the same.
 */
export function initInfoCard({ data, geo, baseUrl = '', getUnits, getTime, trackSet, markers, onClose, onSelectClimber, onSelectEvent, onMoment, makeLink, timeRange = [-Infinity, Infinity], eventNumber, eventCount, onSelectPlace, onStep }) {
  const el = document.getElementById('info-card');
  const content = el.querySelector('.info-card__content');
  const close = el.querySelector('.info-card__close');
  const sourceName = (id) => {
    const s = data.sources.find((x) => x.id === id);
    return s?.short ?? s?.title ?? id;
  };
  const teamById = Object.fromEntries(data.teams.map((t) => [t.id, t]));
  const climberById = Object.fromEntries(data.climbers.map((c) => [c.id, c]));
  const placeById = Object.fromEntries(data.landmarks.map((l) => [l.id, l]));
  const chapterById = Object.fromEntries(data.chapters.map((c) => [c.id, c]));
  const named = data.landmarks.filter((l) => l.name);
  const placeXZ = Object.fromEntries(named.map((l) => [l.id, geo.toLocal(l.lat, l.lon)]));
  let current = null;
  // Previous / Next at the foot of the event view (kept visible while scrolling).
  const nav = onStep ? createStepNav((dir) => onStep(dir), { className: 'info-card__nav' }) : null;
  let steps = [null, null, {}];

  // Small DOM helper: h('p', { class: 'x' }, 'text', childNode, …)
  const h = (tag, attrs = {}, ...children) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null) continue;
      if (k === 'class') n.className = v;
      else if (k === 'style') n.setAttribute('style', v);
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    }
    for (const c of children.flat()) if (c != null && c !== false) n.append(c);
    return n;
  };
  // Sources, linked where they are online.
  const sourcesLine = (ids) => {
    if (!ids?.length) return null;
    const parts = ids.flatMap((id, i) => {
      const s = data.sources.find((x) => x.id === id);
      const name = sourceName(id);
      const node = s?.url ? h('a', { href: s.url, target: '_blank', rel: 'noopener' }, name) : name;
      return i ? [' · ', node] : [node];
    });
    return h('p', { class: 'info-card__sources' }, 'Sources: ', parts);
  };

  // "Copy link" for sharing this card at the current time (e.g. in a classroom).
  const shareButton = (type, item) =>
    makeLink
      ? h(
          'button',
          {
            type: 'button',
            class: 'info-card__share',
            onclick: async (ev) => {
              const btn = ev.currentTarget;
              const url = makeLink(type, item);
              try {
                await navigator.clipboard.writeText(url);
                btn.textContent = 'Link copied';
              } catch {
                history.replaceState(null, '', url);
                btn.textContent = 'Link is in the address bar';
              }
              clearTimeout(btn._t);
              btn._t = setTimeout(() => (btn.textContent = 'Copy link to this moment'), 2500);
            },
          },
          'Copy link to this moment',
        )
      : null;

  const teamChip = (team) =>
    h('span', { class: `team-chip team-chip--${team.shape}`, style: `--team:${team.color}` }, h('span', { class: 'team-chip__shape' }), team.name);

  // ----- Place ---------------------------------------------------------------
  // Freely licensed photo from Wikimedia Commons, with its credit.
  const renderPhoto = (photo) => {
    // Very tall or very wide frames are cropped to keep the card compact.
    const ratio = Math.min(3.4, Math.max(1.6, photo.width / photo.height));
    const link = (href, text) => h('a', { href, target: '_blank', rel: 'noopener' }, text);
    return h(
      'figure',
      { class: 'info-card__photo', style: `--ratio:${ratio.toFixed(3)}` },
      h('img', {
        src: `${baseUrl}${photo.src}`,
        alt: photo.caption,
        width: photo.width,
        height: photo.height,
        loading: 'lazy',
        decoding: 'async',
      }),
      h(
        'figcaption',
        {},
        photo.caption,
        h(
          'span',
          { class: 'info-card__credit' },
          'Photo: ',
          link(photo.source, photo.author),
          ' · ',
          link(photo.licenseUrl, photo.license),
          ', via Wikimedia Commons',
        ),
      ),
    );
  };

  const renderPlace = (p) => {
    const units = getUnits();
    const values = [...new Set((p.altitudes ?? []).map((a) => a.value))];
    const meta = [];
    if (values.length > 1) {
      meta.push(
        h(
          'li',
          {},
          `Sources differ: ${(p.altitudes ?? [])
            .map((a) => `${formatAltitude(a.value, units)} (${sourceName(a.source)}${a.note ? `, ${a.note.toLowerCase()}` : ''})`)
            .join(' · ')}`,
        ),
      );
    }
    const pos = p.positionNote ?? POSITION_TEXT[p.position];
    if (pos) meta.push(h('li', {}, pos));
    return [
      p.photo ? renderPhoto(p.photo) : null,
      h('p', { class: 'info-card__kicker' }, p.type === 'camp' ? 'Camp' : 'Place'),
      h('h2', { class: 'info-card__title' }, p.name),
      h('p', { class: 'info-card__alt' }, formatPlaceAltitude(p, units)),
      p.description ? h('p', { class: 'info-card__body' }, p.description) : null,
      meta.length ? h('ul', { class: 'info-card__meta' }, meta) : null,
      shareButton('place', p),
    ];
  };

  // ----- Climber -------------------------------------------------------------
  const whereNow = (id) => {
    const track = trackSet.byId[id];
    const time = getTime();
    if (!track) return 'Movements on 10–11 May are not documented in the sources consulted.';
    const s = trackSet.stateAt(track, time);
    if (!s) return `${formatTime(time)} ${formatDay(time)}: not yet on the mountain in this story.`;
    if (s.status === 'evacuated') return `${formatTime(time)} ${formatDay(time)}: ${track.endNote ?? 'Left the mountain.'}`;
    let near = null;
    let best = Infinity;
    for (const l of named) {
      const q = placeXZ[l.id];
      const d = Math.hypot(q.x - s.x, q.z - s.z);
      if (d < best) {
        best = d;
        near = l;
      }
    }
    const where = near?.where && best < 400 ? near.where : best < 150 ? `at ${near.name}` : best < 700 ? `near ${near.name}` : 'on the mountain';
    const alt = formatAltitude(s.y, getUnits(), { approx: true });
    if (s.status === 'died') return `Last known position: ${where}, ${alt}. ${track.endNote ?? ''}`;
    const doing = s.moving ? (s.dir === 'down' ? 'Descending' : 'Climbing') : 'Stopped';
    const uncertain = s.conf === 'reconstructed' ? ' (approximate position)' : '';
    return `${formatTime(time)} ${formatDay(time)}: ${doing} ${where}, ${alt}${uncertain}.`;
  };

  const outcomeLine = (c) => {
    const parts = [];
    if (c.summit) parts.push(`Reached the summit ${c.summit.approx ? 'about ' : 'at '}${formatTime(Date.parse(c.summit.time))} on 10 May`);
    else if (c.turnedBack) parts.push(`Turned back ${formatWhen(Date.parse(c.turnedBack.time))}, ${c.turnedBack.where.toLowerCase()}`);
    else if (c.stoppedAt) parts.push(c.stoppedAt.reason);
    parts.push(c.fate === 'died' ? c.fateNote ?? 'Died' : c.fateNote ?? 'Survived');
    return parts.join(' · ');
  };

  // Events this person was part of, in time order; clicking one jumps the clock there.
  const momentsOf = (id) =>
    data.events.filter((e) => e.climbers?.includes(id)).sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  const renderMoments = (c) => {
    const moments = momentsOf(c.id);
    if (!moments.length) return null;
    return h(
      'div',
      { class: 'info-card__moments' },
      h('h3', { class: 'info-card__subhead' }, 'Key moments'),
      h(
        'ol',
        {},
        moments.map((e) => {
          const ms = Date.parse(e.time);
          const time = h('span', { class: 'moment__time' }, `${formatDay(ms)} · ${formatTime(ms)}`);
          // Moments outside the timeline (e.g. arriving in April) are listed but can't be jumped to.
          const outside = ms < timeRange[0] ? 'before the timeline' : ms > timeRange[1] ? 'after the timeline' : null;
          if (outside) {
            return h('li', {}, h('div', { class: 'moment is-outside', title: e.summary }, time, h('span', { class: 'moment__title' }, e.title, h('span', { class: 'moment__note' }, ` · ${outside}`))));
          }
          return h(
            'li',
            {},
            h(
              'button',
              { type: 'button', class: 'moment', 'data-time': String(ms), title: e.summary, onclick: () => onMoment?.(e) },
              time,
              h('span', { class: 'moment__title' }, e.title),
            ),
          );
        }),
      ),
    );
  };
  const markCurrentMoment = () => {
    const now = getTime();
    const buttons = [...content.querySelectorAll('button.moment')];
    let current = null;
    for (const b of buttons) if (Number(b.dataset.time) <= now) current = b;
    for (const b of buttons) b.classList.toggle('is-current', b === current);
  };

  const renderClimber = (c) => {
    const team = teamById[c.team];
    const facts = [c.role, c.nationality, c.ageIn1996 ? `${c.ageIn1996} in 1996` : null].filter(Boolean).join(' · ');
    return [
      h('p', { class: 'info-card__kicker' }, teamChip(team), c.expedition ? ` · ${c.expedition}` : null),
      h('h2', { class: 'info-card__title' }, c.name),
      h('p', { class: 'info-card__facts' }, facts),
      h('p', { class: `info-card__outcome${c.fate === 'died' ? ' is-died' : ''}` }, outcomeLine(c)),
      h('p', { class: 'info-card__now', 'data-now': c.id }, whereNow(c.id)),
      h('p', { class: 'info-card__body' }, c.bio),
      renderMoments(c),
      sourcesLine(c.sources),
      shareButton('climber', c),
    ];
  };

  // ----- Event ---------------------------------------------------------------
  const renderEvent = (e) => {
    const ms = Date.parse(e.time);
    const chapter = chapterById[e.chapter];
    const place = placeById[e.place];
    const conf = e.placeConfidence ? ` (${e.placeConfidence} position)` : '';
    const n = eventNumber?.(e);
    // The place: a link to its card when it has one (sites such as the huddle don't).
    const placeName = place?.name ?? '';
    const placeNode =
      place && place.type !== 'site' && onSelectPlace
        ? h('button', { type: 'button', class: 'info-card__place-link', onclick: () => onSelectPlace(place.id) }, placeName)
        : placeName;
    const alt = place && (place.altitude != null || place.altitudeRange) ? ` · ${formatPlaceAltitude(place, getUnits())}` : '';
    return [
      place?.photo ? renderPhoto(place.photo) : null,
      h(
        'p',
        { class: 'info-card__kicker' },
        n ? h('span', { class: 'event-num' }, String(n)) : null,
        [n && eventCount ? `Event ${n} of ${eventCount}` : null, chapter ? `Chapter ${chapter.number} · ${chapter.title}` : null].filter(Boolean).join(' · '),
      ),
      h('h2', { class: 'info-card__title' }, e.title),
      h('p', { class: 'info-card__facts' }, `${formatWhen(ms, e.timeApprox !== false)} · `, placeNode, `${alt}${conf}`),
      h('p', { class: 'info-card__body' }, e.body),
      e.climbers?.length ? h('h3', { class: 'info-card__subhead' }, 'People involved') : null,
      e.climbers?.length
        ? h(
            'div',
            { class: 'info-card__people' },
            e.climbers.map((id) => {
              const c = climberById[id];
              const team = teamById[c.team];
              return h(
                'button',
                {
                  type: 'button',
                  class: `person-chip person-chip--${team.shape}`,
                  style: `--team:${team.color}`,
                  onclick: () => onSelectClimber?.(id),
                },
                h('span', { class: 'person-chip__shape' }),
                c.name,
              );
            }),
          )
        : null,
      ...(e.accountsDiffer ?? []).map((a) =>
        h('div', { class: 'info-card__differ' }, h('strong', {}, 'Where accounts differ: '), a.note, ` (${a.sources.map(sourceName).join(' · ')})`),
      ),
      sourcesLine(e.sources),
      shareButton('event', e),
      nav?.el,
    ];
  };

  const render = () => {
    if (!current) return;
    const { type, item } = current;
    const nodes = type === 'place' ? renderPlace(item) : type === 'climber' ? renderClimber(item) : renderEvent(item);
    content.replaceChildren(...nodes.filter(Boolean));
    el.dataset.type = type;
    if (type === 'climber') markCurrentMoment();
    nav?.update(...steps);
  };

  close.addEventListener('click', () => {
    hide();
    onClose?.();
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close.click();
  });

  function hide() {
    current = null;
    el.hidden = true;
  }

  const show = (type, item) => {
    current = { type, item };
    render();
    el.hidden = false;
    el.scrollTop = 0;
  };

  return {
    showPlace: (p) => show('place', p),
    showClimber: (id) => show('climber', climberById[id]),
    showEvent: (e) => show('event', e),
    hide,
    render,
    /** Cheap refresh of the live "where now" line while time moves. */
    refreshTime() {
      if (current?.type !== 'climber') return;
      const n = content.querySelector('.info-card__now');
      if (n) n.textContent = whereNow(current.item.id);
      markCurrentMoment();
    },
    get current() {
      return current;
    },
    /** Events the Previous / Next buttons in the event view go to. */
    setSteps(prev, next, opts = {}) {
      steps = [prev, next, opts];
      nav?.update(prev, next, opts);
    },
  };
}
