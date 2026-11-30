#!/usr/bin/env node
/**
 * Build the terrain heightmap used by the app.
 *
 * Source: Copernicus GLO-30 DEM (30 m, 1 arc-second), public AWS bucket.
 *   © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018,
 *   provided under COPERNICUS by the European Union and ESA; all rights reserved.
 *
 * Steps:
 *   1. Download the 1°x1° tiles covering the bounding box (cached in tools/.cache).
 *   2. Merge them into one lat/lon raster around the bbox.
 *   3. Resample (bicubic) onto a regular grid in a local metric projection
 *      (x = metres east, z = metres south of the bbox centre).
 *   4. Write public/data/terrain/heights.bin (Uint16, 0.1 m steps above `encodeBase`)
 *      and public/data/terrain/terrain.json (metadata).
 *
 * Usage: npm run build:terrain
 */
import { mkdir, writeFile, readFile, access, stat } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fromFile } from 'geotiff';
import { fetch, EnvHttpProxyAgent } from 'undici';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE_DIR = path.join(ROOT, 'tools', '.cache');
const OUT_DIR = path.join(ROOT, 'public', 'data', 'terrain');

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------
const BBOX = { latMin: 27.93, latMax: 28.06, lonMin: 86.8, lonMax: 86.99 };
const COLS = 1024; // output grid width (east-west samples)

// Summits used to calibrate the DEM, shared with the app's peak labels.
// Heights are published values (Everest per the 2020 China–Nepal survey: 8,848.86 m).
const CHECKPOINTS = JSON.parse(await readFile(path.join(ROOT, 'public', 'data', 'peaks.json'), 'utf8')).map((p) => ({
  name: p.name,
  lat: p.lat,
  lon: p.lon,
  published: p.altitude,
}));

const TILE_URL = (latDeg, lonDeg) => {
  const id = `Copernicus_DSM_COG_10_N${String(latDeg).padStart(2, '0')}_00_E${String(lonDeg).padStart(3, '0')}_00_DEM`;
  return { id, url: `https://copernicus-dem-30m.s3.amazonaws.com/${id}/${id}.tif` };
};

// ---------------------------------------------------------------------------
// Geodesy helpers (local equirectangular projection around the bbox centre)
// ---------------------------------------------------------------------------
const toRad = (d) => (d * Math.PI) / 180;
export function metresPerDegree(latDeg) {
  const p = toRad(latDeg);
  return {
    lat: 111132.954 - 559.822 * Math.cos(2 * p) + 1.175 * Math.cos(4 * p),
    lon: 111412.84 * Math.cos(p) - 93.5 * Math.cos(3 * p) + 0.118 * Math.cos(5 * p),
  };
}

// ---------------------------------------------------------------------------
// Download
// ---------------------------------------------------------------------------
const dispatcher = process.env.HTTPS_PROXY || process.env.https_proxy ? new EnvHttpProxyAgent() : undefined;

async function exists(file) {
  try {
    await access(file);
    return (await stat(file)).size > 0;
  } catch {
    return false;
  }
}

async function download(url, dest) {
  if (await exists(dest)) return;
  process.stdout.write(`  downloading ${path.basename(dest)} … `);
  const res = await fetch(url, { dispatcher });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const tmp = `${dest}.part`;
  await pipeline(Readable.fromWeb(res.body), createWriteStream(tmp));
  const { rename } = await import('node:fs/promises');
  await rename(tmp, dest);
  console.log('done');
}

// ---------------------------------------------------------------------------
// Tile reading
// ---------------------------------------------------------------------------
async function loadTile(latDeg, lonDeg) {
  const { id, url } = TILE_URL(latDeg, lonDeg);
  const file = path.join(CACHE_DIR, `${id}.tif`);
  await download(url, file);
  const tiff = await fromFile(file);
  const image = await tiff.getImage();
  const [originX, originY] = image.getOrigin();
  const [resX, resY] = image.getResolution();
  const width = image.getWidth();
  const height = image.getHeight();

  // Read only the window we need (bbox + margin) to keep memory low.
  const margin = 0.01;
  const colOf = (lon) => (lon - originX) / resX;
  const rowOf = (lat) => (lat - originY) / resY;
  const c0 = Math.max(0, Math.floor(colOf(BBOX.lonMin - margin)));
  const c1 = Math.min(width, Math.ceil(colOf(BBOX.lonMax + margin)));
  const r0 = Math.max(0, Math.floor(rowOf(Math.min(BBOX.latMax + margin, latDeg + 1))));
  const r1 = Math.min(height, Math.ceil(rowOf(Math.max(BBOX.latMin - margin, latDeg))));
  if (c1 <= c0 || r1 <= r0) return null;
  const [data] = await image.readRasters({ window: [c0, r0, c1, r1] });
  return {
    id,
    latDeg,
    data,
    w: c1 - c0,
    h: r1 - r0,
    // geographic coordinate of the top-left corner of the window (pixel-is-area)
    lon0: originX + c0 * resX,
    lat0: originY + r0 * resY,
    resX,
    resY,
  };
}

/** Nearest-pixel lookup across the loaded tiles. */
function makeSampler(tiles) {
  return (lat, lon) => {
    for (const t of tiles) {
      const c = Math.floor((lon - t.lon0) / t.resX);
      const r = Math.floor((lat - t.lat0) / t.resY);
      if (c >= 0 && c < t.w && r >= 0 && r < t.h) return t.data[r * t.w + c];
    }
    return NaN;
  };
}

// ---------------------------------------------------------------------------
// Resampling
// ---------------------------------------------------------------------------
function cubic(p0, p1, p2, p3, t) {
  // Catmull-Rom spline
  return (
    p1 +
    0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)))
  );
}

async function main() {
  await mkdir(CACHE_DIR, { recursive: true });
  await mkdir(OUT_DIR, { recursive: true });

  console.log('Loading Copernicus GLO-30 tiles…');
  const tiles = [];
  for (let lat = Math.floor(BBOX.latMin); lat <= Math.floor(BBOX.latMax); lat++) {
    for (let lon = Math.floor(BBOX.lonMin); lon <= Math.floor(BBOX.lonMax); lon++) {
      const t = await loadTile(lat, lon);
      if (t) tiles.push(t);
    }
  }
  const sampleNearest = makeSampler(tiles);
  const res = Math.abs(tiles[0].resX); // degrees per source pixel (1 arc-second)

  // Merge onto one regular lat/lon raster aligned with the source pixel centres.
  const margin = 4 * res;
  const mLon0 = Math.floor((BBOX.lonMin - margin - tiles[0].lon0) / res) * res + tiles[0].lon0 + res / 2;
  const mLat0 = tiles[0].lat0 - Math.floor((tiles[0].lat0 - (BBOX.latMax + margin)) / res) * res - res / 2;
  const mW = Math.ceil((BBOX.lonMax + margin - mLon0) / res) + 1;
  const mH = Math.ceil((mLat0 - (BBOX.latMin - margin)) / res) + 1;
  const merged = new Float32Array(mW * mH);
  for (let r = 0; r < mH; r++) {
    for (let c = 0; c < mW; c++) {
      merged[r * mW + c] = sampleNearest(mLat0 - r * res, mLon0 + c * res);
    }
  }
  const at = (r, c) => {
    r = Math.min(mH - 1, Math.max(0, r));
    c = Math.min(mW - 1, Math.max(0, c));
    return merged[r * mW + c];
  };
  const bicubic = (lat, lon) => {
    const fc = (lon - mLon0) / res;
    const fr = (mLat0 - lat) / res;
    const c = Math.floor(fc);
    const r = Math.floor(fr);
    const tx = fc - c;
    const ty = fr - r;
    const rows = [];
    for (let j = -1; j <= 2; j++) {
      rows.push(cubic(at(r + j, c - 1), at(r + j, c), at(r + j, c + 1), at(r + j, c + 2), tx));
    }
    return cubic(rows[0], rows[1], rows[2], rows[3], ty);
  };

  // Output grid in local metres.
  const centre = { lat: (BBOX.latMin + BBOX.latMax) / 2, lon: (BBOX.lonMin + BBOX.lonMax) / 2 };
  const mpd = metresPerDegree(centre.lat);
  const widthM = (BBOX.lonMax - BBOX.lonMin) * mpd.lon;
  const depthM = (BBOX.latMax - BBOX.latMin) * mpd.lat;
  const spacing = widthM / (COLS - 1);
  const ROWS = Math.round(depthM / spacing) + 1;
  const depthAdj = (ROWS - 1) * spacing; // keep square cells; trim/extend lat slightly

  console.log(`Resampling to ${COLS} x ${ROWS} grid, ${spacing.toFixed(2)} m spacing…`);
  const heights = new Float32Array(COLS * ROWS);
  let minH = Infinity;
  let maxH = -Infinity;
  let maxAt = null;
  for (let r = 0; r < ROWS; r++) {
    const z = -depthAdj / 2 + r * spacing; // metres south of centre
    const lat = centre.lat - z / mpd.lat;
    for (let c = 0; c < COLS; c++) {
      const x = -widthM / 2 + c * spacing; // metres east of centre
      const lon = centre.lon + x / mpd.lon;
      const h = bicubic(lat, lon);
      heights[r * COLS + c] = h;
      if (h < minH) minH = h;
      if (h > maxH) {
        maxH = h;
        maxAt = { lat, lon };
      }
    }
  }
  if (!Number.isFinite(minH)) throw new Error('No elevation data sampled');

  // -------------------------------------------------------------------------
  // Summit calibration. 30 m DEMs round off sharp Himalayan summits (Copernicus
  // reads Everest ~110 m low). For each checkpoint we find the DEM's local peak
  // and add a smooth correction that is full strength at the peak and fades out
  // with distance (Gaussian, radius R) and with height below the peak, so
  // valleys, cols and lower slopes are unchanged.
  // -------------------------------------------------------------------------
  const R = 700; // metres
  const DROP = 700; // correction fades to zero this far below the peak
  const smooth = (e0, e1, x) => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  const gridPos = (lat, lon) => ({
    c: ((lon - centre.lon) * mpd.lon + widthM / 2) / spacing,
    r: ((centre.lat - lat) * mpd.lat + depthAdj / 2) / spacing,
  });
  const original = heights.slice();
  const calibration = [];
  for (const p of CHECKPOINTS) {
    const g = gridPos(p.lat, p.lon);
    const rad = Math.ceil(250 / spacing);
    let best = { h: -Infinity, r: 0, c: 0 };
    for (let r = Math.round(g.r) - rad; r <= Math.round(g.r) + rad; r++) {
      for (let c = Math.round(g.c) - rad; c <= Math.round(g.c) + rad; c++) {
        if (r < 0 || c < 0 || r >= ROWS || c >= COLS) continue;
        const h = original[r * COLS + c];
        if (h > best.h) best = { h, r, c };
      }
    }
    const diff = p.published - best.h;
    calibration.push({ name: p.name, demPeak: +best.h.toFixed(1), published: p.published, correction: +diff.toFixed(1) });
    if (diff <= 0) continue;
    const span = Math.ceil((2.5 * R) / spacing);
    for (let r = best.r - span; r <= best.r + span; r++) {
      for (let c = best.c - span; c <= best.c + span; c++) {
        if (r < 0 || c < 0 || r >= ROWS || c >= COLS) continue;
        const d = Math.hypot(r - best.r, c - best.c) * spacing;
        const i = r * COLS + c;
        const w = Math.exp(-((d / R) ** 2)) * smooth(best.h - DROP, best.h, original[i]);
        heights[i] += diff * w;
      }
    }
  }
  minH = Infinity;
  maxH = -Infinity;
  for (let i = 0; i < heights.length; i++) {
    if (heights[i] < minH) minH = heights[i];
    if (heights[i] > maxH) {
      maxH = heights[i];
      maxAt = { lat: centre.lat - (-depthAdj / 2 + Math.floor(i / COLS) * spacing) / mpd.lat, lon: centre.lon + (-widthM / 2 + (i % COLS) * spacing) / mpd.lon };
    }
  }

  // Encode as Uint16, 0.1 m precision above encodeBase.
  const encodeBase = Math.floor(minH / 100) * 100 - 100;
  const scale = 10;
  if ((maxH - encodeBase) * scale > 65535) throw new Error('Elevation range too large for Uint16 encoding');
  const encoded = new Uint16Array(COLS * ROWS);
  for (let i = 0; i < heights.length; i++) encoded[i] = Math.round((heights[i] - encodeBase) * scale);

  await writeFile(path.join(OUT_DIR, 'heights.bin'), Buffer.from(encoded.buffer));

  const meta = {
    source: 'Copernicus GLO-30 DEM',
    attribution:
      '© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA',
    tiles: tiles.map((t) => t.id),
    bbox: { ...BBOX, latMin: centre.lat - depthAdj / 2 / mpd.lat, latMax: centre.lat + depthAdj / 2 / mpd.lat },
    centre,
    metresPerDegree: mpd,
    cols: COLS,
    rows: ROWS,
    spacing,
    width: widthM,
    depth: depthAdj,
    minElevation: minH,
    maxElevation: maxH,
    calibration: { method: 'Gaussian summit correction to published heights', radius: R, fadeBelowPeak: DROP, points: calibration },
    encoding: { type: 'uint16', base: encodeBase, scale, byteOrder: 'little-endian', layout: 'row-major, north to south, west to east' },
  };
  await writeFile(path.join(OUT_DIR, 'terrain.json'), JSON.stringify(meta, null, 2) + '\n');

  console.log(`\nElevation range ${minH.toFixed(0)}–${maxH.toFixed(0)} m (max at ${maxAt.lat.toFixed(5)}, ${maxAt.lon.toFixed(5)})`);
  console.log('Summit calibration (DEM peak → published):');
  for (const c of calibration) {
    console.log(`  ${c.name.padEnd(18)} ${String(Math.round(c.demPeak)).padStart(5)} m → ${c.published} m  (${c.correction >= 0 ? '+' : ''}${Math.round(c.correction)} m)`);
  }
  console.log(`\nWrote ${path.relative(ROOT, OUT_DIR)}/heights.bin (${(encoded.byteLength / 1024 / 1024).toFixed(2)} MB) and terrain.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
