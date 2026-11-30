# Everest 1996

An interactive 3D learning tool about the May 1996 Everest disaster. It shows the South Col route, the camps, the Adventure Consultants and Mountain Madness teams, and the people involved, on a stylized relief model built from real elevation data.

See [PLAN.md](PLAN.md) for the full development plan.

## Status

**Phase 1 (scaffold and terrain): done**
- 3D diorama of the Everest massif from the Copernicus GLO-30 DEM. You can rotate, zoom and pan it.
- Stylized terrain shader: snow and rock by slope, curvature and elevation; 100 m contours; death-zone band above 8,000 m.
- Three map styles to compare (Relief, Alpine, Twilight), a vertical exaggeration slider, peak labels and a compass.
- Responsive layout. On phones the settings panel collapses.

**Next:** Phase 0 research (cast, timeline, sources) and Phase 2 geography (camps, route, labels, altitude readout).

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
npm run preview    # serve dist/ locally
```

The terrain files in `public/data/terrain/` are committed, so you only need to regenerate them if the bounding box or resolution changes:

```bash
npm run build:terrain
```

This downloads two Copernicus GLO-30 tiles (about 80 MB, cached in `tools/.cache/`). It then resamples them to a 1024 × 790 grid at about 18 m spacing and writes `heights.bin` and `terrain.json`.

### Summit calibration

30 m elevation models round off sharp Himalayan summits. Copernicus reads Everest at 8,738 m, about 110 m low. The build script finds each summit listed in `public/data/peaks.json` and adds a smooth correction up to its published height. The correction fades out within about 700 m horizontally and 700 m below the peak, so valleys, cols and the route below stay as measured. The corrections applied are recorded in `terrain.json`.

## Project layout

```
index.html              app shell
src/main.js             bootstraps renderer, scene, state and UI
src/geo.js              terrain loading, lat/lon ↔ scene coordinates, elevation sampling
src/mapStyles.js        map style presets (terrain palette, lighting)
src/scene/              terrain mesh + shader, lights, camera rig, labels
src/ui/                 UI panels
src/styles/             SCSS (tokens, layout, panels, labels)
public/data/            terrain grid, peaks
tools/build-terrain.mjs DEM download + processing
```

## Deploy

`.github/workflows/deploy.yml` builds the site and publishes it to GitHub Pages on every push to `main` or the development branch. The build uses a relative base path, so it also works from any static host. You can upload the `dist/` folder as-is.

## Credits

- Terrain: Copernicus GLO-30 DEM © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under COPERNICUS by the European Union and ESA.
- Built with [three.js](https://threejs.org) and [camera-controls](https://github.com/yomotsu/camera-controls).
