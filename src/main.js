import './styles/main.scss';
import * as THREE from 'three';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { loadTerrain, createGeo } from './geo.js';
import { MAP_STYLES, DEFAULT_STYLE } from './mapStyles.js';
import { createStore, loadSavedSettings, saveSettings } from './state.js';
import { createTerrain } from './scene/terrain.js';
import { createEnvironment } from './scene/environment.js';
import { createCameraRig } from './scene/cameraRig.js';
import { createMapLabels } from './scene/mapLabels.js';
import { createPicker } from './scene/picking.js';
import { buildRoute, createRouteLine } from './scene/route.js';
import { initSettingsPanel } from './ui/settings.js';
import { initReadout } from './ui/readout.js';
import { initPlaceCard } from './ui/placeCard.js';

const BASE = import.meta.env.BASE_URL;

const viewport = document.getElementById('viewport');
const loader = document.getElementById('loader');
const loaderText = document.getElementById('loader-text');
const compassNeedle = document.querySelector('.compass__needle');
const hint = document.getElementById('hint');

const getJson = (file) =>
  fetch(`${BASE}data/${file}`).then((r) => {
    if (!r.ok) throw new Error(`Failed to load ${file} (${r.status})`);
    return r.json();
  });

function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return !!canvas.getContext('webgl2');
  } catch {
    return false;
  }
}

async function init() {
  if (!webglAvailable()) {
    loaderText.textContent = 'This experience needs WebGL 2, which your browser or device does not support.';
    return;
  }

  const [{ meta, heights }, peaks, landmarks, routeData, sources] = await Promise.all([
    loadTerrain(BASE),
    getJson('peaks.json'),
    getJson('landmarks.json'),
    getJson('route.json'),
    getJson('sources.json'),
  ]);
  loaderText.textContent = 'Building the mountain…';
  await new Promise((r) => requestAnimationFrame(r)); // let the message paint

  const geo = createGeo(meta, heights);
  const lowPower =
    window.matchMedia('(max-width: 768px)').matches || (navigator.hardwareConcurrency ?? 8) <= 4;

  // --- Renderers -------------------------------------------------------------
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowPower ? 1.5 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  viewport.append(renderer.domElement);

  const labelRenderer = new CSS2DRenderer();
  Object.assign(labelRenderer.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
  labelRenderer.domElement.className = 'labels-layer';
  viewport.append(labelRenderer.domElement);

  // --- Scene -----------------------------------------------------------------
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 20, 160000);

  const terrain = createTerrain(geo, { step: lowPower ? 2 : 1 });
  scene.add(terrain.group);
  const env = createEnvironment(scene, geo, { shadowMapSize: lowPower ? 2048 : 4096 });
  const rig = createCameraRig(camera, renderer.domElement, geo);
  const picker = createPicker(terrain.surface, camera, renderer.domElement);

  // Route lives inside the diorama group so vertical exaggeration applies to it.
  const route = buildRoute(geo, routeData);
  const routeLine = createRouteLine(geo, route);
  terrain.group.add(routeLine.group);

  let store;
  const placeCard = initPlaceCard({ sources, getUnits: () => store.get().units, onClose: () => {} });
  const labels = createMapLabels(
    geo,
    { peaks, landmarks },
    {
      onSelect(place) {
        const anchor = labels.anchorOf(place.id);
        if (anchor) rig.flyTo(anchor, place.type === 'camp' ? 3200 : 4200, picker.isBlocked);
        placeCard.show(place);
      },
    },
  );
  scene.add(labels.group);

  // --- State -----------------------------------------------------------------
  const saved = loadSavedSettings();
  store = createStore({
    style: MAP_STYLES[saved.style] ? saved.style : DEFAULT_STYLE,
    exaggeration: typeof saved.exaggeration === 'number' ? saved.exaggeration : 1.15,
    units: saved.units === 'ft' ? 'ft' : 'm',
    contours: saved.contours ?? true,
    deathZone: saved.deathZone ?? true,
    labels: saved.labels ?? true,
    route: saved.route ?? true,
  });

  let needsRender = true;
  let labelsDirty = true;
  const readout = initReadout({ picker, geo, domElement: renderer.domElement, getUnits: () => store.get().units });

  const applyState = (s, prev = {}) => {
    if (s.style !== prev.style) {
      const style = MAP_STYLES[s.style];
      document.body.dataset.style = s.style;
      terrain.terrainMaterial.applyPalette(style.terrain);
      terrain.wallMaterial.applyPalette(style.walls);
      env.applyStyle(style);
      routeLine.applyStyle(style);
      renderer.toneMappingExposure = style.exposure;
    }
    if (s.exaggeration !== prev.exaggeration) {
      terrain.setExaggeration(s.exaggeration);
      labels.setExaggeration(s.exaggeration);
      rig.setExaggeration(s.exaggeration);
    }
    if (s.units !== prev.units) {
      labels.setUnits(s.units);
      readout.render();
      placeCard.render();
    }
    terrain.terrainMaterial.uniforms.uContoursEnabled.value = s.contours ? 1 : 0;
    terrain.terrainMaterial.uniforms.uDeathEnabled.value = s.deathZone ? 1 : 0;
    routeLine.group.visible = s.route;
    viewport.classList.toggle('labels-hidden', !s.labels);
    saveSettings(s);
    needsRender = true;
    labelsDirty = true;
  };
  applyState(store.get());
  store.subscribe(applyState);

  initSettingsPanel(store, { onReset: () => rig.reset() });

  // --- Resize ----------------------------------------------------------------
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = viewport;
    renderer.setSize(w, h);
    labelRenderer.setSize(w, h);
    routeLine.setResolution(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    needsRender = true;
    labelsDirty = true;
  };
  resize();
  rig.reset(false); // after the first resize so the framing knows the aspect ratio
  new ResizeObserver(resize).observe(viewport);

  // UI panels that labels should not sit underneath.
  const obstacleEls = ['.masthead', '#settings', '#compass', '#place-card'].map((q) => document.querySelector(q));
  const uiObstacles = () =>
    obstacleEls
      .filter((el) => el && !el.hidden && el.offsetParent !== null)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { l: r.left, r: r.right, t: r.top, b: r.bottom };
      });

  // --- Render loop (renders only when something changed) ----------------------
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const delta = Math.min(0.1, (now - last) / 1000);
    last = now;
    const moved = rig.controls.update(delta);
    if (moved) rig.keepAboveGround();
    if (moved || needsRender) {
      renderer.render(scene, camera);
      if (moved || labelsDirty) {
        labels.update(camera, picker, viewport.clientWidth, viewport.clientHeight, uiObstacles());
        labelsDirty = false;
      }
      labelRenderer.render(scene, camera);
      compassNeedle.style.transform = `rotate(${rig.azimuth()}rad)`;
      needsRender = false;
    }
    readout.tick();
  });

  const hideHint = () => {
    hint.classList.add('is-hidden');
    rig.controls.removeEventListener('controlstart', hideHint);
  };
  rig.controls.addEventListener('controlstart', hideHint);

  requestAnimationFrame(() => loader.classList.add('is-done'));

  // Build the picking BVH after first paint, then enable occlusion-aware labels.
  picker.build().then(() => {
    labelsDirty = true;
    needsRender = true;
  });

  // Authoring tools: open with ?author=1
  if (new URLSearchParams(location.search).has('author')) {
    const { initAuthorMode } = await import('./author/authorMode.js');
    initAuthorMode({
      geo,
      picker,
      domElement: renderer.domElement,
      parent: terrain.group,
      requestRender: () => (needsRender = true),
    });
  }

  // Handle for debugging and automated screenshots.
  window.__everest = { store, rig, renderer, scene, camera, geo, route, picker, labels };
}

init().catch((err) => {
  console.error(err);
  loaderText.textContent = 'Sorry — the terrain failed to load. Please refresh to try again.';
});
