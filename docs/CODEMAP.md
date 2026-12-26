# Code map: where things live

A short guide for anyone (or any Claude thread) changing the game. Read this first, then open only the files the task needs.
The long history of every decision is in CLAUDE.md (search it by name, don't read it all) and docs/DESIGN-LOG.md.

## Build
- `python3 build.py` inlines everything into `dist/index.html` and a single-file `dist/standalone.html`.
- Pure JS that also runs in Node: `src/tricks.js`, `src/sim.js`, `src/maps.js` + `src/maps/*.js`, `src/racegow.js`,
  `src/maneuvers.js`, `src/vision.js`, `src/bbl.js`, `src/feelfit.js`, `src/flightlog.js` (trace packing; `mapPrint` / `mapMatch`: was this flight flown on today's map?).
- The game module is ONE script made of `src/game.js` and the files listed in build.py after it, in that order. They share one
  scope (no imports): a name defined in game.js is visible in play.js, menus.js and the rest.
- After editing src: `npm run format` (Prettier, 140 columns). Write new code one statement a line.

## Maps
- `src/maps.js`: the shared kit (`kit`, `parts`, `trickPark`, `addPilot`, `natureKit`, `moveObject`, exposed as `S.mapKit`), the
  Map Editor's edit layer (`applyMapEdits`, assets, blocks, helpers, models, settings), the map edges and de-flicker pass
  (`closeIn`), the asset catalog, and the **`S.MAPS` registry** (id, title, blurb, `hidden`, `owner`, `build`).
- `src/maps/<id>.js`: one file per map builder, each a small IIFE that reads `S.mapKit` and sets `S.build<Name>`:
  clappy, moose, haunt, house, tcwarehouse (with tcreal), mainframe, impossible, ship, murderdome, slackvegan, school,
  warehouse, playground (`addPlaygroundExtras` on top of `S.buildPlayground()` in sim.js), training, emptylot.
  Node loads them from maps.js; build.py inlines them right after maps.js. **To work on one map, open only its file.**
- A map's look (materials, sky, ticking effects) is in `src/worldview.js` by theme: `parkMats` (clappy), `pnwBackdrop`
  (moose, haunt), `houseMats` / `houseTick`, `machineMats` / `machineTick` (mainframe), `facilityMats` (impossible),
  `viceMats` (ship), `duskMats` (murderdome), `nycMats` (slackvegan), `vaporMats` (school), the `tc*` block (tcwarehouse).
- The whoop: parts in `PARTS` (sim.js); boards, cameras, canopies in `src/whoopkit.js`; the rest of the model in `makeWhoopMesh` (worldview.js)
  and `src/garage-models.js` (Garage detail); the Garage's screen in `src/garage-bench.js`.
- New map: a file in `src/maps/`, an entry in `S.MAPS` (maps.js), a theme in worldview.js, a view in `tools/map_thumbs.py`,
  checks in `test/maps.js`, gap names in `GAP_NAMES` (sim.js).
- **Owner-only map** = `hidden: true, owner: true` in `S.MAPS`. `hidden` alone keeps it out of the rotation but it still builds
  (old flights re-fly on it). `blank` = a base for the editor only.
- The detector reads tags only: `obstacle` (over/under), `round`, `gap`, kind `pole` / `wall` / `building` / `pilot`. The
  Surveyor (`surveyObstacles` in sim.js) adds over/unders and low gaps from flat boxes by itself.

## Lessons from map work
- Two faces sharing a plane flicker. Thin pictures, paint and mats get `decal: 1..3` (higher = in front); don't stack
  pieces a few mm apart without it. Butt corner trim instead of overlapping it.
- Drawn shapes should collide like they look: capsules on short wide shapes and cones come out wrong; stack boxes or
  octagons inside the drawn shape (House of Giants `Solid`, `coneSolid` in the kit).
- Add new things at the END of a builder (or with their own random stream) so every earlier object keeps its place and
  id: shared flights, K.W.A.D. spots and the edit layers' keys depend on it.

## Other systems (file -> what)
- Trick detection, scoring, physics: `src/sim.js` (`StreamDetector`, `Watcher`, `ScoreKeeper`, `Drone`, `FlightController`).
  Trick values and descriptions: `src/tricks.js`.
- Flying loop, HUD, audio, OSD: `src/play.js`. Input and arming: `src/input.js`. State, renderer, stores: `src/game.js`.
- Shadows kept between frames: `src/shadowcache.js` (scenery drawn once, the whoop each frame).
- Menus: `menus.js` (Tricktionary, Maps carousel), `menuhome.js` (main menu), `stickcheck.js` (stick check in Controls), `garage.js`, `ghsync.js` (Options),
  `mapsui.js` (Maps tabs), `boards.js` (leaderboards, profiles), `mytricks.js`.
- Review: `recap.js` (SKITTLES player), `hub.js` / `hubq.js` (Review Hub), `viewer.js` (Flight Viewer), `dropoff.js` (sharing,
  relay, desk queue). Relay: `tools/dropoff-worker.mjs` (redeploy after changes).
- Trophies: `trophies.js` (3D models, pictures, close-up, unveiling); `trickbadges.js` (the trick badges); `showcase.js` (cabinet, who shows what).
- Training: `coach.js` (Train drill), `flightschool.js`, `training.js` (calibration).
- Map Editor: `mapedit.js`, `meshell.js`, `mehelpers.js`, `mediag.js`, `mebuild.js`, `meshape.js`, `meimport.js`.
- RaceGOW: `racegow.js` (pure), `raceedit.js`, `rgguide.js`, `rgrace.js`, `rgnext.js`, `rgmenu.js`, `rggrid.js`.

## Checks
- `npm test` (all suites in parallel, ~7 min). One suite: `node test/<name>.js` (maps: `node test/maps.js`).
- Map checks: `node tools/gapcheck.js <map>`, `node tools/floatcheck.js <map>`, `node tools/clipcheck.js <map>`,
  `node tools/mapaudit.js <map>`. Check shots: `python3 tools/map_thumbs.py --extra --only=<prefix>`.
- Trick rule changes: `npm run bench` before and after, `node test/stress.js 40 --seed=N`.

## Habits
- bob says "push it live" = merge to main (Cloudflare Pages deploys main).
- Log design decisions in docs/DESIGN-LOG.md; keep docs/TODO.md as the one ordered list.
