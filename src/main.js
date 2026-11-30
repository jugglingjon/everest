import './styles/main.scss';
import * as THREE from 'three';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { loadTerrain, createGeo } from './geo.js';
import { MAP_STYLES, DEFAULT_STYLE } from './mapStyles.js';
import { createStore, loadSavedSettings, saveSettings } from './state.js';
import { createTerrain } from './scene/terrain.js';
import { createEnvironment } from './scene/environment.js';
import { createCameraRig } from './scene/cameraRig.js';
import { createPeakLabels } from './scene/labels.js';
import { initSettingsPanel } from './ui/settings.js';

const BASE = import.meta.env.BASE_URL;

const viewport = document.getElementById('viewport');
const loader = document.getElementById('loader');
const loaderText = document.getElementById('loader-text');
const compassNeedle = document.querySelector('.compass__needle');
const hint = document.getElementById('hint');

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

  const [{ meta, heights }, peaks] = await Promise.all([
    loadTerrain(BASE),
    fetch(`${BASE}data/peaks.json`).then((r) => r.json()),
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
  const labels = createPeakLabels(geo, peaks);
  scene.add(labels.group);
  const rig = createCameraRig(camera, renderer.domElement, geo);

  // --- State -----------------------------------------------------------------
  const saved = loadSavedSettings();
  const store = createStore({
    style: MAP_STYLES[saved.style] ? saved.style : DEFAULT_STYLE,
    exaggeration: typeof saved.exaggeration === 'number' ? saved.exaggeration : 1.15,
    contours: saved.contours ?? true,
    deathZone: saved.deathZone ?? true,
    labels: saved.labels ?? true,
  });

  let needsRender = true;
  const applyState = (s, prev = {}) => {
    if (s.style !== prev.style) {
      const style = MAP_STYLES[s.style];
      document.body.dataset.style = s.style;
      terrain.terrainMaterial.applyPalette(style.terrain);
      terrain.wallMaterial.applyPalette(style.walls);
      env.applyStyle(style);
      renderer.toneMappingExposure = style.exposure;
    }
    if (s.exaggeration !== prev.exaggeration) {
      terrain.setExaggeration(s.exaggeration);
      labels.setExaggeration(s.exaggeration);
      rig.setExaggeration(s.exaggeration);
    }
    terrain.terrainMaterial.uniforms.uContoursEnabled.value = s.contours ? 1 : 0;
    terrain.terrainMaterial.uniforms.uDeathEnabled.value = s.deathZone ? 1 : 0;
    viewport.classList.toggle('labels-hidden', !s.labels);
    saveSettings(s);
    needsRender = true;
  };
  applyState(store.get());
  store.subscribe(applyState);

  initSettingsPanel(store, { onReset: () => rig.reset(true) });

  // --- Resize ----------------------------------------------------------------
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = viewport;
    renderer.setSize(w, h);
    labelRenderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    needsRender = true;
  };
  resize();
  rig.reset(false); // after the first resize so the framing knows the aspect ratio
  new ResizeObserver(resize).observe(viewport);

  // --- Render loop (renders only when something changed) ----------------------
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const delta = Math.min(0.1, (now - last) / 1000);
    last = now;
    const moved = rig.controls.update(delta);
    if (moved || needsRender) {
      renderer.render(scene, camera);
      labelRenderer.render(scene, camera);
      compassNeedle.style.transform = `rotate(${rig.azimuth()}rad)`;
      needsRender = false;
    }
  });

  const hideHint = () => {
    hint.classList.add('is-hidden');
    rig.controls.removeEventListener('controlstart', hideHint);
  };
  rig.controls.addEventListener('controlstart', hideHint);

  requestAnimationFrame(() => loader.classList.add('is-done'));

  // Handle for debugging and automated screenshots.
  window.__everest = { store, rig, renderer, scene, camera, geo };
}

init().catch((err) => {
  console.error(err);
  loaderText.textContent = 'Sorry — the terrain failed to load. Please refresh to try again.';
});
