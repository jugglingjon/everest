import { formatDate, formatTime, formatDay, nptMidnight } from '../time.js';

/**
 * The story spans a week, but most of it happens in ~30 hours. The scrubber
 * uses a piecewise-linear "time warp" so summit day gets most of the width.
 * Pairs of [Nepal time, position 0–1].
 */
const WARP = [
  ['1996-05-06T04:00+05:45', 0],
  ['1996-05-09T21:00+05:45', 0.14],
  ['1996-05-10T12:00+05:45', 0.36],
  ['1996-05-11T06:00+05:45', 0.72],
  ['1996-05-11T21:00+05:45', 0.9],
  ['1996-05-13T12:00+05:45', 1],
].map(([t, u]) => [Date.parse(t), u]);

export const TIME_START = WARP[0][0];
export const TIME_END = WARP.at(-1)[0];

export function timeToU(t) {
  if (t <= WARP[0][0]) return 0;
  for (let i = 1; i < WARP.length; i++) {
    const [t1, u1] = WARP[i];
    if (t <= t1) {
      const [t0, u0] = WARP[i - 1];
      return u0 + ((t - t0) / (t1 - t0)) * (u1 - u0);
    }
  }
  return 1;
}

export function uToTime(u) {
  if (u <= 0) return WARP[0][0];
  for (let i = 1; i < WARP.length; i++) {
    const [t1, u1] = WARP[i];
    if (u <= u1) {
      const [t0, u0] = WARP[i - 1];
      return t0 + ((u - u0) / (u1 - u0)) * (t1 - t0);
    }
  }
  return WARP.at(-1)[0];
}

const SPEEDS = [1, 2, 4, 0.5];
const FULL_RUN_SECONDS = 150; // whole timeline at 1×

/**
 * Bottom timeline: play/pause, speed, warped scrubber with day labels and
 * event ticks, the clock, and a caption for the latest event.
 */
export function initTimeline({ clock, events, onEventSelect, onStep }) {
  const root = document.getElementById('timeline');
  const play = root.querySelector('.timeline__play');
  const speedBtn = root.querySelector('.timeline__speed');
  const clockEl = root.querySelector('.timeline__clock');
  const caption = root.querySelector('.timeline__event');
  const range = root.querySelector('.timeline__range');
  const days = root.querySelector('.timeline__days');
  const ticks = root.querySelector('.timeline__ticks');
  const progress = root.querySelector('.timeline__progress');
  const stepButtons = [...root.querySelectorAll('.timeline__step')];

  let playing = false;
  let speedIndex = 0;
  // Animated step to an event: { from, to (positions 0–1), time (target ms), t, duration, onArrive }.
  let travel = null;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Day labels at Nepal midnights.
  for (let t = nptMidnight(TIME_START) + 86400000; t < TIME_END; t += 86400000) {
    const u = timeToU(t);
    const el = document.createElement('span');
    el.className = `timeline__day${u > 0.14 && u < 0.9 ? '' : ' timeline__day--minor'}`;
    el.style.left = `${u * 100}%`;
    const [day, month] = formatDay(t).split(' ');
    el.append(day);
    const m = document.createElement('span');
    m.className = 'timeline__day-month';
    m.textContent = ` ${month}`;
    el.append(m);
    days.append(el);
  }

  // Event ticks.
  const inRange = events
    .map((e) => ({ ...e, ms: Date.parse(e.time) }))
    .filter((e) => e.ms >= TIME_START && e.ms <= TIME_END)
    .sort((a, b) => a.ms - b.ms);
  for (const e of inRange) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'timeline__tick';
    b.tabIndex = -1; // for the pointer: the keyboard steps with Previous / Next and the slider
    b.style.left = `${timeToU(e.ms) * 100}%`;
    b.title = `${formatTime(e.ms)} ${formatDay(e.ms)} · ${e.title}`;
    b.setAttribute('aria-label', `${e.title}, ${formatTime(e.ms)} ${formatDay(e.ms)}`);
    b.addEventListener('click', () => {
      setPlaying(false);
      clock.set(e.ms);
      onEventSelect?.(e);
    });
    ticks.append(b);
  }

  caption.addEventListener('click', () => {
    const e = caption._event;
    if (e) onEventSelect?.(e);
  });

  const setPlaying = (on) => {
    if (!on) travel = null; // pausing or scrubbing cancels a step in progress
    playing = on;
    play.setAttribute('aria-pressed', String(on));
    play.setAttribute('aria-label', on ? 'Pause' : 'Play');
    root.classList.toggle('is-playing', on);
  };
  play.addEventListener('click', () => {
    if (!playing && clock.get() >= TIME_END) clock.set(TIME_START);
    setPlaying(!playing);
  });
  speedBtn.addEventListener('click', () => {
    speedIndex = (speedIndex + 1) % SPEEDS.length;
    speedBtn.textContent = `${SPEEDS[speedIndex]}×`;
    speedBtn.setAttribute('aria-label', `Playback speed ${SPEEDS[speedIndex]}×`);
  });
  range.addEventListener('input', () => {
    clock.set(uToTime(Number(range.value) / 1000));
  });
  range.addEventListener('pointerdown', () => setPlaying(false));

  // Previous / next event (main.js decides where to go, then calls travelTo).
  const step = (dir) => onStep?.(dir);
  for (const b of stepButtons) b.addEventListener('click', () => step(Number(b.dataset.step)));

  // Keyboard: ← / → step between events, Space plays or pauses — except in
  // controls that use those keys themselves (sliders and fields; Space also
  // presses buttons and links).
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || document.querySelector('dialog[open]')) return;
    const t = e.target instanceof Element ? e.target : document.body;
    if (t.closest('input, textarea, select, [contenteditable]')) return;
    if (e.key === ' ' && t.closest('button, a, summary')) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      step(e.key === 'ArrowLeft' ? -1 : 1);
    } else if (e.key === ' ') {
      e.preventDefault();
      play.click();
    }
  });

  const render = (time) => {
    const u = timeToU(time);
    range.value = String(Math.round(u * 1000));
    range.setAttribute('aria-valuetext', `${formatDate(time)}, ${formatTime(time)}`);
    progress.style.width = `${u * 100}%`;
    clockEl.innerHTML = `<span class="timeline__date">${formatDate(time)}</span> <strong>${formatTime(time)}</strong> <span class="timeline__tz">Nepal time</span>`;
    // Latest event in the last 3 hours.
    let latest = null;
    for (const e of inRange) {
      if (e.ms <= time && time - e.ms < 3 * 3600000) latest = e;
    }
    if (latest !== caption._event) {
      caption._event = latest;
      caption.textContent = latest ? `${formatTime(latest.ms)} · ${latest.title}` : '';
      caption.hidden = !latest;
    }
  };
  render(clock.get());
  clock.subscribe(render);

  return {
    /** Advance playback; call every animation frame with elapsed seconds. */
    tick(dt) {
      if (travel) {
        travel.t += dt;
        const k = Math.min(1, travel.t / travel.duration);
        const e = k * k * (3 - 2 * k); // ease in and out
        if (k >= 1) {
          const { time, onArrive } = travel;
          setPlaying(false);
          clock.set(time);
          onArrive?.();
        } else {
          clock.set(uToTime(travel.from + (travel.to - travel.from) * e));
        }
        return;
      }
      if (!playing) return;
      const u = timeToU(clock.get()) + (dt * SPEEDS[speedIndex]) / FULL_RUN_SECONDS;
      if (u >= 1) {
        clock.set(TIME_END);
        setPlaying(false);
      } else {
        clock.set(uToTime(u));
      }
    },
    setPlaying,
    /**
     * Play the story forwards (or back) to `time`, then pause there: climbers
     * move and the camera follows on the way. Takes about 1.5–6 s at 1×.
     */
    travelTo(time, onArrive) {
      const from = timeToU(clock.get());
      const to = timeToU(time);
      const duration = Math.min(6, Math.max(1.5, (Math.abs(to - from) * FULL_RUN_SECONDS) / 2)) / SPEEDS[speedIndex];
      if (reducedMotion || Math.abs(to - from) < 1e-6) {
        setPlaying(false);
        clock.set(time);
        onArrive?.();
        return;
      }
      setPlaying(true);
      travel = { from, to, time, t: 0, duration, onArrive };
    },
    /** The event time a step is heading to, if one is in progress. */
    get travelTarget() {
      return travel?.time ?? null;
    },
    /** Name the events the step buttons go to (null disables a button). */
    setSteps(prev, next) {
      const [back, fwd] = stepButtons;
      const focused = document.activeElement;
      back.disabled = !prev;
      fwd.disabled = !next;
      // A disabled button drops keyboard focus: hand it to its neighbour.
      if ((focused === fwd && fwd.disabled) || (focused === back && back.disabled)) play.focus();
      back.title = prev ? `Previous event: ${prev.title}` : 'No earlier event';
      fwd.title = next ? `Next event: ${next.title}` : 'No later event';
      back.setAttribute('aria-label', prev ? `Previous event: ${prev.title}` : 'Previous event');
      fwd.setAttribute('aria-label', next ? `Next event: ${next.title}` : 'Next event');
    },
  };
}
