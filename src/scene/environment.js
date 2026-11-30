import * as THREE from 'three';

/**
 * Lights and the soft drop shadow under the diorama.
 * Sun direction is given as compass azimuth (degrees clockwise from north)
 * and elevation above the horizon.
 */
export function createEnvironment(scene, geo, { shadowMapSize = 4096 } = {}) {
  const { width, depth } = geo.meta;
  const radius = Math.hypot(width, depth) / 2;

  const hemi = new THREE.HemisphereLight('#ffffff', '#888888', 1);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#ffffff', 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  const cam = sun.shadow.camera;
  cam.left = -radius;
  cam.right = radius;
  cam.top = radius;
  cam.bottom = -radius;
  cam.near = 100;
  cam.far = radius * 6;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 6;
  scene.add(sun, sun.target);

  // Soft contact shadow below the diorama (radial gradient on a plane).
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 20, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const shadowTex = new THREE.CanvasTexture(canvas);
  shadowTex.colorSpace = THREE.SRGBColorSpace;
  const dropShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.5, depth * 1.6),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, color: '#000000' }),
  );
  dropShadow.rotation.x = -Math.PI / 2;
  dropShadow.position.y = -60;
  dropShadow.renderOrder = -1;
  scene.add(dropShadow);

  const setSun = ({ color, intensity, azimuth, elevation }) => {
    const az = THREE.MathUtils.degToRad(azimuth);
    const el = THREE.MathUtils.degToRad(elevation);
    // North is -z, east is +x.
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    sun.position.copy(dir.multiplyScalar(radius * 3));
    sun.target.position.set(0, 0, 0);
    sun.color.set(color);
    sun.intensity = intensity;
  };

  return {
    sun,
    hemi,
    applyStyle(style) {
      setSun(style.sun);
      hemi.color.set(style.hemi.sky);
      hemi.groundColor.set(style.hemi.ground);
      hemi.intensity = style.hemi.intensity;
      dropShadow.material.color.set(style.dropShadow.color);
      dropShadow.material.opacity = style.dropShadow.opacity;
      // Overcast light (storm) softens cast shadows.
      sun.shadow.intensity = style.shadowIntensity ?? 1;
    },
  };
}
