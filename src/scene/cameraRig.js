import * as THREE from 'three';
import CameraControls from 'camera-controls';

// Install only the classes camera-controls needs (keeps three.js tree-shakeable).
CameraControls.install({
  THREE: {
    Vector2: THREE.Vector2,
    Vector3: THREE.Vector3,
    Vector4: THREE.Vector4,
    Quaternion: THREE.Quaternion,
    Matrix4: THREE.Matrix4,
    Spherical: THREE.Spherical,
    Box3: THREE.Box3,
    Sphere: THREE.Sphere,
    Raycaster: THREE.Raycaster,
  },
});

/**
 * Orbit / zoom / pan camera with sensible limits for the diorama.
 * Built on camera-controls for smooth, interruptible transitions; later
 * phases use flyTo() for focusing on climbers and events.
 */
export function createCameraRig(camera, domElement, geo) {
  const controls = new CameraControls(camera, domElement);
  const { width, depth } = geo.meta;

  controls.minDistance = 600;
  controls.maxDistance = 60000;
  controls.minPolarAngle = THREE.MathUtils.degToRad(4);
  controls.maxPolarAngle = THREE.MathUtils.degToRad(80);
  controls.smoothTime = 0.22;
  controls.draggingSmoothTime = 0.1;
  controls.dollyToCursor = true;
  controls.dollySpeed = 0.6;
  controls.truckSpeed = 1.6;

  // Default inputs, restored in Free Look (Follow mode turns panning off).
  const defaultInput = {
    right: controls.mouseButtons.right,
    two: controls.touches.two,
    three: controls.touches.three,
  };

  let exaggeration = 1;
  let lastFlyDistance = null;
  let quickTimer = null;
  const setBoundary = () => {
    controls.setBoundary(
      new THREE.Box3(
        new THREE.Vector3(-width / 2, 0, -depth / 2),
        new THREE.Vector3(width / 2, (9000 - geo.baseElevation) * exaggeration, depth / 2),
      ),
    );
  };
  setBoundary();

  /**
   * Scene-space point for a geographic location.
   * @param {number} lat
   * @param {number} lon
   * @param {number} [elevation] metres; defaults to the ground elevation there
   */
  const pointAt = (lat, lon, elevation) => {
    const { x, z } = geo.toLocal(lat, lon);
    const e = elevation ?? geo.elevationAt(x, z);
    return new THREE.Vector3(x, (e - geo.baseElevation) * exaggeration, z);
  };

  // Default view: from the south-west (roughly the Kala Patthar side), looking
  // up the Khumbu Glacier into the Western Cwm towards Everest and Lhotse.
  const home = () => {
    // Look-at point just above the floor of the Western Cwm (it must not sit inside terrain).
    const { x, z } = geo.toLocal(27.986, 86.897);
    const target = pointAt(27.986, 86.897, geo.elevationAt(x, z) + 80);
    const azimuth = THREE.MathUtils.degToRad(-35); // camera sits south-west of target
    const polar = THREE.MathUtils.degToRad(57);
    // Narrow (portrait) screens need to stand further back to fit the massif.
    const distance = 31000 * THREE.MathUtils.clamp(1.5 / camera.aspect, 1, 1.6);
    const offset = new THREE.Vector3().setFromSphericalCoords(distance, polar, azimuth);
    return { target, position: target.clone().add(offset) };
  };

  return {
    controls,
    pointAt,
    /** The default overview pose ({ target, position }). */
    homePose: home,
    /**
     * Camera mode:
     * - 'narrative': no user input; the camera glides slowly between the poses
     *   it is given. `quick` makes the first move a fast catch-up (e.g. when
     *   returning from Free Look).
     * - 'follow': rotate and zoom around a climber; panning is off because the
     *   look-at point stays on them (see follow()).
     * - 'free': full orbit, zoom and pan.
     */
    setMode(mode, { quick = false } = {}) {
      const locked = mode === 'narrative';
      const follow = mode === 'follow';
      controls.enabled = !locked;
      clearTimeout(quickTimer);
      controls.smoothTime = locked ? (quick ? 0.25 : 0.8) : 0.22;
      if (locked && quick) {
        quickTimer = setTimeout(() => {
          if (!controls.enabled) controls.smoothTime = 0.8;
        }, 1400);
      }
      if (locked) controls.setFocalOffset(0, 0, 0, true);
      const { ACTION } = CameraControls;
      controls.mouseButtons.right = follow ? ACTION.NONE : defaultInput.right;
      controls.touches.two = follow ? ACTION.TOUCH_DOLLY : defaultInput.two;
      controls.touches.three = follow ? ACTION.NONE : defaultInput.three;
      // Zooming towards the cursor would move the look-at point off the climber.
      controls.dollyToCursor = !follow;
    },
    /** Keep the current viewing angle and distance, and move the look-at point to `point`. */
    follow(point, animate = true) {
      return controls.moveTo(point.x, point.y, point.z, animate);
    },
    /** Move to a pose; with `animate` the camera glides there (smoothed). */
    lookAt(position, target, animate = true) {
      return controls.setLookAt(position.x, position.y, position.z, target.x, target.y, target.z, animate);
    },
    reset(animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const { target, position } = home();
      return controls.setLookAt(position.x, position.y, position.z, target.x, target.y, target.z, animate);
    },
    /**
     * Shift where the look-at point appears on screen, as fractions of half the
     * view: `fx` to the right, `fy` upwards (0 = centre). Used to keep the
     * subject beside the reading column on wide screens, and above the card on
     * phones. `distance` defaults to the last fly-to distance.
     */
    setScreenShift(fx, fy = 0, distance) {
      const d = distance ?? lastFlyDistance ?? controls.distance;
      const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * d;
      // camera-controls: +x focal offset moves the subject left, +y moves it up.
      controls.setFocalOffset(-fx * halfH * camera.aspect, fy * halfH, 0, true);
    },
    /**
     * Glide to look at `target` from about `distance` metres. Starts from the
     * current viewing direction and, if terrain would hide the target, tries
     * other angles (steeper, then rotated) until it finds a clear view.
     * `isBlocked(from, to)` is the picker's line-of-sight test.
     * Instant when the user prefers reduced motion.
     */
    flyTo(target, distance = 3500, isBlocked = null) {
      // Narrow (portrait) screens stand further back to keep some context.
      distance *= THREE.MathUtils.clamp(1.4 / camera.aspect, 1, 1.9);
      lastFlyDistance = distance;
      const pos = controls.getPosition(new THREE.Vector3());
      const cur = controls.getTarget(new THREE.Vector3());
      const offset = pos.sub(cur);
      const baseAz = Math.atan2(offset.x, offset.z);
      const candidate = new THREE.Vector3();
      const deg = THREE.MathUtils.degToRad;
      const polars = [55, 42, 30, 18].map(deg);
      const turns = [0, 30, -30, 60, -60, 90, -90, 135, -135, 180].map(deg);
      let best = null;
      search: for (const polar of polars) {
        for (const turn of turns) {
          candidate.setFromSphericalCoords(distance, polar, baseAz + turn).add(target);
          const ground = (geo.elevationAt(candidate.x, candidate.z) - geo.baseElevation) * exaggeration + 150;
          if (candidate.y < ground) continue;
          if (isBlocked && isBlocked(candidate, target, 40)) continue;
          best = candidate.clone();
          break search;
        }
      }
      // Fallback: straight down from above.
      if (!best) best = new THREE.Vector3().setFromSphericalCoords(distance, deg(5), baseAz).add(target);
      const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      return controls.setLookAt(best.x, best.y, best.z, target.x, target.y, target.z, animate);
    },
    setExaggeration(value) {
      const ratio = value / exaggeration;
      exaggeration = value;
      setBoundary();
      // Keep the view anchored as the terrain stretches.
      const t = controls.getTarget(new THREE.Vector3());
      const p = controls.getPosition(new THREE.Vector3());
      controls.setLookAt(p.x, p.y * ratio, p.z, t.x, t.y * ratio, t.z, false);
    },
    /**
     * Keep the camera above the terrain surface. Called after each controls
     * update. Unlike camera-controls' collider, this never zooms in just
     * because a ridge sits between the camera and its target.
     */
    keepAboveGround(margin = 150) {
      const p = camera.position;
      const ground = (geo.elevationAt(p.x, p.z) - geo.baseElevation) * exaggeration + margin;
      if (p.y < ground) {
        controls.setPosition(p.x, ground, p.z, false);
        return true;
      }
      return false;
    },
    /**
     * Camera azimuth around the target in radians: 0 when the camera is south of
     * the target looking north; positive as it orbits towards the east.
     * Rotating a north arrow by this angle keeps it pointing at true north.
     */
    azimuth() {
      return controls.azimuthAngle;
    },
  };
}
