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
      const focused = document.activeElement;
      prev.disabled = !prevEvent;
      next.disabled = !nextEvent;
      // A disabled button drops keyboard focus: hand it to the other one.
      if (focused === next && next.disabled && !prev.disabled) prev.focus();
      if (focused === prev && prev.disabled && !next.disabled) next.focus();
      prev.title = prevEvent ? `Previous event: ${prevEvent.title}` : 'No earlier event';
      next.title = nextEvent ? `Next event: ${nextEvent.title}` : 'No later event';
      next.querySelector('.step-nav__label').textContent = start ? 'Start' : 'Next';
    },
    /** Which button has keyboard focus: -1, 1, or 0 for neither. */
    focusedDir() {
      const a = document.activeElement;
      return a === prev ? -1 : a === next ? 1 : 0;
    },
    /** Focus the Previous (-1) or Next (1) button, or the other if it is disabled. */
    focus(dir) {
      const [want, other] = dir < 0 ? [prev, next] : [next, prev];
      (want.disabled ? other : want).focus({ preventScroll: true });
    },
  };
}
