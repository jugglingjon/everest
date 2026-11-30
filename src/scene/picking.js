import * as THREE from 'three';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

/**
 * Fast terrain picking and line-of-sight checks using a BVH.
 * The BVH is built lazily (after first paint) so it doesn't delay loading.
 */
export function createPicker(surface, camera, domElement) {
  const raycaster = new THREE.Raycaster();
  raycaster.firstHitOnly = true;
  const ndc = new THREE.Vector2();
  let ready = false;

  const build = () =>
    new Promise((resolve) => {
      const run = () => {
        surface.geometry.computeBoundsTree();
        ready = true;
        resolve();
      };
      if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 1500 });
      else setTimeout(run, 50);
    });

  /** World-space hit on the terrain under a client (screen) position, or null. */
  const pickClient = (clientX, clientY) => {
    if (!ready) return null;
    const rect = domElement.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObject(surface, false)[0];
    return hit ? hit.point.clone() : null;
  };

  const dir = new THREE.Vector3();
  /** True when terrain blocks the line of sight from the camera to `point`. */
  const isOccluded = (point, tolerance = 60) => {
    if (!ready) return false;
    dir.subVectors(point, camera.position);
    const dist = dir.length();
    raycaster.set(camera.position, dir.normalize());
    raycaster.far = dist;
    const hit = raycaster.intersectObject(surface, false)[0];
    raycaster.far = Infinity;
    return !!hit && hit.distance < dist - tolerance;
  };

  /** True when terrain blocks the straight line between two world points. */
  const isBlocked = (from, to, tolerance = 60) => {
    if (!ready) return false;
    dir.subVectors(to, from);
    const dist = dir.length();
    raycaster.set(from, dir.normalize());
    raycaster.far = dist;
    const hit = raycaster.intersectObject(surface, false)[0];
    raycaster.far = Infinity;
    return !!hit && hit.distance < dist - tolerance;
  };

  return {
    build,
    isBlocked,
    pickClient,
    isOccluded,
    get ready() {
      return ready;
    },
  };
}
