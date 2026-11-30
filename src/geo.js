/**
 * Geography helpers: loading the terrain grid and converting between
 * geographic coordinates (lat/lon/elevation in metres) and scene space.
 *
 * Scene space (before vertical exaggeration):
 *   x = metres east of the terrain centre
 *   z = metres south of the terrain centre (so north is -z)
 *   y = elevation − base elevation
 */

export async function loadTerrain(baseUrl) {
  const [meta, buffer] = await Promise.all([
    fetch(`${baseUrl}data/terrain/terrain.json`).then(ok).then((r) => r.json()),
    fetch(`${baseUrl}data/terrain/heights.bin`).then(ok).then((r) => r.arrayBuffer()),
  ]);
  const { base, scale } = meta.encoding;
  const raw = new Uint16Array(buffer);
  if (raw.length !== meta.cols * meta.rows) throw new Error('Terrain grid size mismatch');
  const heights = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) heights[i] = raw[i] / scale + base;
  return { meta, heights };
}

function ok(res) {
  if (!res.ok) throw new Error(`Failed to load ${res.url} (${res.status})`);
  return res;
}

export function createGeo(meta, heights) {
  const { cols, rows, spacing, width, depth, centre, metresPerDegree: mpd } = meta;
  // Diorama floor sits a little below the lowest point of the terrain.
  const baseElevation = Math.floor(meta.minElevation / 100) * 100 - 400;

  const toLocal = (lat, lon) => ({
    x: (lon - centre.lon) * mpd.lon,
    z: (centre.lat - lat) * mpd.lat,
  });

  const toLatLon = (x, z) => ({
    lat: centre.lat - z / mpd.lat,
    lon: centre.lon + x / mpd.lon,
  });

  /** Bilinear elevation (metres) at local x/z. */
  const elevationAt = (x, z) => {
    const fc = Math.min(cols - 1, Math.max(0, (x + width / 2) / spacing));
    const fr = Math.min(rows - 1, Math.max(0, (z + depth / 2) / spacing));
    const c0 = Math.floor(fc);
    const r0 = Math.floor(fr);
    const c1 = Math.min(cols - 1, c0 + 1);
    const r1 = Math.min(rows - 1, r0 + 1);
    const tx = fc - c0;
    const tz = fr - r0;
    const h00 = heights[r0 * cols + c0];
    const h10 = heights[r0 * cols + c1];
    const h01 = heights[r1 * cols + c0];
    const h11 = heights[r1 * cols + c1];
    return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
  };

  /** Highest grid point within `radius` metres of x/z (snaps labels onto summits). */
  const peakNear = (x, z, radius = 250) => {
    const rc = Math.round((x + width / 2) / spacing);
    const rr = Math.round((z + depth / 2) / spacing);
    const n = Math.ceil(radius / spacing);
    let best = { x, z, elevation: elevationAt(x, z) };
    for (let r = rr - n; r <= rr + n; r++) {
      for (let c = rc - n; c <= rc + n; c++) {
        if (r < 0 || c < 0 || r >= rows || c >= cols) continue;
        const h = heights[r * cols + c];
        if (h > best.elevation) best = { x: c * spacing - width / 2, z: r * spacing - depth / 2, elevation: h };
      }
    }
    return best;
  };

  return { meta, heights, baseElevation, toLocal, toLatLon, elevationAt, peakNear };
}
