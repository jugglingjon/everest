/**
 * Tiny observable store shared by the scene and UI modules.
 * Later phases add time, focused climber and selected event here.
 */
export function createStore(initial) {
  let state = { ...initial };
  const listeners = new Set();
  return {
    get: () => state,
    set(patch) {
      const prev = state;
      state = { ...state, ...patch };
      for (const fn of listeners) fn(state, prev);
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

const STORAGE_KEY = 'everest1996:settings';

/** Per-viewer convenience only: remember view settings between visits. */
export function loadSavedSettings() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* storage unavailable (private mode, blocked) — ignore */
  }
}

/** The story clock (ms). Separate from settings: it changes every frame while playing. */
export function createClock(initial) {
  let time = initial;
  const listeners = new Set();
  return {
    get: () => time,
    set(t) {
      if (!Number.isFinite(t) || t === time) return;
      time = t;
      for (const fn of listeners) fn(time);
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
