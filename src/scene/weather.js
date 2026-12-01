import * as THREE from 'three';

/**
 * Storm effects, all scaled by a single intensity (0–1):
 *  - wind-blown snow: GPU points in a box that follows the camera target;
 *  - a cloud cap: soft sprites streaming across the upper mountain;
 *  - whiteout haze: scene fog that closes in as the storm builds.
 * Colours shift from grey-white by day to blue-grey at night.
 */
export function createWeather(scene, geo, { lowPower = false, summit, pixelRatio = 1 }) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let intensity = 0;
  let night = 0;
  let exaggeration = 1;
  let time = 0;

  // --- Snow --------------------------------------------------------------------
  const COUNT = lowPower ? 3500 : 9000;
  const seeds = new Float32Array(COUNT * 3);
  const sizes = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    seeds[i * 3] = Math.random();
    seeds[i * 3 + 1] = Math.random();
    seeds[i * 3 + 2] = Math.random();
    sizes[i] = 0.6 + Math.random() * 0.9;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  snowGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  // Wind in box units per second (from the west, gusting slightly downward).
  const WIND = new THREE.Vector3(0.11, -0.045, 0.035);
  const BOX = new THREE.Vector3(1, 0.6, 1); // box proportions (it is flatter than wide)
  const snowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uScale: { value: 3000 },
      uPx: { value: pixelRatio },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uWind: { value: WIND.clone() },
      // Direction the flakes actually travel in world space, for streak alignment.
      uWindDir: { value: WIND.clone().multiply(BOX).normalize() },
      uColor: { value: new THREE.Color('#f4f7fb') },
    },
    vertexShader: /* glsl */ `
      uniform float uTime, uScale, uIntensity, uPx;
      uniform vec2 uResolution;
      uniform vec3 uWind, uWindDir;
      attribute float aSize;
      varying float vAlpha;
      varying float vAngle;
      varying float vStretch;
      void main() {
        vec3 p = position * 2.0 - 1.0;
        p = mod(p + uWind * uTime + 1.0, 2.0) - 1.0;
        p.x += 0.03 * sin(uTime * 1.7 + position.y * 40.0);
        p.y += 0.03 * cos(uTime * 1.3 + position.z * 30.0);
        vec3 world = p * vec3(uScale, uScale * 0.6, uScale);
        vec4 clip0 = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
        gl_Position = clip0;

        // Project a short step along the wind to find the streak's on-screen
        // direction and length: long streaks when the wind crosses the view,
        // round flakes when it blows towards or away from the camera.
        vec4 clip1 = projectionMatrix * modelViewMatrix * vec4(world + uWindDir * uScale * 0.03, 1.0);
        float size = aSize * uPx * mix(2.5, 5.5, uIntensity);
        vAngle = 0.0;
        vStretch = 1.0;
        if (clip0.w > 0.0 && clip1.w > 0.0) {
          vec2 d = (clip1.xy / clip1.w - clip0.xy / clip0.w) * uResolution * 0.5;
          vAngle = atan(d.y, d.x);
          vStretch = clamp(length(d) / (size * 0.4), 1.0, 3.5);
        }
        // Grow the sprite a little as it stretches so streaks keep their length.
        gl_PointSize = size * mix(1.0, 1.5, (vStretch - 1.0) / 2.5);
        float edge = 1.0 - smoothstep(0.7, 1.0, max(length(p.xz), abs(p.y)));
        vAlpha = uIntensity * edge;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vAlpha;
      varying float vAngle;
      varying float vStretch;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        c.y = -c.y; // point coords run downwards; screen space runs upwards
        float s = sin(vAngle);
        float co = cos(vAngle);
        vec2 r = vec2(co * c.x + s * c.y, -s * c.x + co * c.y); // rotate into the wind's frame
        float d = length(r * vec2(1.0, vStretch));
        float a = smoothstep(0.5, 0.08, d) * vAlpha;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor, a * 0.75);
      }`,
  });
  const snow = new THREE.Points(snowGeo, snowMat);
  snow.frustumCulled = false;
  snow.renderOrder = 20;
  snow.visible = false;
  scene.add(snow);

  // --- Cloud cap ---------------------------------------------------------------
  const cloudTexture = makeCloudTexture();
  const CLOUDS = lowPower ? 16 : 28;
  const RANGE = 4200; // metres either side of the summit
  const clouds = [];
  const cloudGroup = new THREE.Group();
  cloudGroup.name = 'cloud-cap';
  for (let i = 0; i < CLOUDS; i++) {
    const mat = new THREE.SpriteMaterial({
      map: cloudTexture,
      transparent: true,
      depthWrite: false,
      fog: false,
      color: new THREE.Color('#e6e9ee'),
      opacity: 0,
    });
    const sprite = new THREE.Sprite(mat);
    const size = 1800 + Math.random() * 2600;
    sprite.scale.set(size, size * 0.55, 1);
    sprite.renderOrder = 19;
    clouds.push({
      sprite,
      x0: (Math.random() * 2 - 1) * RANGE,
      z: (Math.random() * 2 - 1) * RANGE * 0.75,
      elevation: 7500 + Math.random() * 1700,
      speed: 70 + Math.random() * 90, // metres per (real) second, west → east
      weight: 0.55 + Math.random() * 0.45,
    });
    cloudGroup.add(sprite);
  }
  cloudGroup.visible = false;
  scene.add(cloudGroup);

  // --- Haze --------------------------------------------------------------------
  const fog = new THREE.Fog('#cfd4db', 1e8, 2e8);
  scene.fog = fog;
  const clearFog = () => {
    fog.near = 1e8;
    fog.far = 2e8;
  };

  const dayColors = { snow: new THREE.Color('#f6f8fb'), cloud: new THREE.Color('#e4e8ee'), fog: new THREE.Color('#cfd4db') };
  const nightColors = { snow: new THREE.Color('#c9d3f2'), cloud: new THREE.Color('#39426a'), fog: new THREE.Color('#1d2442') };

  const placeClouds = () => {
    for (const c of clouds) {
      // Drift west → east and wrap around the summit.
      let x = c.x0 + c.speed * time;
      x = (((x + RANGE) % (2 * RANGE)) + 2 * RANGE) % (2 * RANGE) - RANGE;
      const edge = 1 - Math.min(1, Math.max(0, (Math.abs(x) - RANGE * 0.65) / (RANGE * 0.35)));
      c.sprite.position.set(summit.x + x, (c.elevation - geo.baseElevation) * exaggeration, summit.z + c.z);
      c.sprite.material.opacity = intensity * 0.6 * c.weight * edge;
    }
  };

  return {
    /** Set storm intensity (0–1) and how night-like the light is (0–1). */
    set(stormIntensity, nightAmount) {
      intensity = stormIntensity;
      night = nightAmount;
      snowMat.uniforms.uIntensity.value = Math.min(1, intensity * 1.15);
      snowMat.uniforms.uColor.value.lerpColors(dayColors.snow, nightColors.snow, night);
      for (const c of clouds) c.sprite.material.color.lerpColors(dayColors.cloud, nightColors.cloud, night);
      fog.color.lerpColors(dayColors.fog, nightColors.fog, night);
      snow.visible = intensity > 0.01;
      cloudGroup.visible = intensity > 0.01;
      // tick() stops running once the storm is over (or effects are switched
      // off), so clear the whiteout here; otherwise the fog would stay sized
      // for the last zoom level and grey out the whole map when zooming out.
      if (intensity <= 0.01) clearFog();
      placeClouds();
    },
    setExaggeration(v) {
      exaggeration = v;
      placeClouds();
    },
    /** Flake size follows the renderer's pixel ratio and shrinks on small screens. */
    setViewport(width, height, ratio) {
      snowMat.uniforms.uPx.value = ratio * THREE.MathUtils.clamp(width / 1200, 0.5, 1);
      snowMat.uniforms.uResolution.value.set(width * ratio, height * ratio);
    },
    /** True while effects need continuous rendering. */
    get active() {
      return intensity > 0.01;
    },
    /**
     * Advance animation and keep the snow box around the camera target.
     * The box is sized from the visible width of the view at the target's
     * depth (field of view × aspect ratio), so snow fills the whole screen at
     * any zoom level and on wide screens.
     */
    tick(dt, target, distance, camera) {
      if (intensity <= 0.01) {
        clearFog();
        return;
      }
      if (!reducedMotion) time += dt;
      snowMat.uniforms.uTime.value = time;
      const halfWidth = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.max(1, camera.aspect);
      snowMat.uniforms.uScale.value = Math.max(400, distance * halfWidth * 1.3);
      snow.position.copy(target);
      placeClouds();
      // Whiteout: fog closes in around the point of interest as the storm builds.
      fog.near = distance * (0.5 - 0.15 * intensity);
      fog.far = distance * (2.2 + 6 * Math.pow(1 - intensity, 1.5));
    },
  };
}

/** Soft, lumpy cloud texture drawn once on a canvas. */
function makeCloudTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < 14; i++) {
    const x = size * (0.25 + Math.random() * 0.5);
    const y = size * (0.35 + Math.random() * 0.3);
    const r = size * (0.12 + Math.random() * 0.18);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
