/**
 * Previous / Next event buttons for the story card and the expanded event
 * card (the timeline has its own pair). `onStep(dir)` is called with -1 or 1.
 */
export function createStepNav(onStep, { className = '' } = {}) {
  const el = document.createElement('div');
  el.className = `step-nav ${className}`.trim();
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', 'Step through the events');

  const make = (dir, label) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `step-nav__btn step-nav__btn--${dir < 0 ? 'prev' : 'next'}`;
    b.innerHTML = dir < 0 ? '<span aria-hidden="true">‹</span> <span class="step-nav__label"></span>' : '<span class="step-nav__label"></span> <span aria-hidden="true">›</span>';
    b.querySelector('.step-nav__label').textContent = label;
    b.addEventListener('click', () => onStep(dir));
    el.append(b);
    return b;
  };
  const prev = make(-1, 'Previous');
  const next = make(1, 'Next');

  return {
    el,
    /** Name (and enable) the events the buttons go to; `start` labels Next "Start". */
    update(prevEvent, nextEvent, { start = false } = {}) {
      prev.disabled = !prevEvent;
      next.disabled = !nextEvent;
      prev.title = prevEvent ? `Previous event: ${prevEvent.title}` : 'No earlier event';
      next.title = nextEvent ? `Next event: ${nextEvent.title}` : 'No later event';
      next.querySelector('.step-nav__label').textContent = start ? 'Start' : 'Next';
    },
  };
}
