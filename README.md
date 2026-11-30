# Everest 1996

An interactive 3D learning tool about the May 1996 Everest disaster. It shows the South Col route, the camps, the Adventure Consultants and Mountain Madness teams, and the people involved, on a stylized relief model built from real elevation data.

See [PLAN.md](PLAN.md) for the full development plan.

## Status

**Phase 0 (research): draft done. Please review [research/fact-sheet.md](research/fact-sheet.md).**
- Cast of 48 people across Adventure Consultants, Mountain Madness and other expeditions, with roles, ages, summit and turnaround times, outcomes and short bios.
- 44 events in 13 chapters, with times (Nepal time), places, sources and "accounts differ" notes.
- 21 camps, landmarks and event sites, each with every published altitude and how its position was found.
- Items to verify are flagged. The books behind the Wikipedia sources are still to be checked (Phase 8).

**Phase 1 (scaffold and terrain): done.** Relief diorama from Copernicus GLO-30, a stylized shader, three map styles and camera controls.

**Phase 2 (geography): done.**
- The South Col route is draped on the terrain, with a faint dashed line where ridges hide it, and distance along the route recorded for later climber animation.
- Labels for peaks, camps and landmarks hide when the mountain blocks them and declutter by priority.
- Camps and landmarks are clickable. The camera flies to a clear view and a card shows the documented altitude, every published figure and how the position was found.
- The elevation readout under the cursor, a metres/feet toggle and a route toggle.
- Authoring mode (`?author=1`): click the terrain to capture coordinates or trace a polyline as JSON.

**Phase 3 (climber movements data): draft done.** `public/data/tracks.json` has keyframes for 35 people. Each keyframe gives a time (Nepal time) and a position: a camp or landmark, a fraction of the way between two route waypoints, or a free lat/lon. It also gives a confidence level: *documented*, *estimated* or *reconstructed*. Times between documented points are interpolated.

**Phase 4 (paths and timeline): done.**
- Climber paths are drawn in team colours and revealed as time passes. Solid lines mean climbing, dashed mean descending, and dotted mean a reconstructed position. Paths more than 18 hours old fade.
- Between route positions, climbers follow the route rather than cutting through the mountain.
- Markers use team shapes (AC circle, MM diamond, other square). Markers that overlap on screen merge into a count badge per team. A climber who has died is shown with a hollow memorial ring.
- The timeline has play/pause and speed. Its warped time axis gives summit night most of the width. It shows day labels, event ticks and a caption for the latest event.
- Clicking a climber focuses on them: their path is highlighted, a faint preview shows their whole route, and a card gives their bio and where they are at the current time.
- Clicking an event tick or the caption opens the event, with the people involved and any "where accounts differ" notes.

**Time of day and weather.**
- *Auto* map style (the default) follows the story clock: Relief by day, Twilight at night, blended through dawn and dusk. The sunlight comes from the real sun position over Everest for the time shown (sunrise about 05:15, sunset about 18:35 Nepal time on 10 May 1996).
- *Storm effects* follow `public/data/weather.json`, a sourced intensity curve: snow begins at 15:00 on 10 May, cloud covers the summit at 16:00, full blizzard at 18:00, a brief clearing near midnight, the storm through 11 May, and clearing on 12 May. The effects are wind-driven snow, a cloud cap streaming over the summit, overcast light with softer shadows, a whiteout haze and a grey sky. A chip on the timeline shows the current weather.
- Weather effects can be switched off in the view settings. Animation pauses for visitors who prefer reduced motion.

**Next:** Phase 5 (3D event hotspots and the full info panel), then Phase 6 (team menus).

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
npm run preview    # serve dist/ locally
npm run validate   # check the content data in public/data/
```

Open the app with `?author=1` to use the authoring tools.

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
src/units.js            metres / feet formatting
src/time.js             Nepal-time formatting
src/tracks.js           keyframes → time-stamped paths along the route
src/sky.js              sun position, daylight and storm intensity over time
src/scene/              terrain, lights, camera rig, route, map labels, picking (BVH),
                        climber paths, climber markers, weather effects
src/ui/                 settings, elevation readout, info card, timeline
src/author/             authoring mode (?author=1)
src/styles/             SCSS (tokens, layout, panels, labels, readout, place card)
public/data/            terrain grid + content data:
  teams.json, climbers.json, events.json, chapters.json,
  landmarks.json, route.json, peaks.json, sources.json, tracks.json, weather.json
research/fact-sheet.md  Phase 0 research summary for review
tools/build-terrain.mjs DEM download + processing
tools/validate-data.mjs checks references between the data files
```

## Deploy

`.github/workflows/deploy.yml` builds the site and publishes it to GitHub Pages on every push to `main`. Development happens on a separate branch and is merged to `main` to deploy. The build uses a relative base path, so it also works from any static host. You can upload the `dist/` folder as-is.

## Credits

- Terrain: Copernicus GLO-30 DEM © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under COPERNICUS by the European Union and ESA.
- Built with [three.js](https://threejs.org) and [camera-controls](https://github.com/yomotsu/camera-controls).
