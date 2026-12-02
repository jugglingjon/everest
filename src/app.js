import * as THREE from 'three';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { createGeo } from './geo.js';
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
import { createEventPins } from './scene/eventPins.js';
import { initSettingsPanel } from './ui/settings.js';
import { initReadout } from './ui/readout.js';
import { initInfoCard } from './ui/infoCard.js';
import { initTimeline, TIME_START, TIME_END } from './ui/timeline.js';
import { createNarrativeCamera } from './scene/narrativeCamera.js';
import { initStoryCard } from './ui/storyCard.js';
import { initCameraMode } from './ui/cameraMode.js';
import { initTeamsPanel } from './ui/teamsPanel.js';
import { initDropPanels } from './ui/dropPanels.js';
import { toNptIso, parseNpt, formatEventWhen } from './time.js';
import { announce } from './ui/announce.js';
import { storyEvents as orderStory } from './story.js';

const BASE = import.meta.env.BASE_URL;

/**
 * Builds the 3D map once its code and the data have loaded (main.js starts
 * both as soon as the page opens, and shows the intro meanwhile).
 */
export async function startApp({ terrain: { meta, heights }, data, intro, authorMode }) {
  const viewport = document.getElementById('viewport');
  const loader = document.getElementById('loader');
  const loaderText = document.getElementById('loader-text');
  const compassNeedle = document.querySelector('.compass__needle');
  const hint = document.getElementById('hint');

  loaderText.textContent = 'Building the mountain…';
  await new Promise((r) => requestAnimationFrame(r)); // let the message paint

  const geo = createGeo(meta, heights);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Phones and tablets (touch screens) and small or modest machines get a
  // lighter terrain mesh, smaller shadow map and pixel ratio: iPads in
  // particular limit how much graphics memory a page may use.
  const lowPower =
    window.matchMedia('(max-width: 768px), (pointer: coarse)').matches || (navigator.hardwareConcurrency ?? 8) <= 4;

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

  const narrative = createNarrativeCamera({
    geo,
    events: data.events,
    landmarks: data.landmarks,
    chapters: data.chapters,
    rangeStart: TIME_START,
    rangeEnd: TIME_END,
    homePose: () => rig.homePose(),
  });

  // The story's events in the order they are presented (and numbered): the
  // narrative camera's time for each, which spreads out simultaneous events.
  const storyEvents = orderStory(data.events, TIME_START, TIME_END);
  const eventNumber = Object.fromEntries(storyEvents.map((s, i) => [s.event.id, i + 1]));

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
    eventPins: saved.eventPins ?? true,
    // Camera mode is not remembered: every visit starts with the narrative camera.
    camera: authorMode ? 'free' : 'narrative',
  });
  const isNarrative = () => store.get().camera === 'narrative';
  const clock = createClock(TIME_START); // the story starts at the beginning: 6 May, Base Camp

  let needsRender = true;
  let overlaysDirty = true; // labels + markers need re-layout

  // --- Selection (climber / place / event) -----------------------------------
  let focusId = null;
  let teams = null; // panels created further down
  let cameraMode = null;
  // Follow camera: the mode to return to when nobody is selected any more, and
  // the last point the camera was moved to (null = fly to the person first).
  let followReturn = 'narrative';
  let followPoint = null;
  const climberById = Object.fromEntries(data.climbers.map((c) => [c.id, c]));
  /** Only people with documented movements appear on the mountain and can be followed. */
  const followable = (id) => !!id && !!trackSet.byId[id];
  const phone = window.matchMedia('(max-width: 640px)');
  // Keep the subject clear of the cards: beside the reading column on wider
  // screens (right of centre), above the card on phones (it covers the lower half).
  const SUBJECT_SHIFT = 0.18; // fraction of half the view width
  const frameForCard = () => (phone.matches ? rig.setScreenShift(0, 0.62) : rig.setScreenShift(SUBJECT_SHIFT, 0));
  const setFocus = (id) => {
    focusId = id;
    paths.setFocus(id);
    markers.setFocus(id);
    teams?.setSelected(id);
    cameraMode?.refresh();
    overlaysDirty = true;
    needsRender = true;
    // Follow needs someone to follow.
    if (store.get().camera === 'follow' && !followable(id)) store.set({ camera: followReturn });
  };
  const scenePoint = (lat, lon, lift = 40) => {
    const { x, z } = geo.toLocal(lat, lon);
    return new THREE.Vector3(x, (geo.elevationAt(x, z) - geo.baseElevation + lift) * store.get().exaggeration, z);
  };
  const placeById = Object.fromEntries(data.landmarks.map((l) => [l.id, l]));

  // Choosing a person (in Teams, on the map or in a card) follows them with the
  // camera, from whichever mode was on; closing their card goes back to it.
  // `focus`: move keyboard focus to the card (false when opened by a link).
  const selectClimber = (id, { focus = true } = {}) => {
    if (!climberById[id]) return;
    setFocus(id);
    info.showClimber(id, { focus });
    if (!followable(id)) return;
    followPoint = null; // the render loop flies to them
    store.set({ camera: 'follow' });
  };
  const selectPlace = (place, { focus = true } = {}) => {
    setFocus(null);
    info.showPlace(place, { focus });
    if (isNarrative()) return;
    const anchor = labels.anchorOf(place.id) ?? scenePoint(place.lat, place.lon);
    const d = place.type === 'camp' ? 3200 : 4200;
    rig.flyTo(anchor, d, picker.isBlocked);
    frameForCard();
  };
  const presentedAt = (event) => storyEvents.find((s) => s.event.id === event.id)?.at ?? Date.parse(event.time);
  const selectEvent = (event, { focus = true } = {}) => {
    setFocus(null);
    info.showEvent(event, { focus });
    // Jump to when the event is presented (simultaneous events are a minute or more
    // apart); events before or after the timeline's week go to its start or end.
    clock.set(Math.min(TIME_END, Math.max(TIME_START, presentedAt(event))));
    // The narrative camera follows the clock by itself.
    if (!isNarrative()) flyToEvent(event);
  };
  function flyToEvent(event) {
    const place = placeById[event.place];
    if (!place) return;
    rig.flyTo(scenePoint(place.lat, place.lon), 3600, picker.isBlocked);
    frameForCard();
  }

  const labels = createMapLabels(geo, { peaks: data.peaks, landmarks: data.landmarks }, { onSelect: selectPlace });
  scene.add(labels.group);

  const eventPins = createEventPins(geo, { events: storyEvents.map((s) => s.event), landmarks: data.landmarks }, { onSelect: selectEvent });
  scene.add(eventPins.group);

  const markers = createClimberMarkers(geo, trackSet, {
    overlay: document.getElementById('cluster-layer'),
    onSelect: selectClimber,
    onClusterSelect: (center) => {
      if (store.get().camera !== 'free') {
        cameraMode.flashHint('Switch to Free Look to zoom in, or choose a name');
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
      // The narrative camera keeps its own framing (re-applied on the next frame).
      if (isNarrative()) narrativePose = null;
      else rig.setScreenShift(0, 0);
    },
    onSelectClimber: selectClimber,
    onSelectEvent: selectEvent,
    // Key moments jump the clock and keep following the person.
    onMoment: (event) => clock.set(presentedAt(event)),
    eventNumber: (event) => eventNumber[event.id] ?? null,
    eventCount: storyEvents.length,
    onSelectPlace: (id) => placeById[id] && selectPlace(placeById[id]),
    onStep: (dir) => stepEvent(dir),
    timeRange: [TIME_START, TIME_END],
    makeLink: (type, item) => `${location.origin}${location.pathname}${location.search}#${type}=${encodeURIComponent(item.id)}&t=${toNptIso(clock.get())}`,
  });

  const readout = initReadout({ picker, geo, domElement: renderer.domElement, getUnits: () => store.get().units });

  // --- Narrative camera UI -------------------------------------------------------
  const resetButton = document.getElementById('reset-view');
  let narrativePose = null; // last pose sent to the camera
  const storyCard = initStoryCard({
    onReadMore: (event) => info.showEvent(event, { focus: true }),
    eventNumber: (event) => eventNumber[event.id] ?? null,
    onStep: (dir) => stepEvent(dir),
  });
  cameraMode = initCameraMode(store, { followTarget: () => (followable(focusId) ? climberById[focusId] : null) });
  const dropPanels = initDropPanels();
  teams = initTeamsPanel({ data, trackSet, onSelect: selectClimber, closePanel: () => dropPanels.close('teams') });
  renderer.domElement.addEventListener('pointerdown', () => {
    if (isNarrative()) cameraMode.flashHint('Switch to Free Look to move the camera');
  });

  // Keyboard camera: focus the map, then arrows rotate, Shift + arrows move
  // (Free Look) and + / − zoom. In Narrative the arrows step through events.
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', '3D view of Mount Everest');
  canvas.setAttribute('aria-describedby', 'map-keys');
  canvas.addEventListener('keydown', (e) => {
    const mode = store.get().camera;
    if (mode === 'narrative' || e.altKey || e.ctrlKey || e.metaKey) return;
    const c = rig.controls;
    const animate = !reducedMotion;
    const turn = THREE.MathUtils.degToRad(15);
    const tilt = THREE.MathUtils.degToRad(8);
    const pan = c.distance * 0.12;
    const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (arrow && e.shiftKey && mode === 'free') c.truck(arrow[0] * pan, arrow[1] * pan, animate);
    else if (arrow) c.rotate(-arrow[0] * turn, arrow[1] * tilt, animate);
    else if (e.key === '+' || e.key === '=') c.dolly(c.distance * 0.25, animate);
    else if (e.key === '-' || e.key === '_') c.dolly(-c.distance * 0.33, animate);
    else return;
    e.preventDefault();
    e.stopPropagation(); // not the timeline's ← / → shortcut
    hint.classList.add('is-hidden');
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
      const mode = s.camera;
      const on = mode === 'narrative';
      document.body.dataset.camera = mode;
      // Returning to the narrative: catch up quickly with where the story's camera is now.
      rig.setMode(mode, { quick: on && Boolean(prev.camera) });
      storyCard.setVisible(on);
      resetButton.disabled = mode !== 'free';
      resetButton.title = mode === 'free' ? '' : 'Switch to Free Look to move the camera freely';
      hint.textContent =
        mode === 'narrative'
          ? 'Press play to follow the story · Switch the camera to Free Look to explore'
          : mode === 'follow'
            ? 'Drag to rotate around them · Scroll or pinch to zoom · Press play to follow their climb'
            : 'Drag to rotate · Scroll or pinch to zoom · Right-drag or two fingers to pan';
      if (on) narrativePose = null; // re-applies the pose and its framing
      else if (mode === 'free') info.current ? frameForCard() : rig.setScreenShift(0, 0);
      if (mode === 'follow') {
        followPoint = null;
        if (prev.camera) followReturn = prev.camera; // where closing the person's card returns to
      }
    }
    if (s.exaggeration !== prev.exaggeration) {
      terrain.setExaggeration(s.exaggeration);
      labels.setExaggeration(s.exaggeration);
      markers.setExaggeration(s.exaggeration);
      weather.setExaggeration(s.exaggeration);
      narrative.setExaggeration(s.exaggeration, picker.ready ? picker.isBlocked : null);
      eventPins.setExaggeration(s.exaggeration);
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
    viewport.classList.toggle('pins-hidden', !s.eventPins);
    saveSettings(s);
    needsRender = true;
    overlaysDirty = true;
  };
  applyState(store.get());
  store.subscribe(applyState);

  initSettingsPanel(store, { onReset: () => rig.reset() });

  // --- Time ------------------------------------------------------------------
  // Previous / next event: the story plays forwards (or back) to it and pauses
  // there, so you see the climbers move and then have time to read. In Free
  // Look the camera flies there and the event opens on arrival; with Narrative
  // or Follow the camera follows the clock by itself.
  const neighbours = (now) => {
    let prev = null;
    let next = null;
    for (const s of storyEvents) {
      if (s.at < now - 1000) prev = s;
      else if (s.at > now + 1000 && !next) next = s;
    }
    return { prev, next };
  };
  // Screen readers hear where a step arrives: "Event 12 of 39, about 07:30, 10 May: …".
  const describeEvent = (e) =>
    `Event ${eventNumber[e.id]} of ${storyEvents.length}, ${formatEventWhen(e)}: ${e.title}. ${e.summary}`;
  const stepEvent = (dir) => {
    // Pressing again while a step is under way continues from where it is heading.
    const { prev, next } = neighbours(timeline.travelTarget ?? clock.get());
    const target = dir < 0 ? prev : next;
    if (!target) return;
    if (store.get().camera === 'free') {
      setFocus(null);
      // An open event card stays (and keeps keyboard focus) until the next event replaces it.
      if (info.current?.type !== 'event') info.hide();
      flyToEvent(target.event);
    }
    timeline.travelTo(target.at, () => {
      if (store.get().camera === 'free') info.showEvent(target.event);
      announce(describeEvent(target.event));
    });
  };
  const timeline = initTimeline({ clock, events: data.events, onEventSelect: selectEvent, onStep: stepEvent });
  const weatherChip = document.querySelector('.timeline__weather');
  let storyShotId = null; // event the story card is showing
  const onTime = (t) => {
    updateLook();
    // The story card shows the event the narrative is at; an expanded card
    // that was showing the story's event moves on with it.
    const shot = narrative.currentAt(t);
    storyCard.update(shot);
    const shotId = shot?.event.id ?? null;
    if (shotId !== storyShotId) {
      const shown = info.current?.type === 'event' ? info.current.item.id : null;
      if (shot && isNarrative() && shown && shown === storyShotId) info.showEvent(shot.event);
      // While playing or scrubbing, name each new event (a step announces its own arrival).
      if (shot && storyShotId !== null && timeline.travelTarget == null) announce(shot.event.title);
      storyShotId = shotId;
    }
    const label = stormNow.intensity > 0.05 ? stormNow.key?.label : null;
    weatherChip.hidden = !label;
    if (label) {
      weatherChip.textContent = `❄ ${label}`;
      weatherChip.title = stormNow.key.note ?? '';
      weatherChip.classList.toggle('is-severe', stormNow.intensity >= 0.7);
    }
    paths.update(t);
    eventPins.setTime(t);
    const { prev, next } = neighbours(timeline.travelTarget ?? t);
    timeline.setSteps(prev?.event, next?.event);
    const start = !prev && t < storyEvents[0].at;
    storyCard.setSteps(prev?.event, next?.event, { start });
    info.setSteps(prev?.event, next?.event, { start });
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
  const obstacleEls = ['.masthead', '#settings', '#teams', '#toolbar', '#info-card', '#timeline', '#story-card', '#camera-mode'].map((q) =>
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
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const delta = Math.min(0.1, (now - last) / 1000);
    last = now;
    timeline.tick(delta);
    const mode = store.get().camera;
    if (mode === 'narrative') {
      // The narrative camera is a function of story time; nudge the camera
      // towards it whenever it changes (camera-controls smooths the motion).
      const pose = narrative.poseAt(clock.get());
      if (!narrativePose || pose.position.distanceToSquared(narrativePose.position) > 1 || pose.target.distanceToSquared(narrativePose.target) > 1) {
        rig.lookAt(pose.position, pose.target, !reducedMotion);
        // Beside the story card on wider screens; centred on phones (the card is at the top).
        rig.setScreenShift(phone.matches ? 0 : SUBJECT_SHIFT, 0, pose.position.distanceTo(pose.target));
        narrativePose = pose;
      }
    } else if (mode === 'follow' && focusId) {
      // Keep the followed person at the centre; the user can still orbit and zoom.
      const p = markers.positionAt(focusId, clock.get());
      if (p && !followPoint) {
        rig.flyTo(p, 2600, picker.isBlocked);
        frameForCard();
        followPoint = p;
      } else if (p && p.distanceToSquared(followPoint) > 1) {
        rig.follow(p, !reducedMotion);
        followPoint = p;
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
        eventPins.update(camera, picker, w, h);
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
    followPoint = null; // re-frame the followed person now that line of sight can be checked
    overlaysDirty = true;
    needsRender = true;
  });

  // --- Links: #climber=rob-hall&t=1996-05-10T14:00 (also event=, place=, camera=) ---
  const applyHash = () => {
    const params = new URLSearchParams(location.hash.slice(1));
    const t = parseNpt(params.get('t'));
    const camera = params.get('camera');
    if (camera === 'narrative' || camera === 'free') store.set({ camera });
    const event = data.events.find((e) => e.id === params.get('event'));
    const place = placeById[params.get('place')];
    if (climberById[params.get('climber')]) selectClimber(params.get('climber'), { focus: false });
    else if (event) selectEvent(event, { focus: false });
    else if (place) selectPlace(place, { focus: false });
    if (Number.isFinite(t)) clock.set(Math.min(TIME_END, Math.max(TIME_START, t)));
  };
  applyHash();
  window.addEventListener('hashchange', applyHash);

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
  window.__everest = { store, clock, rig, renderer, scene, camera, geo, route, picker, labels, trackSet, narrative, info, data, teams, markers, eventPins, storyEvents, intro, selectClimber, selectEvent, selectPlace };
}
