import * as THREE from 'three';

/**
 * Stylized terrain material: a MeshStandardMaterial (so we keep three.js
 * lighting, shadows and fog) whose base colour is computed per-pixel from
 * elevation and true slope:
 *   - snow on gentle slopes above a noisy snowline
 *   - warm, banded rock on steep faces
 *   - moraine / debris-covered glacier on low, gentle ground
 *   - 100 m contour lines (500 m emphasised), anti-aliased with fwidth
 *   - optional death-zone tint and 8,000 m line
 */

const NOISE = /* glsl */ `
  float tHash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float tNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(tHash(i), tHash(i + vec2(1.0, 0.0)), u.x),
               mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float tFbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * tNoise(p);
      p = p * 2.03 + 17.0;
      a *= 0.5;
    }
    return v;
  }
`;

export function createTerrainMaterial({ baseElevation }) {
  const uniforms = {
    uBase: { value: baseElevation },
    uRock1: { value: new THREE.Color() },
    uRock2: { value: new THREE.Color() },
    uDebris: { value: new THREE.Color() },
    uGlacier: { value: new THREE.Color() },
    uSnow: { value: new THREE.Color() },
    uContour: { value: new THREE.Color() },
    uContourOpacity: { value: 0.4 },
    uContourInterval: { value: 100 },
    uDeathTint: { value: new THREE.Color() },
    uDeathTintOpacity: { value: 0.15 },
    uDeathLine: { value: new THREE.Color() },
    uDeathEnabled: { value: 1 },
    uContoursEnabled: { value: 1 },
    uStrata: { value: 0.6 },
    uSnowline: { value: 5500 },
    uSnowSlope: { value: 0.36 },
  };

  const material = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform float uBase;
        attribute float aSlope;
        attribute float aCurv;
        varying float vElev;
        varying float vSlope;
        varying float vCurv;
        varying vec3 vObjNormal;
        varying vec3 vObjPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vElev = position.y + uBase;
        vSlope = aSlope;
        vCurv = aCurv;
        vObjNormal = objectNormal;
        vObjPos = position;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform vec3 uRock1, uRock2, uDebris, uGlacier, uSnow, uContour, uDeathTint, uDeathLine;
        uniform float uContourOpacity, uContourInterval, uDeathTintOpacity, uDeathEnabled, uContoursEnabled;
        uniform float uStrata, uSnowline, uSnowSlope;
        varying float vElev;
        varying float vSlope;
        varying float vCurv;
        varying vec3 vObjNormal;
        varying vec3 vObjPos;
        ${NOISE}
        // Triplanar fbm: avoids stretched streaks on steep faces.
        float tTriFbm(vec3 p, vec3 w, float s) {
          return tFbm(p.zy * s) * w.x + tFbm(p.xz * s) * w.y + tFbm(p.xy * s) * w.z;
        }`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        {
          vec3 nrm = normalize(vObjNormal);
          float slope = vSlope; // from smoothed terrain; 0 = flat, 1 = vertical
          vec3 triW = pow(abs(nrm), vec3(4.0));
          triW /= (triW.x + triW.y + triW.z);
          float nLarge = tFbm(vObjPos.xz * 0.0025);
          float nSmall = tTriFbm(vObjPos, triW, 0.03);

          // Banded rock.
          float strata = 0.5 + 0.5 * sin(vElev * 0.016 + nLarge * 4.0);
          float rockMix = mix(nSmall, strata, uStrata);
          vec3 rock = mix(uRock1, uRock2, smoothstep(0.2, 0.8, rockMix));

          // Low, gentle ground: moraine and debris-covered glacier.
          float gentle = 1.0 - smoothstep(0.10, 0.30, slope);
          vec3 ground = mix(rock, uDebris, gentle * (1.0 - smoothstep(5400.0, 5900.0, vElev)));
          float veryFlat = 1.0 - smoothstep(0.04, 0.12, slope);
          ground = mix(ground, uGlacier, veryFlat * smoothstep(4850.0, 5150.0, vElev) * 0.8);

          // Snow: above a noisy snowline, on slopes gentle enough to hold it.
          float snowLine = uSnowline + (nLarge - 0.5) * 500.0;
          float snowElev = smoothstep(snowLine - 120.0, snowLine + 180.0, vElev);
          // Gullies (positive curvature) hold snow; ribs and aretes shed it.
          float curv = clamp(vCurv * 1.2, -0.1, 0.1);
          float snowSlope = 1.0 - smoothstep(uSnowSlope - 0.12, uSnowSlope + 0.08, slope - curv + (nSmall - 0.5) * 0.06);
          vec3 col = mix(ground, uSnow, snowElev * snowSlope);

          // Death zone tint above 8,000 m.
          float dz = smoothstep(7985.0, 8015.0, vElev) * uDeathEnabled;
          col = mix(col, uDeathTint, dz * uDeathTintOpacity);

          // Contours: minor every interval, major every 5 intervals.
          float f = vElev / uContourInterval;
          float df = max(fwidth(f), 1e-4);
          float minor = 1.0 - smoothstep(0.5, 1.3, abs(fract(f - 0.5) - 0.5) / df);
          // Fade minor lines where they would crowd (far away or on cliffs).
          minor *= (1.0 - smoothstep(0.06, 0.16, df)) * (1.0 - smoothstep(0.3, 0.55, slope));
          float f5 = f / 5.0;
          float df5 = max(fwidth(f5), 1e-4);
          float major = 1.0 - smoothstep(0.7, 1.7, abs(fract(f5 - 0.5) - 0.5) / df5);
          major *= (1.0 - smoothstep(0.1, 0.25, df5)) * (1.0 - 0.7 * smoothstep(0.35, 0.6, slope));
          float line = max(minor * 0.5, major) * uContoursEnabled;
          col = mix(col, uContour, line * uContourOpacity);

          // Emphasised 8,000 m line.
          float d8 = abs(vElev - 8000.0) / max(fwidth(vElev), 1e-3);
          float line8 = (1.0 - smoothstep(0.8, 2.0, d8)) * uDeathEnabled;
          col = mix(col, uDeathLine, line8 * 0.85);

          diffuseColor.rgb = col;
        }`,
      );
  };

  // Uniform values change at runtime; the program itself never does.
  material.customProgramCacheKey = () => 'everest-terrain-v5';

  const applyPalette = (t) => {
    uniforms.uRock1.value.set(t.rock1);
    uniforms.uRock2.value.set(t.rock2);
    uniforms.uDebris.value.set(t.debris);
    uniforms.uGlacier.value.set(t.glacier);
    uniforms.uSnow.value.set(t.snow);
    uniforms.uContour.value.set(t.contour);
    uniforms.uContourOpacity.value = t.contourOpacity;
    uniforms.uDeathTint.value.set(t.deathTint);
    uniforms.uDeathTintOpacity.value = t.deathTintOpacity;
    uniforms.uDeathLine.value.set(t.deathLine);
    uniforms.uStrata.value = t.strata;
    uniforms.uSnowline.value = t.snowline;
    uniforms.uSnowSlope.value = t.snowSlope;
  };

  return { material, uniforms, applyPalette };
}

/** Diorama side walls: a cut-section look with soft strata bands. */
export function createWallMaterial({ baseElevation }) {
  const uniforms = {
    uBase: { value: baseElevation },
    uTop: { value: new THREE.Color() },
    uBottom: { value: new THREE.Color() },
    uBand: { value: new THREE.Color() },
  };
  const material = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvY = position.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uTop, uBottom, uBand;\nuniform float uBase;\nvarying float vY;',
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        {
          float t = clamp(vY / 3500.0, 0.0, 1.0);
          vec3 col = mix(uBottom, uTop, pow(t, 0.7));
          float e = vY + uBase;
          float band = smoothstep(0.42, 0.5, abs(fract(e / 500.0) - 0.5));
          col = mix(col, uBand, band * 0.35 * t);
          diffuseColor.rgb = col;
        }`,
      );
  };
  material.customProgramCacheKey = () => 'everest-walls-v1';
  const applyPalette = (w) => {
    // A little self-illumination keeps walls facing away from the sun readable.
    material.emissive.set(w.top).multiplyScalar(w.glow ?? 0.25);
    uniforms.uTop.value.set(w.top);
    uniforms.uBottom.value.set(w.bottom);
    uniforms.uBand.value.set(w.band);
  };
  return { material, applyPalette };
}
