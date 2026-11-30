import * as THREE from 'three';
import { createTerrainMaterial, createWallMaterial } from './terrainMaterial.js';

/**
 * Builds the terrain diorama: the height-field surface plus side walls.
 * Geometry is in true metres (y = elevation − baseElevation); vertical
 * exaggeration is applied as a y-scale on the returned group.
 *
 * @param {ReturnType<import('../geo.js').createGeo>} geo
 * @param {{ step?: number }} options  step=2 halves the resolution (mobile)
 */
export function createTerrain(geo, { step = 1 } = {}) {
  const { meta, heights, baseElevation } = geo;
  const cols = Math.floor((meta.cols - 1) / step) + 1;
  const rows = Math.floor((meta.rows - 1) / step) + 1;
  const spacing = meta.spacing * step;
  const x0 = -meta.width / 2;
  const z0 = -meta.depth / 2;

  const h = (r, c) => {
    r = Math.min(rows - 1, Math.max(0, r));
    c = Math.min(cols - 1, Math.max(0, c));
    return heights[r * step * meta.cols + c * step];
  };

  // --- Surface -------------------------------------------------------------
  // A Gaussian-smoothed copy of the heights (σ ≈ 1.4 cells ≈ 25 m) drives:
  //  - slope + curvature for snow/rock classification (clean snow edges, snow
  //    collecting in gullies, rock on ribs);
  //  - lighting normals on steep faces, where the 30 m DEM is least reliable
  //    and its small irregularities read as horizontal banding.
  const sampler = (grid) => (r, c) =>
    grid[Math.min(rows - 1, Math.max(0, r)) * cols + Math.min(cols - 1, Math.max(0, c))];
  const sh = sampler(smoothGrid(rows, cols, sampler(smoothGrid(rows, cols, h))));

  const count = cols * rows;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const slopes = new Float32Array(count);
  const curvature = new Float32Array(count);
  const smoothstep = (e0, e1, x) => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      positions[i * 3] = x0 + c * spacing;
      positions[i * 3 + 1] = h(r, c) - baseElevation;
      positions[i * 3 + 2] = z0 + r * spacing;

      // Detailed and smoothed central-difference gradients.
      const dx = (h(r, c + 1) - h(r, c - 1)) / (2 * spacing);
      const dz = (h(r + 1, c) - h(r - 1, c)) / (2 * spacing);
      const sdx = (sh(r, c + 1) - sh(r, c - 1)) / (2 * spacing);
      const sdz = (sh(r + 1, c) - sh(r - 1, c)) / (2 * spacing);
      const slope = 1 - 1 / Math.hypot(sdx, 1, sdz);
      slopes[i] = slope;

      // Blend towards the smoothed normal as the face steepens.
      const w = 0.35 + 0.6 * smoothstep(0.15, 0.45, slope);
      const gx = dx + (sdx - dx) * w;
      const gz = dz + (sdz - dz) * w;
      const len = Math.hypot(gx, 1, gz);
      normals[i * 3] = -gx / len;
      normals[i * 3 + 1] = 1 / len;
      normals[i * 3 + 2] = -gz / len;

      // Laplacian of the smoothed surface: > 0 in gullies/hollows, < 0 on ridges.
      const lap = sh(r, c + 1) + sh(r, c - 1) + sh(r + 1, c) + sh(r - 1, c) - 4 * sh(r, c);
      curvature[i] = lap / spacing;
    }
  }

  const index = new Uint32Array((cols - 1) * (rows - 1) * 6);
  let k = 0;
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = a + cols;
      const e = d + 1;
      index[k++] = a;
      index[k++] = d;
      index[k++] = b;
      index[k++] = b;
      index[k++] = d;
      index[k++] = e;
    }
  }
  const surfaceGeo = new THREE.BufferGeometry();
  surfaceGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  surfaceGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  surfaceGeo.setAttribute('aSlope', new THREE.BufferAttribute(slopes, 1));
  surfaceGeo.setAttribute('aCurv', new THREE.BufferAttribute(curvature, 1));
  surfaceGeo.setIndex(new THREE.BufferAttribute(index, 1));
  surfaceGeo.computeBoundingBox();
  surfaceGeo.computeBoundingSphere();

  const terrainMat = createTerrainMaterial({ baseElevation });
  const surface = new THREE.Mesh(surfaceGeo, terrainMat.material);
  surface.name = 'terrain';
  surface.castShadow = true;
  surface.receiveShadow = true;

  // --- Walls ---------------------------------------------------------------
  // Walk the perimeter clockwise (seen from above) so each quad faces outward.
  const edges = [
    { normal: [0, 0, -1], pts: Array.from({ length: cols }, (_, c) => [0, c]) }, // north, west→east
    { normal: [1, 0, 0], pts: Array.from({ length: rows }, (_, r) => [r, cols - 1]) }, // east, north→south
    { normal: [0, 0, 1], pts: Array.from({ length: cols }, (_, c) => [rows - 1, cols - 1 - c]) }, // south, east→west
    { normal: [-1, 0, 0], pts: Array.from({ length: rows }, (_, r) => [rows - 1 - r, 0]) }, // west, south→north
  ];
  const wallPos = [];
  const wallNorm = [];
  for (const edge of edges) {
    for (let i = 0; i < edge.pts.length - 1; i++) {
      const [ra, ca] = edge.pts[i];
      const [rb, cb] = edge.pts[i + 1];
      const ta = [x0 + ca * spacing, h(ra, ca) - baseElevation, z0 + ra * spacing];
      const tb = [x0 + cb * spacing, h(rb, cb) - baseElevation, z0 + rb * spacing];
      const ba = [ta[0], 0, ta[2]];
      const bb = [tb[0], 0, tb[2]];
      wallPos.push(...ta, ...tb, ...ba, ...ba, ...tb, ...bb);
      for (let n = 0; n < 6; n++) wallNorm.push(...edge.normal);
    }
  }
  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallPos, 3));
  wallGeo.setAttribute('normal', new THREE.Float32BufferAttribute(wallNorm, 3));
  const wallMat = createWallMaterial({ baseElevation });
  const walls = new THREE.Mesh(wallGeo, wallMat.material);
  walls.name = 'terrain-walls';
  walls.castShadow = true;
  walls.receiveShadow = true;

  const group = new THREE.Group();
  group.name = 'diorama';
  group.add(surface, walls);

  return {
    group,
    surface,
    terrainMaterial: terrainMat,
    wallMaterial: wallMat,
    setExaggeration(value) {
      group.scale.y = value;
    },
  };
}

/** Separable 5-tap Gaussian blur ([1 4 6 4 1] / 16) of a grid read through sampler `h(r, c)`. */
function smoothGrid(rows, cols, h) {
  const k = [1, 4, 6, 4, 1];
  const tmp = new Float32Array(rows * cols);
  const out = new Float32Array(rows * cols);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let sum = 0;
      for (let i = -2; i <= 2; i++) sum += k[i + 2] * h(r, c + i);
      tmp[r * cols + c] = sum / 16;
    }
  }
  const t = (r, c) => tmp[Math.min(rows - 1, Math.max(0, r)) * cols + c];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let sum = 0;
      for (let i = -2; i <= 2; i++) sum += k[i + 2] * t(r + i, c);
      out[r * cols + c] = sum / 16;
    }
  }
  return out;
}
