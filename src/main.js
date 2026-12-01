import './styles/main.scss';
import * as THREE from 'three';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { loadTerrain, createGeo } from './geo.js';
import { MAP_STYLES, DEFAULT_STYLE, AUTO_STYLE, blendStyles } from './mapStyles.js';
import { solarPosition, daylight, createStormCurve } from './sky.js';
import { createWeather } from './scene/weather.js';
import { createStore, createClock, loadSavedSettings, saveSettings } from './state.js';
import { createTerrain } from './scene/terrain.js';
import { createEnvironment } from './scene/environment.js';
import { createCameraRig } from './scene/cameraRig.js';
import { createMapLabels } from './scene/mapLabels.js';
import { createPicker } from './scene/picking.js';
import { buildRoute, createRouteLine } from './scene/route.js';
import { buildTracks } from './tracks.js';
import { createPaths } from './scene/paths.js';
import { createClimberMarkers } from './scene/climberMarkers.js';
import { initSettingsPanel } from './ui/settings.js';
import { initReadout } from './ui/readout.js';
import { initInfoCard } from './ui/infoCard.js';
import { initTimeline, TIME_START, TIME_END } from './ui/timeline.js';
import { createNarrativeCamera } from './scene/narrativeCamera.js';
import { initStoryCard } from './ui/storyCard.js';
import { initCameraMode } from './ui/cameraMode.js';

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

  const files = ['peaks', 'landmarks', 'route', 'sources', 'teams', 'climbers', 'events', 'chapters', 'tracks', 'weather'];
  const [{ meta, heights }, ...loaded] = await Promise.all([loadTerrain(BASE), ...files.map((f) => getJson(`${f}.json`))]);
  const data = Object.fromEntries(files.map((f, i) => [f, loaded[i]]));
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

  // Route and climber paths live inside the diorama group so vertical
  // exaggeration applies to them.
  const route = buildRoute(geo, data.route);
  const routeLine = createRouteLine(geo, route);
  terrain.group.add(routeLine.group);

  const trackSet = buildTracks({
    geo,
    route,
    landmarks: data.landmarks,
    tracksData: data.tracks,
    climbers: data.climbers,
    teams: data.teams,
  });
  const paths = createPaths(geo, trackSet);
  terrain.group.add(paths.group);

  const everest = data.peaks.find((p) => p.id === 'everest');
  const summitLocal = geo.toLocal(everest.lat, everest.lon);
  const weather = createWeather(scene, geo, { lowPower, summit: summitLocal, pixelRatio: renderer.getPixelRatio() });
  const stormAt = createStormCurve(data.weather);

  const authorMode = new URLSearchParams(location.search).has('author');
  const narrative = createNarrativeCamera({
    geo,
    events: data.events,
    landmarks: data.landmarks,
    chapters: data.chapters,
    rangeStart: TIME_START,
    rangeEnd: TIME_END,
    homePose: () => rig.homePose(),
  });

  // --- State -----------------------------------------------------------------
  const saved = loadSavedSettings();
  const store = createStore({
    style: saved.style === AUTO_STYLE.id || MAP_STYLES[saved.style] ? saved.style : DEFAULT_STYLE,
    exaggeration: typeof saved.exaggeration === 'number' ? saved.exaggeration : 1.15,
    units: saved.units === 'ft' ? 'ft' : 'm',
    contours: saved.contours ?? true,
    deathZone: saved.deathZone ?? true,
    labels: saved.labels ?? true,
    route: saved.route ?? true,
    weather: saved.weather ?? true,
    // Camera mode is not remembered: every visit starts with the narrative camera.
    camera: authorMode ? 'free' : 'narrative',
  });
  const isNarrative = () => store.get().camera === 'narrative';
  const clock = createClock(TIME_START); // the story starts at the beginning: 6 May, Base Camp

  let needsRender = true;
  let overlaysDirty = true; // labels + markers need re-layout

  // --- Selection (climber / place / event) -----------------------------------
  let focusId = null;
  const phone = window.matchMedia('(max-width: 640px)');
  // On phones the card covers the lower half, so frame targets higher up.
  const frameForCard = () => rig.setScreenShift(phone.matches ? 0.62 : 0);
  const setFocus = (id) => {
    focusId = id;
    paths.setFocus(id);
    markers.setFocus(id);
    overlaysDirty = true;
    needsRender = true;
  };
  const scenePoint = (lat, lon, lift = 40) => {
    const { x, z } = geo.toLocal(lat, lon);
    return new THREE.Vector3(x, (geo.elevationAt(x, z) - geo.baseElevation + lift) * store.get().exaggeration, z);
  };
  const placeById = Object.fromEntries(data.landmarks.map((l) => [l.id, l]));

  const selectClimber = (id) => {
    setFocus(id);
    info.showClimber(id);
    const p = markers.worldPositionOf(id);
    if (p && !isNarrative()) {
      rig.flyTo(p, 2600, picker.isBlocked);
      frameForCard();
    }
  };
  const selectPlace = (place) => {
    setFocus(null);
    info.showPlace(place);
    if (isNarrative()) return;
    const anchor = labels.anchorOf(place.id) ?? scenePoint(place.lat, place.lon);
    const d = place.type === 'camp' ? 3200 : 4200;
    rig.flyTo(anchor, d, picker.isBlocked);
    frameForCard();
  };
  const selectEvent = (event) => {
    setFocus(null);
    info.showEvent(event);
    if (isNarrative()) {
      // The narrative camera follows the clock; jump to when this event is presented.
      clock.set(narrative.timeOf(event.id) ?? Date.parse(event.time));
      return;
    }
    clock.set(Date.parse(event.time));
    const place = placeById[event.place];
    if (place) {
      rig.flyTo(scenePoint(place.lat, place.lon), 3600, picker.isBlocked);
      frameForCard();
    }
  };

  const labels = createMapLabels(geo, { peaks: data.peaks, landmarks: data.landmarks }, { onSelect: selectPlace });
  scene.add(labels.group);

  const markers = createClimberMarkers(geo, trackSet, {
    overlay: document.getElementById('cluster-layer'),
    onSelect: selectClimber,
    onClusterSelect: (center) => {
      if (isNarrative()) {
        cameraMode.flashHint('Switch to Free Look to zoom in');
        return;
      }
      const d = camera.position.distanceTo(center);
      rig.flyTo(center, Math.max(700, Math.min(2500, d * 0.35)), picker.isBlocked);
    },
  });
  scene.add(markers.group);

  const info = initInfoCard({
    data,
    geo,
    baseUrl: BASE,
    getUnits: () => store.get().units,
    getTime: () => clock.get(),
    trackSet,
    markers,
    onClose: () => {
      setFocus(null);
      rig.setScreenShift(0);
    },
    onSelectClimber: selectClimber,
    onSelectEvent: selectEvent,
  });

  const readout = initReadout({ picker, geo, domElement: renderer.domElement, getUnits: () => store.get().units });

  // --- Narrative camera UI -------------------------------------------------------
  const resetButton = document.getElementById('reset-view');
  let narrativePose = null; // last pose sent to the camera
  const storyCard = initStoryCard({ onReadMore: (event) => info.showEvent(event) });
  const cameraMode = initCameraMode(store);
  renderer.domElement.addEventListener('pointerdown', () => {
    if (isNarrative()) cameraMode.flashHint('Switch to Free Look to move the camera');
  });

  // --- Look: map style, time of day and weather ---------------------------------
  const rootStyle = document.documentElement.style;
  const lerp = (a, b, t) => a + (b - a) * t;
  const lerpAngle = (a, b, t) => a + ((((b - a) % 360) + 540) % 360 - 180) * t;
  const mixHex = (a, b, t) => blendStyles({ c: a }, { c: b }, t).c;
  let lookKey = '';
  let stormNow = { intensity: 0, key: null };

  function updateLook(force = false) {
    const { style: styleId, weather: weatherOn } = store.get();
    const time = clock.get();
    stormNow = stormAt(time);
    const storm = weatherOn ? stormNow.intensity : 0;
    let style;
    let night;
    let uiTheme;
    if (styleId === AUTO_STYLE.id) {
      // Relief by day, Twilight by night, blended through dawn and dusk.
      const sun = solarPosition(time, everest.lat, everest.lon);
      night = 1 - daylight(sun);
      const day = MAP_STYLES[AUTO_STYLE.day];
      const moon = MAP_STYLES[AUTO_STYLE.night];
      style = { ...blendStyles(day, moon, night) };
      // By day the light comes from the real sun (kept between 14° and 60°
      // so the relief still reads); at night from Twilight's moonlight.
      const el = THREE.MathUtils.clamp(sun.elevation, 14, 60);
      style.sun = {
        ...style.sun,
        azimuth: lerpAngle(sun.azimuth, moon.sun.azimuth, night),
        elevation: lerp(el, moon.sun.elevation, night),
      };
      uiTheme = night > 0.5 ? AUTO_STYLE.night : AUTO_STYLE.day;
    } else {
      style = { ...MAP_STYLES[styleId] };
      night = styleId === 'twilight' ? 1 : 0;
      uiTheme = styleId;
    }

    const key = `${styleId}|${night.toFixed(3)}|${storm.toFixed(3)}|${style.sun.azimuth.toFixed(1)}|${style.sun.elevation.toFixed(1)}`;
    if (!force && key === lookKey) return;
    lookKey = key;

    // Overcast storm light: dimmer sun, flatter light, softer shadows.
    if (storm > 0) {
      style = {
        ...style,
        sun: { ...style.sun, intensity: style.sun.intensity * (1 - 0.7 * storm) },
        hemi: {
          ...style.hemi,
          sky: mixHex(style.hemi.sky, night > 0.5 ? '#3b4362' : '#aeb5be', storm * 0.6),
          intensity: style.hemi.intensity * (1 + 0.3 * storm),
        },
        exposure: style.exposure * (1 - 0.1 * storm),
      };
    }
    style.shadowIntensity = 1 - 0.8 * storm;

    document.body.dataset.style = uiTheme;
    document.body.toggleAttribute('data-auto', styleId === AUTO_STYLE.id);
    rootStyle.setProperty('--night', styleId === AUTO_STYLE.id ? night.toFixed(3) : '0');
    rootStyle.setProperty('--storm', (storm * 0.75).toFixed(3));
    rootStyle.setProperty('--storm-top', mixHex('#8f98a4', '#141a30', night));
    rootStyle.setProperty('--storm-bottom', mixHex('#cdd2d9', '#2a3150', night));

    terrain.terrainMaterial.applyPalette(style.terrain);
    terrain.wallMaterial.applyPalette(style.walls);
    env.applyStyle(style);
    routeLine.applyStyle(style);
    renderer.toneMappingExposure = style.exposure;
    weather.set(storm, night);
    needsRender = true;
  }

  const applyState = (s, prev = {}) => {
    if (s.style !== prev.style || s.weather !== prev.weather) updateLook(true);
    if (s.camera !== prev.camera) {
      const on = s.camera === 'narrative';
      document.body.dataset.camera = s.camera;
      // Returning from Free Look: catch up quickly with where the story's camera is now.
      rig.setLocked(on, { quick: on && Boolean(prev.camera) });
      storyCard.setVisible(on);
      resetButton.disabled = on;
      resetButton.title = on ? 'Switch to Free Look to move the camera' : '';
      hint.textContent = on
        ? 'Press play to follow the story · Switch the camera to Free Look to explore'
        : 'Drag to rotate · Scroll or pinch to zoom · Right-drag or two fingers to pan';
      if (on && prev.camera) narrativePose = null;
    }
    if (s.exaggeration !== prev.exaggeration) {
      terrain.setExaggeration(s.exaggeration);
      labels.setExaggeration(s.exaggeration);
      markers.setExaggeration(s.exaggeration);
      weather.setExaggeration(s.exaggeration);
      narrative.setExaggeration(s.exaggeration, picker.ready ? picker.isBlocked : null);
      narrativePose = null;
      rig.setExaggeration(s.exaggeration);
    }
    if (s.units !== prev.units) {
      labels.setUnits(s.units);
      readout.render();
      info.render();
    }
    terrain.terrainMaterial.uniforms.uContoursEnabled.value = s.contours ? 1 : 0;
    terrain.terrainMaterial.uniforms.uDeathEnabled.value = s.deathZone ? 1 : 0;
    routeLine.group.visible = s.route;
    viewport.classList.toggle('labels-hidden', !s.labels);
    saveSettings(s);
    needsRender = true;
    overlaysDirty = true;
  };
  applyState(store.get());
  store.subscribe(applyState);

  initSettingsPanel(store, { onReset: () => rig.reset() });

  // --- Time ------------------------------------------------------------------
  const timeline = initTimeline({ clock, events: data.events, onEventSelect: selectEvent });
  const weatherChip = document.querySelector('.timeline__weather');
  const onTime = (t) => {
    updateLook();
    storyCard.update(narrative.currentAt(t));
    const label = stormNow.intensity > 0.05 ? stormNow.key?.label : null;
    weatherChip.hidden = !label;
    if (label) {
      weatherChip.textContent = `❄ ${label}`;
      weatherChip.title = stormNow.key.note ?? '';
      weatherChip.classList.toggle('is-severe', stormNow.intensity >= 0.7);
    }
    paths.update(t);
    info.refreshTime();
    overlaysDirty = true;
    needsRender = true;
  };
  clock.subscribe(onTime);
  onTime(clock.get());

  // --- Resize ----------------------------------------------------------------
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = viewport;
    renderer.setSize(w, h);
    labelRenderer.setSize(w, h);
    routeLine.setResolution(w, h);
    paths.setResolution(w, h);
    weather.setViewport(w, h, renderer.getPixelRatio());
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    needsRender = true;
    overlaysDirty = true;
  };
  resize();
  // After the first resize so the framing knows the aspect ratio.
  if (isNarrative()) {
    const pose = narrative.poseAt(clock.get());
    rig.lookAt(pose.position, pose.target, false);
  } else {
    rig.reset(false);
  }
  new ResizeObserver(resize).observe(viewport);

  // UI panels that labels should not sit underneath.
  const obstacleEls = ['.masthead', '#settings', '#compass', '#info-card', '#timeline', '#story-card', '#camera-mode'].map((q) =>
    document.querySelector(q),
  );
  const uiObstacles = () =>
    obstacleEls
      .filter((el) => el && !el.hidden && el.offsetParent !== null)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { l: r.left, r: r.right, t: r.top, b: r.bottom };
      });

  // --- Render loop (renders only when something changed) ----------------------
  const lookTarget = new THREE.Vector3();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const delta = Math.min(0.1, (now - last) / 1000);
    last = now;
    timeline.tick(delta);
    if (isNarrative()) {
      // The narrative camera is a function of story time; nudge the camera
      // towards it whenever it changes (camera-controls smooths the motion).
      const pose = narrative.poseAt(clock.get());
      if (!narrativePose || pose.position.distanceToSquared(narrativePose.position) > 1 || pose.target.distanceToSquared(narrativePose.target) > 1) {
        rig.lookAt(pose.position, pose.target, !reducedMotion);
        narrativePose = pose;
      }
    }
    const moved = rig.controls.update(delta);
    if (moved) rig.keepAboveGround();
    if (weather.active) {
      weather.tick(delta, rig.controls.getTarget(lookTarget), rig.controls.distance, camera);
      needsRender = true; // snow and clouds are animated
    }
    if (moved || needsRender) {
      renderer.render(scene, camera);
      if (moved || overlaysDirty) {
        const w = viewport.clientWidth;
        const h = viewport.clientHeight;
        labels.update(camera, picker, w, h, uiObstacles());
        markers.update(clock.get(), camera, picker, w, h);
        overlaysDirty = false;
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
  clock.subscribe(() => hint.classList.add('is-hidden'));

  requestAnimationFrame(() => loader.classList.add('is-done'));

  // Build the picking BVH after first paint, then enable occlusion-aware labels.
  picker.build().then(() => {
    narrative.refine(picker.isBlocked);
    narrativePose = null;
    overlaysDirty = true;
    needsRender = true;
  });

  // Authoring tools: open with ?author=1
  if (authorMode) {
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
  window.__everest = { store, clock, rig, renderer, scene, camera, geo, route, picker, labels, trackSet, narrative, info, data, selectClimber, selectEvent, selectPlace };
}

init().catch((err) => {
  console.error(err);
  loaderText.textContent = 'Sorry — the terrain failed to load. Please refresh to try again.';
});
