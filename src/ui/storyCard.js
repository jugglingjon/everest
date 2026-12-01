import { formatWhen } from '../time.js';
import { createStepNav } from './stepNav.js';

/**
 * The card describing the event the narrative camera is showing: chapter,
 * time, title and a short description, with "Read more" for the full story.
 */
export function initStoryCard({ onReadMore, eventNumber, onStep }) {
  const el = document.getElementById('story-card');
  const kicker = el.querySelector('.story-card__kicker');
  const title = el.querySelector('.story-card__title');
  const summary = el.querySelector('.story-card__summary');
  const more = el.querySelector('.story-card__more');
  // Previous / Next: the easiest way to go through the story step by step.
  const nav = createStepNav((dir) => onStep?.(dir), { className: 'story-card__nav' });
  el.querySelector('.story-card__footer').append(nav.el);
  let current;

  more.addEventListener('click', () => {
    if (current) onReadMore?.(current.event);
  });

  const render = (shot) => {
    if (!shot) {
      kicker.textContent = '6–13 May 1996';
      title.textContent = 'The summit push';
      summary.textContent =
        'Step through the story event by event, or press play to watch it unfold: both teams from Base Camp to the summit and through the storm that followed. Switch to Free Look to explore on your own.';
      more.hidden = true;
      return;
    }
    const e = shot.event;
    const chapter = shot.chapter ? `Chapter ${shot.chapter.number} · ${shot.chapter.title} · ` : '';
    const n = eventNumber?.(e);
    const badge = document.createElement('span');
    badge.className = 'event-num';
    badge.textContent = n ?? '';
    badge.title = n ? `Event ${n} (the numbered marker on the mountain)` : '';
    kicker.replaceChildren(...(n ? [badge] : []), `${chapter}${formatWhen(Date.parse(e.time), e.timeApprox !== false)}`);
    title.textContent = e.title;
    summary.textContent = e.summary;
    more.hidden = false;
  };

  return {
    /** Show the given narrative shot (or the intro when null). */
    update(shot) {
      if (shot === current) return;
      const first = current === undefined;
      current = shot;
      if (first) {
        render(shot);
        return;
      }
      // Quick cross-fade between events.
      el.classList.add('is-changing');
      clearTimeout(el._t);
      el._t = setTimeout(() => {
        render(current);
        el.classList.remove('is-changing');
      }, 160);
    },
    setVisible(on) {
      el.hidden = !on;
    },
    /** Events the Previous / Next buttons go to (Next reads "Start" before the first). */
    setSteps(prev, next, opts) {
      nav.update(prev, next, opts);
    },
  };
}
