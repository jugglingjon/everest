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

**Narrative camera and place photos.**
- A *Narrative* / *Free Look* toggle sits above the timeline. Narrative is the default: the camera takes over and frames each event on the timeline, holding on it and then panning across the mountain to arrive at the next one. While it is on, the camera cannot be moved by hand. The camera's position depends only on the story time, so switching back from Free Look catches up straight away with where the story is.
- Each event in `public/data/events.json` has an authored shot (`camera`: target place, distance, compass bearing, angle from vertical). If terrain hides the target, the shot is turned or steepened until it is visible.
- A story card (top left) shows the event on screen: chapter, time, title and a short summary, with *Read more* for the full account.
- Ten camps and landmarks have a freely licensed photo from Wikimedia Commons. The place card shows it with a caption and a credit line linking to the author, licence and source (see Credits).
- View settings now start collapsed.

**Phase 6 (team menus and focus mode): done.**
- A *Teams* button (top right, next to *View settings*) opens the roster: one section per team with its colour, shape and a short description, and everyone grouped by role (guides, clients, climbing Sherpas, Base Camp; other expeditions by expedition). Outcome badges show who reached the summit, turned back or died. Filters narrow the list to each group.
- Choosing a name (in Teams, on the mountain or in an event card) focuses on that person: their path is highlighted, everyone else fades, and their card opens with their bio, where they are at the current time, and *Key moments*. Clicking a key moment moves the clock there.
- *Follow* is a third camera mode next to Narrative and Free Look. Choosing a person switches to it: the camera keeps them at the centre as time moves, and you can still rotate and zoom around them. Closing their card returns to the previous camera mode. Thirteen climbing Sherpas whose movements are not documented have bios but are not shown on the mountain, so they cannot be followed.
- Links: *Copy link to this moment* in any card gives a link such as `#climber=rob-hall&t=1996-05-10T14:00` (also `event=` and `place=`) that opens the same person, event or place at the same time.

**Phase 5 (events): done.**
- Numbered event markers on the mountain. Events are numbered 1–39 in story order. The markers for the chapter the story is in are shown, one per place: the latest event there, or a hollow marker for one still to come. The current event pulses. Hovering shows a short preview and clicking opens the event. Markers can be switched off in the view settings.
- Previous / Next buttons beside play step through the events. Each step plays the story forwards (or back) to the event over a few seconds, so you see the climbers move, then pauses there so there is time to read. Pressing again during a step continues to the event after. The ← and → keys do the same, and Space plays or pauses. In Narrative mode the camera pans along. In Free Look the camera flies to the event and its card opens on arrival.
- The story card has its own Previous / Next buttons (Next reads *Start* on the opening card), and so does the expanded event card (*Read more*), pinned to its bottom edge. While the expanded card shows the event the story is at, it moves on with the story when you step or play.
- The story card and the detail cards sit in a reading column just left of the centre of the view, and the camera keeps what it is showing just right of centre, so the text is read beside the action. On phones the story card is at the top and detail cards at the bottom.
- The event card shows the event's number, a photo of the place where there is one, a link to the place with its altitude, "People involved", and linked sources. The story card shows the same number as the marker.

**Intro and content note.** First-time visitors see a short introduction with a content note (this covers the deaths of real people), how to use the map, and where the information comes from. It can be reopened from *About this map* in the footer or the view settings.

**Phase 7 (polish): done.**
- *Text timeline* (`timeline.html`): the whole story on one page, with every event by chapter (time, place and altitude, what happened, the people involved, where accounts differ, sources), then the people by team, the places and the sources. Each event, person and place links to the same moment on the 3D map. It is built as static HTML from the data files when the site is built, so it needs no WebGL or JavaScript and prints cleanly. It is linked from the footer, the intro, a "Read the story as text instead" skip link, and the loading screen. It is also the fallback when a device can't show the 3D map.
- *Keyboard and screen readers*: the controls come first in the tab order and the map's places and markers after them. Hidden or clustered markers are skipped. Opening a card moves focus to it, and closing it (× or Escape) returns focus to where it was. Previous / Next keep focus while the card changes. Each step is announced ("Event 12 of 39, about 07:30, 10 May: …"), and so is each new event while playing. With the map focused, the arrow keys rotate the view, Shift and the arrows move it, and + and − zoom (Free Look and Follow). Animations are turned off for visitors who prefer reduced motion.
- *Faster loading*: the first script is about 5 kB. The intro and content note appear at once while the 3D engine (three.js, about 175 kB compressed, cached separately so updates don't re-download it), the app and the data load in parallel. Without WebGL the 3D engine is never downloaded.
- Events before or after the timeline's week show when they happened ("Mid-April 1996", "1997 and after") instead of a placeholder time.

**Phase 8 (QA and fact-check): done.**
- *Fact-check*: the seven flagged details are resolved (see the fact-check section of [research/fact-sheet.md](research/fact-sheet.md)). Where sources disagree, people's cards now show "Where accounts differ" notes too, for example Lene Gammelgaard's age and the pilot's rank. A second pass compared key times with independent accounts and added one note (Hall's dawn radio call). Some newer sources could only be read through search excerpts; their entries say so. The books are still to be checked directly.
- *Sources and credits* (`credits.html`): how the account was made, every source, credits for the photographs, the terrain licence, software and fonts, and where to report a correction. It is built from the data like the text timeline, and linked from the intro, the footer and the text timeline.
- *Automated tests* (`tests/`, Playwright): the text pages, first visit and intro, stepping through the story, cards and keyboard focus, following a person, links, the storm colours after Reset view, the tab order, the timeline labels, and the no-WebGL fallback. They run on desktop Chrome, an Android phone, and an iPad and an iPhone in WebKit (Safari's engine). GitHub Actions runs the data check, the build and the tests on every development branch, and before every deploy: if anything fails, the site is not published. The test report, with screenshots of key views, is kept with each run.

**Safari and iPad.** Checked in WebKit as desktop Safari, an iPad (portrait and landscape) and an iPhone. Fixes: drop-down panels are solid on phones so the story card never shows through; previews on event markers and climber names appear on hover with a mouse only, so one tap opens them on a touch screen; double-tapping buttons no longer zooms the page; the early days on the timeline show just their number on narrower screens; phones and tablets get lighter rendering (iOS limits graphics memory per page); the page stays clear of the iPhone notch and home bar; newer JavaScript in three.js is compiled down for older iPads.

**Browser support:** Safari and iPadOS/iOS 15.4 or later, and current Chrome, Edge and Firefox. The 3D map needs WebGL 2; without it the page offers the text timeline.

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
npm run preview    # serve dist/ locally
npm run validate   # check the content data in public/data/
npm test           # Playwright tests against the built site (run npm run build first)
npm run test:all   # validate + build + test
```

The tests use Chromium with software WebGL, so the map tests are slow (a few minutes in all). Install the browser once with `npx playwright install chromium` if you don't have it.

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
timeline.html           text timeline page (content rendered at build time)
credits.html            sources and credits page (content rendered at build time)
src/main.js             entry: intro, loading, data fetch; loads the 3D app
src/app.js              builds the renderer, scene, state and UI
src/story.js            the story's running order and event numbers
src/textTimeline.js     renders the text timeline (used by vite.config.js)
src/creditsPage.js      renders the sources and credits page
src/html.js             HTML-string helpers for those pages
src/people.js           outcome and facts lines for people
src/geo.js              terrain loading, lat/lon ↔ scene coordinates, elevation sampling
src/mapStyles.js        map style presets (terrain palette, lighting)
src/units.js            metres / feet formatting
src/time.js             Nepal-time formatting
src/tracks.js           keyframes → time-stamped paths along the route
src/sky.js              sun position, daylight and storm intensity over time
src/scene/              terrain, lights, camera rig, narrative camera, route, map labels,
                        picking (BVH), climber paths, climber markers, event markers,
                        weather effects
src/ui/                 settings, elevation readout, info card, timeline,
                        story card, camera toggle, teams panel, toolbar panels, intro,
                        screen-reader announcements
src/author/             authoring mode (?author=1)
src/styles/             SCSS (tokens, layout, panels, labels, readout, place card);
                        text.scss for the text timeline
public/images/places/   place photos (Wikimedia Commons, see Credits)
public/data/            terrain grid + content data:
  teams.json, climbers.json, events.json, chapters.json,
  landmarks.json, route.json, peaks.json, sources.json, tracks.json, weather.json
research/fact-sheet.md  Phase 0 research summary for review
tools/build-terrain.mjs DEM download + processing
tools/validate-data.mjs checks references between the data files
tests/                  Playwright smoke tests (playwright.config.js)
```

## Deploy

`.github/workflows/deploy.yml` checks the data, builds the site, runs the tests and publishes it to GitHub Pages on every push to `main`; nothing is published if a step fails. `.github/workflows/test.yml` runs the same checks on other branches and pull requests. Development happens on a separate branch and is merged to `main` to deploy. The build uses a relative base path, so it also works from any static host. You can upload the `dist/` folder as-is.

## Credits

- Terrain: Copernicus GLO-30 DEM © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under COPERNICUS by the European Union and ESA.
- Place photos from Wikimedia Commons (resized and, for Base Camp and the South Summit, cropped):
  - Base Camp: [Nuno Nogueira (Nmnogueira)](https://commons.wikimedia.org/wiki/File:Everest_base_camp.jpg), [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5)
  - Khumbu Icefall: [Goutam1962](https://commons.wikimedia.org/wiki/File:Khumbu_Icefall_from_Kala_Patther.jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)
  - Western Cwm: [Author not stated](https://commons.wikimedia.org/wiki/File:Western_Cwm_and_Lhotse.jpg), [CC BY 2.5](https://creativecommons.org/licenses/by/2.5)
  - Camp III: [AngeliSherpa](https://commons.wikimedia.org/wiki/File:Mount_Everest_Camp_3.jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)
  - Yellow Band: [AngeliSherpa](https://commons.wikimedia.org/wiki/File:Traffic_near_Yellow_Band_Rock.jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)
  - Geneva Spur: [Lloyd Smith](https://commons.wikimedia.org/wiki/File:Climbing_through_the_Yellow_Band,_Mt._Everest,_-May_2007_a.jpg), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0)
  - Camp IV · South Col: [AngeliSherpa](https://commons.wikimedia.org/wiki/File:Cloud_inversion_viewed_from_Everest_Camp_IV_(South_Col),_Mount_Everest.jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)
  - South Summit: [Goutam1962](https://commons.wikimedia.org/wiki/File:Mount_Everest_a_close_view_with_south_summit_and_yellow_band.jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)
  - Hillary Step: [Debasish Biswas; derivative work by MagentaGreen](https://commons.wikimedia.org/wiki/File:Hillary_Step_near_Everest_top_(retouched).jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)
  - North Col: [Chris Searl (Csearl at English Wikipedia)](https://commons.wikimedia.org/wiki/File:Everest_North_Col.jpg), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0)
- Built with [three.js](https://threejs.org) and [camera-controls](https://github.com/yomotsu/camera-controls).
