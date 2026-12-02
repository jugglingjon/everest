/**
 * Entry point. Kept small so the page, the loader and the intro appear at
 * once: the 3D map's code (three.js and the app, about 200 kB compressed) and
 * the terrain and story data then load side by side in the background.
 */
import './styles/main.scss';
import { loadTerrain } from './geo.js';
import { initIntro } from './ui/intro.js';

const BASE = import.meta.env.BASE_URL;
const DATA_FILES = ['peaks', 'landmarks', 'route', 'sources', 'teams', 'climbers', 'events', 'chapters', 'tracks', 'weather'];

const loader = document.getElementById('loader');
const loaderText = document.getElementById('loader-text');
const authorMode = new URLSearchParams(location.search).has('author');

const getJson = (file) =>
  fetch(`${BASE}data/${file}.json`).then((r) => {
    if (!r.ok) throw new Error(`Failed to load ${file}.json (${r.status})`);
    return r.json();
  });

function webglAvailable() {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

/** The map can't run: say why and point to the text timeline. */
function showFallback(message) {
  loader.classList.add('is-failed');
  loaderText.textContent = message;
  loader.querySelector('.loader__alt').textContent = 'Read the text timeline';
}

// First visit: what this covers, a content note and how to use it — shown
// straight away, so it can be read while the map loads.
const intro = initIntro();

if (!webglAvailable()) {
  showFallback("The 3D map needs WebGL 2, which this browser or device doesn't support. The whole story is in the text timeline.");
} else {
  if (!authorMode) intro.showIfNew();
  const appReady = import('./app.js');
  const dataReady = Promise.all([loadTerrain(BASE), ...DATA_FILES.map(getJson)]);
  Promise.all([appReady, dataReady])
    .then(([{ startApp }, [terrain, ...loaded]]) => {
      const data = Object.fromEntries(DATA_FILES.map((f, i) => [f, loaded[i]]));
      return startApp({ terrain, data, intro, authorMode });
    })
    .catch((err) => {
      console.error(err);
      showFallback('Sorry, the map failed to load. Please refresh to try again, or read the story in the text timeline.');
    });
}
