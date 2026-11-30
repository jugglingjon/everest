# Everest 1996: Interactive 3D Learning Tool — Development Plan

An interactive web experience that teaches the events of the May 1996 Everest disaster. It shows a stylized 3D Everest massif built from real elevation data, the paths each climber took (color-coded by team and divided into notable events), clickable hotspots with the story at each point, labeled camps and altitudes, and team rosters with short bios and a "focus on this climber" mode.

---

## 1. Goals and non-goals

**Goals**
- A rotatable, zoomable 3D mountain that is geographically faithful (real DEM, real lat/lon for camps) but stylized to look good.
- Camps and landmarks labeled with altitude. Altitude cues throughout: contours, a "death zone" band above 8,000 m, and an elevation readout under the cursor.
- Each climber's path drawn in their team color: **Adventure Consultants** in blue, **Mountain Madness** in orange, and other key people in neutral grey.
- Paths divided into **chapters/events** on a timeline that you can play, scrub, or step through.
- **Hotspots** placed in 3D. Clicking one opens a panel with what happened, when, at what altitude, who was involved, and the sources.
- A **team menu** listing each team's roster. Clicking a name flies the camera to that person, highlights their path, dims everyone else, and opens a short bio.
- Honest about uncertainty. Positions and times come from survivor accounts that sometimes conflict, and the UI should show that.

**Non-goals (v1)**
- Photoreal satellite imagery. It brings licensing problems and doesn't match the stylized look.
- Full coverage of every 1996 expedition. Others appear only where they intersect the story (see open questions).
- A backend. The app is a fully static site.

---

## 2. Tech stack (recommended)

| Concern | Choice | Why |
|---|---|---|
| Build | **Vite** + npm | Fast dev server, native ES modules, built-in **SCSS** support, static `dist/` output |
| Language | Vanilla **JS (ES modules)** | No framework needed; keeps it close to your HTML/CSS/SCSS/JS workflow |
| 3D | **Three.js** (pinned version) | Standard WebGL library with a large ecosystem |
| Camera | **camera-controls** (yomotsu) | Smooth fly-to / orbit / dolly with constraints. Better than OrbitControls + manual tweens for "focus on climber" |
| Labels & hotspots | **CSS2DRenderer** (HTML elements anchored to 3D points) | Labels are real DOM, styled in SCSS, focusable `<button>`s that work for accessibility |
| Path lines | `Line2` / `LineMaterial` (three/examples) | Thick, dashed, per-segment-colored lines |
| Picking | **three-mesh-bvh** | Fast raycasts against a ~1M-triangle terrain for hover elevation and authoring clicks |
| Styles | **SCSS** with design tokens (`_tokens.scss`), light/dark-aware UI chrome | Your stack |
| Data | Static **JSON** files in `public/data/` | Easy to edit and review; a validation script catches broken references |
| Tooling | Node scripts in `tools/` (`geotiff` for DEM processing) | Terrain is preprocessed once, not at runtime |
| Tests | Data validator + **Playwright** smoke/screenshot tests | Catches broken content and visual regressions |
| Hosting | Any static host (GitHub Pages, Netlify, or your PHP host — just upload `dist/`) | No server code needed |

---

## 3. Terrain pipeline (the foundation)

The **geography has to be real** so that every camp and path point can be placed with actual lat/lon/elevation. That is what makes it work as a learning tool. I checked that the data sources below can be reached from this environment.

1. **Source DEM:** **Copernicus GLO‑30** (30 m, free, attribution required), read from the public AWS bucket.
   - Fallback: AWS Terrain Tiles (Terrarium). A sample decode showed those tiles are smoothed here. The summit reads about **8,751 m** against the real 8,848 m, so Copernicus is preferred.
2. **Bounding box:** about 27.94–28.06 °N, 86.80–86.98 °E (roughly 18 × 13 km). This covers Base Camp, Khumbu Icefall, Western Cwm, Lhotse, Nuptse, Pumori, the South Col, and the summit, and reaches the North Col/NE ridge for the north-side events. The box is configurable.
3. **`tools/build-terrain.mjs`**
   - Download the tile, crop to the bbox, and resample to a 1024×~768 grid (bicubic).
   - Project to a local metric frame (east/north in meters from a center point, with elevation as Y).
   - Write `public/data/terrain/heights.bin` (Uint16, quantized to 0.1 m with an offset, about 1.5 MB before gzip) and `terrain.json` (bbox, grid size, min/max, projection origin).
   - Print the DEM elevation at known points (summit, South Col, Base Camp) as a sanity report.
4. **Runtime mesh:** Build a `PlaneGeometry` from the height grid with vertex normals and a BVH. Use a 512-grid level on mobile.
5. **Vertical exaggeration** slider from 1.0× to 1.5×, default about 1.15×, so the relief reads well. Paths and labels scale with it.

**Known limitation:** A 30 m DEM softens knife-edge ridges such as the Hillary Step, and the summit may read slightly low. Labels show the **documented altitudes from the literature**, markers sit on the DEM surface, and the credits page notes the difference.

---

## 4. Visual style

A "modern topographic relief map" look, done in a custom terrain shader rather than imagery:

- **Snow and rock by slope and elevation:** Snow collects on gentle, high slopes. Steep faces show warm grey-brown rock. Glaciers get a cool blue-white tint.
- **Contour lines** every 100 m, with a heavier line every 500 m, drawn in the shader using `fwidth` for crisp anti-aliasing. Selected contours get altitude labels.
- **Death zone band:** an optional subtle tint above 8,000 m, labeled.
- Soft hillshade from a low sun, gentle ambient occlusion, atmospheric fog, and a gradient sky.
- **Time-of-day lighting tied to the timeline** (polish phase): night for the summit-night departure, dawn at the Balcony, the storm rolling in during the afternoon of May 10 (fog density, falling snow particles, dimmed light).
- UI chrome is clean and modern, so the mountain stays the hero.

**Team colors** (a color-blind-safe pair, always paired with a shape so color is never the only cue):
- Adventure Consultants: **blue** `#2F6FDE`, circle markers
- Mountain Madness: **orange** `#E8772E`, diamond markers
- Other expeditions / key figures: **slate grey** `#7A8594`, square markers

**Path line styles:**
- Ascending: solid. Descending: dashed.
- Reconstructed/uncertain position: dotted, at lower opacity.
- Last known position of a climber who died: a small, respectful hollow memorial marker. No graphic iconography.

---

## 5. Geography and labels

**Landmarks** (each label shows name and altitude, with a meters/feet toggle because 1996 accounts mostly use feet):

| Landmark | Approx. altitude |
|---|---|
| Base Camp (Khumbu Glacier) | ~5,364 m / 17,600 ft |
| Khumbu Icefall | ~5,500–5,900 m |
| Camp I (top of Icefall) | ~6,065 m / 19,900 ft |
| Camp II (Western Cwm, "Advanced Base Camp") | ~6,400–6,500 m / 21,300 ft |
| Camp III (Lhotse Face) | ~7,300 m / 24,000 ft |
| Yellow Band / Geneva Spur | ~7,600–7,900 m |
| Camp IV (South Col) | ~7,920 m / 26,000 ft |
| The Balcony | ~8,400 m / 27,600 ft |
| South Summit | ~8,750 m / 28,700 ft |
| Hillary Step | ~8,790 m |
| Summit | 8,848 m / 29,028 ft (1996 figure; resurveyed in 2020 to 8,848.86 m) |

**Context peaks and features:** Lhotse, Nuptse, Pumori, Changtse, Western Cwm, Kangshung Face, North Col.

All altitudes and coordinates are **verified in Phase 0** against at least two sources and stored with source IDs.

**Label behavior:**
- Labels declutter by zoom level (major camps always shown, minor features only up close).
- Labels hide when the mountain blocks them (raycast occlusion check).
- Labels stay a readable size at any distance.

**Authoring mode (`?author=1`):** Click the terrain to copy `{lat, lon, elev}` to the clipboard. Draw a polyline by clicking and export it as JSON. This is how the route, camps, and off-route positions get digitized accurately against the real terrain.

---

## 6. Data model

Content lives in versioned JSON in `public/data/`. A `tools/validate-data.mjs` script checks that every referenced ID exists, keyframes are in time order, every event has at least one source, and so on.

### `teams.json`
```json
[{ "id": "adventure-consultants", "name": "Adventure Consultants", "leader": "rob-hall",
   "color": "#2F6FDE", "shape": "circle", "blurb": "New Zealand–based guiding company…" }]
```

### `climbers.json`
```json
{
  "id": "rob-hall",
  "name": "Rob Hall",
  "team": "adventure-consultants",
  "role": "Expedition leader / guide",
  "nationality": "New Zealand",
  "ageIn1996": 35,
  "summitedMay10": true,
  "outcome": "died",
  "bio": "Short 2–4 sentence bio, written in our own words.",
  "avatar": null,
  "sources": ["krakauer-1997", "boukreev-1997"]
}
```

### `route.json` — the South Col route as a dense, terrain-draped polyline
```json
{
  "id": "south-col-route",
  "points": [[27.9960, 86.8530], "…"],
  "waypoints": [
    { "id": "base-camp", "name": "Base Camp", "chainage": 0, "documentedAlt": 5364 },
    { "id": "balcony", "name": "The Balcony", "chainage": 11850, "documentedAlt": 8400 }
  ]
}
```
"Chainage" is the distance along the route. This matters: climbers move **along the route** between keyframes. If they were interpolated in straight lines, the paths between camps would cut through the mountain.

### `tracks.json` — per-climber keyframes
```json
{
  "climber": "beck-weathers",
  "keyframes": [
    { "t": "1996-05-09T23:30+05:45", "at": "camp-4",  "conf": "documented" },
    { "t": "1996-05-10T05:30+05:45", "at": "balcony", "conf": "documented", "event": "weathers-waits" },
    { "t": "1996-05-10T19:30+05:45", "path": "south-col-huddle", "conf": "reconstructed" }
  ]
}
```
- `at` is a route waypoint ID or a chainage. `path` is a named off-route polyline, for example the South Col wanderings in the storm or Boukreev's rescue trips.
- `conf` takes `documented`, `estimated`, or `reconstructed` and drives the line style.
- All times are **Nepal time (UTC+5:45)**.

### `events.json` — hotspots and story beats
```json
{
  "id": "balcony-bottleneck",
  "chapter": "summit-day",
  "time": "1996-05-10T05:30+05:45",
  "title": "Bottleneck at the Balcony",
  "location": { "waypoint": "balcony" },
  "climbers": ["jon-krakauer", "andy-harris", "beck-weathers"],
  "summary": "One-line teaser shown on hover.",
  "body": "Longer narrative (Markdown-lite).",
  "accountsDiffer": [{ "source": "boukreev-1997", "note": "…" }],
  "sources": ["krakauer-1997"],
  "camera": { "target": "balcony", "distance": 1400, "azimuth": 210, "polar": 62 }
}
```

### `chapters.json`, `sources.json`
- `chapters.json`: chapter list, time ranges, camera presets, and environment state (night, dawn, storm).
- `sources.json`: full citations, shown in the panel and on the credits page.

---

## 7. Story structure (chapters)

The animated timeline is detailed for **May 9 evening → May 13**. Earlier weeks are condensed summary chapters.

| # | Chapter | When | Key hotspots (examples) |
|---|---|---|---|
| 0 | Prologue: the 1996 season and commercial guiding | Mar–Apr | Base Camp; acclimatization rotations; Ngawang Topche's HAPE; Dale Kruse's illness |
| 1 | The summit push | May 6–9 | Departure from Base Camp; Camp II; Chen Yu-Nan's fatal fall at Camp III (May 9); arrival at the South Col in high winds |
| 2 | Midnight departure | May 9, ~23:30 | AC and MM leave Camp IV; several teams on the route at once |
| 3 | Delays | May 10, pre-dawn → late morning | Bottleneck at the Balcony; fixed ropes not in place; Beck Weathers' failing vision; AC clients turn back |
| 4 | The summit and the turnaround time | May 10, ~13:00 → ~16:00 | Boukreev reaches the summit first (~13:07); late summits by Fischer, Hall with Hansen, and Gau; the turnaround rule |
| 5 | The storm | May 10 afternoon/evening | Weather moves in; visibility collapses on the descent |
| 6 | Lost on the South Col | May 10 night | Beidleman's group huddles near the Kangshung Face; the break in the clouds |
| 7 | Boukreev's rescues | May 10–11 night | Repeated trips out to bring back Pittman, Fox, and Madsen |
| 8 | South Summit | May 10–11 | Hall stranded with Hansen; Harris climbs back up; Hall's final radio calls |
| 9 | Southeast Ridge | May 11 | Fischer and Gau found; Gau brought down; Boukreev's attempt to reach Fischer |
| 10 | The return of Beck Weathers | May 11 | Weathers, left for dead, walks into Camp IV |
| 11 | Descent and helicopter rescue | May 12–13 | Teams help survivors down; Lt. Col. Madan K.C.'s high-altitude helicopter evacuation from the Western Cwm |
| 12 | Epilogue and debate | After | North-side deaths (Indo-Tibetan Border Police team); weather research; the Krakauer–Boukreev disagreement; commercialization; lessons |

Times above are approximate and are **fact-checked in Phase 0**. Where sources disagree, the event gets an "Accounts differ" callout instead of a single asserted truth.

---

## 8. Cast (draft roster, verified in Phase 0)

**Adventure Consultants (blue)**
- Guides: Rob Hall (leader), Andy Harris, Mike Groom
- Clients: Doug Hansen, Yasuko Namba, Beck Weathers, Jon Krakauer, Frank Fischbeck, Lou Kasischke, Stuart Hutchison, John Taske
- Climbing Sherpas: Ang Dorje (sirdar), Lhakpa Chhiri, and others
- Base Camp: Helen Wilton (manager), Dr. Caroline Mackenzie

**Mountain Madness (orange)**
- Guides: Scott Fischer (leader), Anatoli Boukreev, Neal Beidleman
- Clients: Sandy Hill Pittman, Charlotte Fox, Tim Madsen, Lene Gammelgaard, Martin Adams, Klev Schoening, Dale Kruse, Pete Schoening
- Climbing Sherpas: Lopsang Jangbu (sirdar), Ngawang Topche, Tashi Tshering, Ngawang Dorje, and others
- Base Camp: Dr. Ingrid Hunt, Jane Bromet

**Other key figures (grey), proposed:** Makalu Gau and Chen Yu-Nan (Taiwanese expedition); David Breashears and Ed Viesturs (IMAX team, helped in the rescue); Lt. Col. Madan Khatri Chhetri (helicopter pilot); Todd Burleson and Pete Athans (helped with the descent).

**Each roster entry shows:**
- Name, role, nationality, and age in 1996
- Outcome badge: Summited / Turned back / Did not climb May 10 / Died
- Short bio and sources

**Track detail varies by person:** Climbers with well-documented movements get full tracks. Sherpas and others whose movements are less documented get partial tracks with `estimated` confidence rather than invented detail.

---

## 9. UI layout and interactions

```
┌──────────────┬──────────────────────────────────────────┬───────────────┐
│ TEAMS        │                                          │ INFO PANEL    │
│ ▸ Adventure  │                                          │ (event or     │
│   Consultants│            3D MOUNTAIN                   │  climber bio) │
│   • Rob Hall │      (labels, paths, hotspots)           │  title, time, │
│   • …        │                                          │  altitude,    │
│ ▸ Mountain   │   [legend]           [m/ft] [exagg] [⚙]  │  narrative,   │
│   Madness    │                                          │  people,      │
│ ▸ Others     │                                          │  sources      │
├──────────────┴──────────────────────────────────────────┴───────────────┤
│ ◀ ▶ ⏯  1×  |■ Ch0 ■ Ch1 ■ Ch2 ■■■ Ch3 ■■ Ch4 ■ … ●──hotspot ticks──|  │
│            May 10, 1996 · 14:32 NPT          ▲ elevation under cursor   │
└─────────────────────────────────────────────────────────────────────────┘
```

**Team menu**
- Accordion per team: team color, leader, short blurb.
- Roster grouped by role, with outcome badges. Filter by summited, turned back, or died.

**Click a name (focus mode)**
- The camera flies to the person's position at the current time (or the start of their track).
- Their path is highlighted and everyone else's fades to about 15% opacity.
- The bio opens in the info panel with "Key moments" (links to their events) and a **Follow** toggle that keeps the camera tracking them as the timeline plays.

**Hotspots**
- Pulsing markers in 3D, numbered by chapter, that appear when their chapter is in view.
- Hover shows the teaser. Click flies to the event's camera preset and opens the panel, with people listed as clickable chips.

**Timeline**
- Play/pause, speed control, and a scrubber with event ticks.
- Chapter steps with Previous/Next buttons. These act as a **guided "story mode"**: each chapter sets the camera, time, and environment.

**Other interactions**
- Elevation readout under the cursor.
- Units toggle (m/ft) and an exaggeration slider.
- Toggle layers: labels, contours, death-zone band, other teams.
- **Deep links:** `#climber=rob-hall&t=1996-05-10T14:00` restores the view, which is useful for sharing in a classroom.

**Responsive**
- On phones, the side panels become bottom sheets with tabs (Teams / Info / Timeline).
- Touch rotate, pinch zoom, and two-finger pan.

**Accessibility**
- All menus, hotspots, and timeline controls are reachable by keyboard.
- Visible focus states.
- `aria-live` announcements when the panel content changes.
- `prefers-reduced-motion` uses instant camera cuts instead of fly-tos.
- A **"Text timeline" view** lists all events without WebGL, which also serves as a fallback.

**Content note:** a brief intro screen says the tool covers real deaths, links to the credits/sources page, and uses a respectful tone. There are no sensational images.

---

## 10. Project structure

```
everest/
├─ index.html
├─ package.json            # vite, three, camera-controls, three-mesh-bvh, sass, geotiff (dev)
├─ vite.config.js
├─ src/
│  ├─ main.js              # bootstrap, load data, wire modules
│  ├─ state.js             # tiny store + pub/sub (time, focus, selection, settings) + URL hash sync
│  ├─ geo.js               # lat/lon/elev ↔ scene coords, DEM sampling, chainage interpolation
│  ├─ scene/
│  │  ├─ renderer.js       # WebGL + CSS2D renderers, resize, render loop
│  │  ├─ terrain.js        # mesh from heights.bin, BVH
│  │  ├─ terrainMaterial.js# stylized shader (snow/rock, contours, death zone, fog)
│  │  ├─ environment.js    # sky, lights, time-of-day, storm particles
│  │  ├─ labels.js         # camp/peak labels, declutter, occlusion
│  │  ├─ paths.js          # climber tracks → Line2 segments, styles, highlighting
│  │  ├─ markers.js        # animated climber position markers
│  │  ├─ hotspots.js       # event markers
│  │  └─ cameraRig.js      # camera-controls, presets, fly-to, follow mode
│  ├─ ui/
│  │  ├─ teamMenu.js
│  │  ├─ infoPanel.js
│  │  ├─ timeline.js
│  │  ├─ legend.js
│  │  ├─ settings.js
│  │  └─ textTimeline.js
│  ├─ author/authorMode.js # ?author=1 coordinate picking + polyline export
│  └─ styles/
│     ├─ main.scss
│     ├─ _tokens.scss      # colors (team colors), spacing, type
│     └─ _*.scss           # one partial per UI module
├─ public/data/
│  ├─ terrain/heights.bin, terrain.json
│  ├─ teams.json, climbers.json, route.json, paths.json
│  ├─ tracks.json, events.json, chapters.json, sources.json
├─ tools/
│  ├─ build-terrain.mjs
│  └─ validate-data.mjs
├─ tests/                  # Playwright smoke + screenshot tests
├─ CREDITS.md              # DEM attribution, sources, libraries
└─ README.md
```

---

## 11. Phased delivery

Each phase ends with something you can open and react to.

| Phase | Work | Deliverable / checkpoint |
|---|---|---|
| **0. Research and fact sheet** | Compile the cast, roles, ages, outcomes, camp coordinates and altitudes, and the event timeline with times, from multiple sources. Mark conflicts. Draft bios in original wording. | `research/fact-sheet.md` and draft JSON. **You review the cast and timeline.** |
| **1. Scaffold and terrain** | Vite + SCSS setup, terrain build script, mesh, stylized shader, camera controls with sensible limits, sky and fog. | A rotatable, zoomable mountain. **You review the look** (screenshots, plus maybe 2–3 style variants to choose from). |
| **2. Geography layer** | Projection helpers, authoring mode, digitized route and camps, labels with declutter and occlusion, contours, death-zone band, elevation readout, m/ft toggle. | A labeled mountain with the route drawn. |
| **3. Data and validation** | Populate teams, climbers, route, tracks, events, chapters, and sources JSON. Add the validator script. | `npm run validate` passes. |
| **4. Paths and timeline** | Chainage interpolation, track rendering by team/direction/confidence, moving climber markers, timeline with scrubber, chapters, and play. | The events of May 10 animate on the mountain. |
| **5. Hotspots and info panel** | Event markers, panel with narrative, people chips, "Accounts differ", sources, camera presets, story-mode stepping. | Click through the story chapter by chapter. |
| **6. Team menu and focus mode** | Accordions, roster, filters, focus/dim, fly-to, bio panel, follow mode, deep links. | Click any name to follow that climber. |
| **7. Polish** | Time-of-day and storm environment, intro and content note, responsive layout and bottom sheets, accessibility pass, text timeline, performance (mobile LOD, lazy work). | A finished-feeling experience. |
| **8. QA, fact-check, deploy** | Second fact-check pass, Playwright smoke and screenshot tests, credits page, `vite build`, deploy. | A live URL. |

---

## 12. Sources to draw from

- Jon Krakauer, *Into Thin Air* (1997), and the *Outside* article (Sept 1996)
- Anatoli Boukreev & G. Weston DeWalt, *The Climb* (1997)
- Beck Weathers, *Left for Dead* (2000)
- Lene Gammelgaard, *Climbing High* (1999)
- Graham Ratcliffe, *A Day to Die For* (2011), on the weather forecasts
- G.W.K. Moore & J.L. Semple, "Weather and Death on Mount Everest: An Analysis of the Into Thin Air Storm," *Bulletin of the AMS* (2006)
- Matt Dickinson, *The Death Zone* (1997), for the north side
- PBS NOVA / Frontline Everest materials, and the Himalayan Database for ascent records

**Content policy:**
- Narratives are paraphrased in our own words. Any quotes are short and attributed.
- No copyrighted photos. Avatars are illustrated initials unless a CC-licensed image with attribution is available.
- Copernicus DEM attribution goes on the credits page.

---

## 13. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Exact positions and times are uncertain, and accounts conflict | Confidence-styled lines, "Accounts differ" callouts, sources on every event, no invented precision |
| The DEM softens the summit ridge | Show documented altitudes in labels; draw lines slightly above the surface; slight exaggeration option |
| Paths overlap (everyone used the same route) | Small lateral offsets per climber on shared route sections; focus mode dims the others |
| Sensitive subject, real people, living families | Respectful tone, memorial markers rather than death imagery, content note, careful fact-checking |
| Copyright (photos, book text) | Paraphrase, attribute, illustrated avatars |
| Mobile performance | Lower-resolution terrain on small screens, capped pixel ratio, render only on change when idle |

---

## 14. Open decisions (my defaults in **bold**)

1. **Who is included:** AC + MM only, or also key others? **AC + MM in full, plus about 6 key "other" figures in grey. North-side deaths appear as an epilogue hotspot, without tracks.**
2. **Sherpa coverage:** **Include named climbing Sherpas in the rosters**, with tracks only where documented.
3. **Photos:** **Illustrated initials avatars.** CC-licensed photos only if you want to source and approve them.
4. **Build setup:** **Vite + npm**, or a no-build version using ES modules and an import map from a CDN if you prefer.
5. **Hosting target:** **GitHub Pages** from this repo, or your own PHP/static host.
6. **Timeline depth:** **Detailed animation May 9 evening → May 13**, with summary chapters before and after.
7. **Alternative terrain:** The Sketchfab connector has CC-BY Everest models. **I recommend the real DEM**, because those models aren't georeferenced and every camp and path would have to be hand-aligned.
