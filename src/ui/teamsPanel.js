/**
 * Teams panel: one collapsible section per team (colour, shape, blurb) with
 * its roster grouped by role, outcome badges and filters. Clicking a name
 * focuses on that person.
 */

const ROLE_GROUPS = [
  ['guide', 'Guides'],
  ['client', 'Clients'],
  ['sherpa', 'Climbing Sherpas'],
  ['base-camp', 'Base Camp'],
];

const summited = (c) => !!c.summit;
const turnedBack = (c) => !c.summit && !!(c.turnedBack || c.stoppedAt);

const FILTERS = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'summit', label: 'Summited', test: summited },
  { id: 'turned', label: 'Turned back', test: turnedBack },
  { id: 'died', label: 'Died', test: (c) => c.fate === 'died' },
];

export function initTeamsPanel({ data, trackSet, onSelect, closePanel }) {
  const panel = document.getElementById('teams');
  const filterWrap = panel.querySelector('.teams__filters');
  const list = panel.querySelector('.teams__list');
  const phone = window.matchMedia('(max-width: 640px)');
  let filter = 'all';
  let selectedId = null;

  const h = (tag, attrs = {}, ...children) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'style') n.setAttribute('style', v);
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat()) if (c != null && c !== false) n.append(c);
    return n;
  };

  // ----- Filters -------------------------------------------------------------
  const filterButtons = FILTERS.map((f) => {
    const count = data.climbers.filter(f.test).length;
    return h(
      'button',
      { type: 'button', 'data-filter': f.id, 'aria-pressed': String(f.id === filter), onclick: () => setFilter(f.id) },
      h('span', { class: 'teams__filter-label' }, f.label),
      h('span', { class: 'teams__filter-count' }, String(count)),
    );
  });
  filterWrap.replaceChildren(...filterButtons);

  // ----- Roster --------------------------------------------------------------
  const badges = (c) => [
    summited(c) ? h('span', { class: 'badge badge--summit' }, 'Summit') : null,
    turnedBack(c) ? h('span', { class: 'badge badge--turned' }, 'Turned back') : null,
    c.fate === 'died' ? h('span', { class: 'badge badge--died' }, 'Died') : null,
  ];

  const rows = [];
  const personRow = (c, team) => {
    const onMap = !!trackSet.byId[c.id];
    const leader = team.leader === c.id;
    const button = h(
      'button',
      {
        type: 'button',
        class: `person${onMap ? '' : ' is-off-map'}`,
        'data-id': c.id,
        'aria-pressed': 'false',
        title: onMap ? null : 'Movements not documented, so not shown on the mountain',
        onclick: () => {
          onSelect?.(c.id);
          // On phones the panel would cover the person's card.
          if (phone.matches) closePanel?.();
        },
      },
      h('span', { class: `shape shape--${team.shape}`, 'aria-hidden': 'true' }),
      h(
        'span',
        { class: 'person__text' },
        h('span', { class: 'person__name' }, c.name),
        h('span', { class: 'person__role' }, `${leader ? 'Leader · ' : ''}${c.role}${onMap ? '' : ' · not on the map'}`),
      ),
      h('span', { class: 'person__badges' }, badges(c)),
    );
    const li = h('li', {}, button);
    rows.push({ climber: c, li, button });
    return li;
  };

  const teamSections = data.teams.map((team) => {
    const members = data.climbers.filter((c) => c.team === team.id);
    // Leader first within the team, then data order.
    members.sort((a, b) => (b.id === team.leader) - (a.id === team.leader));
    const groups =
      team.id === 'others'
        ? [...new Set(members.map((c) => c.expedition ?? 'Other'))].map((exp) => [exp, members.filter((c) => (c.expedition ?? 'Other') === exp)])
        : ROLE_GROUPS.map(([id, label]) => [label, members.filter((c) => c.roleGroup === id)]);
    const count = h('span', { class: 'team__count' });
    const groupEls = groups
      .filter(([, people]) => people.length)
      .map(([label, people]) => {
        const ul = h('ul', { class: 'roster' }, people.map((c) => personRow(c, team)));
        return { el: h('div', { class: 'team__group' }, h('h3', { class: 'team__group-title' }, label), ul), ul };
      });
    const section = h(
      'details',
      { class: 'team', open: true, style: `--team:${team.color}` },
      h(
        'summary',
        { class: 'team__head' },
        h('span', { class: `shape shape--${team.shape} shape--lg`, 'aria-hidden': 'true' }),
        h('span', { class: 'team__name' }, team.name),
        count,
      ),
      h('p', { class: 'team__blurb' }, team.blurb),
      groupEls.map((g) => g.el),
    );
    return { section, count, groupEls, total: members.length };
  });
  list.replaceChildren(...teamSections.map((t) => t.section));

  function setFilter(id) {
    filter = id;
    const test = FILTERS.find((f) => f.id === id).test;
    for (const b of filterButtons) b.setAttribute('aria-pressed', String(b.dataset.filter === id));
    for (const r of rows) r.li.hidden = !test(r.climber);
    for (const t of teamSections) {
      let shown = 0;
      for (const g of t.groupEls) {
        const n = [...g.ul.children].filter((li) => !li.hidden).length;
        g.el.hidden = n === 0;
        shown += n;
      }
      t.count.textContent = id === 'all' ? String(t.total) : `${shown} of ${t.total}`;
      t.section.classList.toggle('is-empty', shown === 0);
    }
  }
  setFilter('all');

  return {
    /** Highlight the focused person (null clears). */
    setSelected(id) {
      selectedId = id;
      for (const r of rows) r.button.setAttribute('aria-pressed', String(r.climber.id === id));
    },
    get selectedId() {
      return selectedId;
    },
  };
}
