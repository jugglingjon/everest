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

  let exaggeration = 1;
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
    const target = pointAt(27.992, 86.9, 5600);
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
    reset(animate = true) {
      const { target, position } = home();
      return controls.setLookAt(position.x, position.y, position.z, target.x, target.y, target.z, animate);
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
     * Camera azimuth around the target in radians: 0 when the camera is south of
     * the target looking north; positive as it orbits towards the east.
     * Rotating a north arrow by this angle keeps it pointing at true north.
     */
    azimuth() {
      return controls.azimuthAngle;
    },
  };
}
