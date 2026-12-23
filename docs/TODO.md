# To do (one ordered list; audited 2026-11-21, brought up to date 2026-11-27)

How this file works: one list, in the order to do things. When an item is done, its story goes to CLAUDE.md (what was built) and the
line is dropped here. Decisions and the reasons behind them go in docs/DESIGN-LOG.md (the rolling design doc) on the day they are made.

## Now
- **Session finale and restart** (2026-12-20). Check the timing and feel with a radio on the review branch before release.
- **Training redesign** (2026-12-15): built on the branch, waiting for bob to fly it and say push. Not flown by hand.
0. **The boards** built 2026-12-01 (src/boards.js, test/boards.js). Left: **redeploy the relay** (history, /boards, any-day runs),
   and decide whether old runs that fail the re-fly only because the detector changed get a mark of their own. 2026-12-02: Mo's 29-lap
   trippy run and Metal Craft's 86,319 taken off (old rules; kept in leaderboard-removed/). Map Editor base picker, drag to place, and
   clickable K.W.A.D. tricks in flight done the same day.
1. ~~**Train mode, presentation pass**~~ (owner, 2026-11-21). All nine built 2026-11-21: the intro (full speed twice, one slow pass,
   then **examples**), a cue per step, arrows only on the moving stick, the sticks-big view, a scrubbable player, **"connect it"** as
   try 5, the **stick view in Mode 1-4**, and the **ladder** (walked / landed / learned) in the Tricktionary. Left: the owner's edit of
   the cue wording (`COACH_CUES` in src/coach.js), and Train is still shown to three pilots only.
2. ~~**Daily K.W.A.D.**~~ built 2026-11-21 (test/kwad.js); the K.W.A.D. mark on the board came with the boards (2026-12-01). Open:
   the owner's look at the pools.
3. ~~More Warehouse: moving conveyor and the detail pass~~ done 2026-11-21 (gapcheck 25/25, floatcheck 0). Open: parcels riding the belt.
3b. **TC Warehouse** (in the rotation; **rebuilt 2026-12-08** from the owner's HD walk-through to docs/warehouse-plan.json draft 3, the rack corner doorway by the green door built in detail from his screenshot): the owner flies it and says what is off; open: what "the gap over top" of the doorway means if not the tubes on its shelf, the hall's true size (no top-down view), denser stock on the racks.
3c. **The Impossible Playground** (owner-only, `impossible`): rebuilt compact 2026-12-14 (~100 m, all seven parts, bob: the first build
   was "way too big"). Next: bob flies it; then more detail per room, the Grand Tour route, K.W.A.D. spots if it goes public.
4. **Community learner re-run**: done 2026-11-23 (PR community-2026-11-22: 7 confidence floors, the Rubik's Cube fix). 2026-12-10: Mavvy
   Roll vs True Barani / Mavvelmann fixed (3 of Rod's found); the roll-split cubes were done by the picture rule. Still open: MoPenguinz's
   open-air back-flip cubes (going over through the sky; a first try added 38 unchecked calls, dropped), missed open Rolls / Trippy
   Spins / open-air Split S (mostly label timing, rolls in pieces, toasty's yaw-then-Split-S read as Stall Half Matty Rewind), Flip vs
   Powerloop on bars. Treat the custom name "Rubiks Cube"
   as Rubik's Cube.

5a. **Detection follow-ups from the condition chart** (2026-12-02): bands, the 0.4 s top and sloped helpers are done. Left: a weekly
   list of objects whose labelled tricks had no pass logged (proposal 4). Proposal 5 checked 2026-12-02: the rule eats no real passes,
   kept. The learned witness is on since 2026-12-02.

5b. **Tricktionary audit 2026-12-05** (docs/TRICKTIONARY-AUDIT-2026-12-05.md): jump-rope family rebuilt by the site's text. Built the
   same day from the owner's answers: Segmented 0.5 s, Beginner Matty's climb back over, no open-air Building Dive, Loop to Matty's cube
   passes, the Maverick part of Half Mavvy / Mavik's Loop / Mavani / Donkey Loop, the stall rewinds' backward exit. Still open: the rest of
   section B, Tyrantt on Orbits / Pole Dance, the Segmented demo in the trick library, the unfound Beginner Matty and Loop to Matty labels.
   Watch the new Jump Rope calls.

5c. **Second look at the Tricktionary** (2026-12-23): eight rare tricks read at the pass back under (`siteTick`). Left: bob's go-live, then
   look at the ~160 new unlabelled calls; Side Loop vs Double Dutch, Wall Tap, open-air Immelmatts, Mavvelmann's long rolls.

3c. **House of Giants** (built 2026-12-13, owner-only, docs/house-of-giants-plan.json): bob flies it and says what is off; then decide
   whether it opens to every pilot, joins the rotation and gets K.W.A.D. spots.

## Next
4b. **RaceGOW from the real layouts** (owner, 2026-11-25): the importer and routes-as-steps are built (all 25 layouts ship;
   test/racegow.js). The click tools (Grid: Pipe / Paint / Lap) and RaceGOW 2 (racing line, guidance, judge, practice, review,
   the events' flight lines where they fly clean: 5 of 20) are built (2026-12-03). Next-gate help built 2026-12-05 (ghost gate, flow, ticks, trail, lost help; toned down the same day, Show me the lap and gate numbers taken out; src/rgnext.js). Next: the owner flies RaceGOW 2 and says what
   to change; the bot's line flying through tight PVC (it holds open rooms, not yet 24 in openings); design norms from the 25 for
   "Make raceable" and a random-track maker; the relay redeploy once it is all done. The owner's eye on the 21 laps he has not
   clicked through.
4c. **prowhooper.com links** (owner, 2026-11-25, Tyrantt's blessing): home-screen link and a link from every trick to its own page
   on the site are in. Next: a linkable page of the game's tricks for Tyrantt's tags (`#tricks`, `#trick=<name>`).
5. **Train mode, older asks**: step-by-step for pole, wall and gap tricks (steps by hand); judging "upright" and "flying backward" in
   the steps; flow ideas never done (slow-mo instead of full stops, tries that adapt to the pilot, a ghost in the live tries, a sound
   per step, no reload into the Training Room). Show me now flies the Big Square for the loop tricks (2026-11-21): check it by eye.
6. ~~Disarm tricks~~ built 2026-11-21 (Disarm Flip / Roll / Spin, Dead Pirate Spin, Disarm Loop; test/disarm.js). Still to do: the bot
   flying them (Judge the Bot, Show me), Train steps, doubles.
7. **3D mode scoring**: tricks flown from inverted count in 3D mode since 2026-12-07 (same name and points, shown as "3D X"; test/mode3d.js).
   3D runs share the daily board (a separate 3D board was built and removed the same day); 3D flights stay out of the main data set.
   Next: Metal Craft and other 3D pilots fly it; then a bonus for the 3D version and 3D-only tricks.
8. ~~**Trick challenges and the trick board**~~ built 2026-11-23 (owner: 2 other pilots confirm, live at 200 points, a word list + the
   owner hides / renames / prices). **Redeploy the relay** for it to work. Confirmed ones go into the trick library (2026-11-23; 2 stays the number). Open: re-checking tries on
   the relay or in the weekly run; the knowledge bot flying them (it needs their motion and a family it knows).
   **Trippy Spin** (2026-11-23): the stick witness ("wonky nips"), the locked-in grade and the five-stage Train ladder are built.
   Decided 2026-11-23: one lap counts (it did), the corner climb is its own trick (**Corner Climb**, draft). Open, the owner's calls:
   Corner Climb's real name and points, the cue wording. Corner Climb needs a real flight and labels to set its numbers. To build: Show me
   for the trippy (a bot script or a library replay on the Big Pole), the stall / Matty / perch-drop entries as stages.
   **Tricktionary audit** (2026-11-23): rules, names, points and the three tricks brought in line with prowhooper.com; Rollback and
   Juicy Rollback from RodFPV's labels. Open: Segmented's stall (0.18 s from the demo vs the text's 0.5 s); points for Cube Eject,
   Rollback, Juicy Rollback, Corner Climb; the 16 demo clips not on file; per-object point tiers (gate, cube, indoors).
9. ~~Proper gap names per map~~ done 2026-11-27 (`GAP_NAMES`).
10. **Known wrong calls still open** (from reviews; Power Roll read as Immelmann + Split S / Rubik's Cube fixed 2026-11-27; next: open-air
    Flips read as Powerloop (loop size / climb study), Stall Flip Rewind where pilots said Flip (5 labels)): Cradle vs Juicy Flick on the swing set; Barani read as Split-S + Matty; Flip + Matty
    double call on a slow two-part Matty; Split-S into a wall dive called Dive; two Split-S read as Double Dutch (under, over, under);
    Double Flip that was a Half Matty; a 794 deg Double Roll over the tolerance.

## Later
10a. ~~**A progress window for the weekly run on the owner's PC**~~ built 2026-12-01 (weekly-run.cmd, tools/weekly.js; the library's
    check on threads with a sample). Open: the first run on Windows; turn the weekly scheduled task's prompt into "read C:\opw\results".
10b. **Community learner, per-trick windows**: re-fly only the moments a change can touch (2026-11-30; the sample and threads are done).
11. **Training Room race modes** from the owner's brief (time attack, gate order randomizer, altitude restriction, precision penalty,
    endurance with no HUD): they need RaceGOW's timing in that room.
12. **Toothpick frame** for Metal Craft's build (71 mm wheelbase, open 45 mm props), and fitting the 1003 motor and 45 mm props from
    his Blackbox log when it arrives.
13. **Auto-tuning the detector's hand-set numbers** against `npm run bench`, with a before / after.
14. **Trick X-ray**: a debug card for any call or miss (path round the object, each rotation, which rule passed or failed).
15. **"Why not?" for near misses** on every trick (today only a few say SO CLOSE).
16. **Confusion heatmap** from the benchmark: which tricks get mistaken for which.
17. **Trick intent from stick shape** (snap, hold, release), to cut false calls after bumps and recoveries.
18. **Review Hub**: a "withdraw a sent verdict" note if wanted. The "incomplete" grade waits (owner chose "crash" first).

18a. **Pilot progression** (owner, 2026-12-01; DESIGN-LOG): agreed: cred is the one reputation (cosmetic, never a label weight,
    settled weekly from the pooled answers) and earns the Skittle tiers; trick levels unlock a trophy case (nothing spent). First piece:
    the personal trick library, levels from other pilots' confirmations, starting with a dry run on real labels. **Pinned**
    by the owner 2026-12-01. Then Trick Pioneer, featured clip, weekly spotlight, trick ghosts.
18b. **For consideration** (owner, 2026-12-09; DESIGN-LOG): a "My tricks" practice list with medals per trick (a pilot's idea), and the
    owner's roadmap (core loop, content, community and competition), each part noted against what the game has. **My tricks with trick badges and the dashboard: built 2026-12-09** (preview first;
    redeploy the relay for pins on board cards); the rest of the roadmap not picked yet.

## Watching (nothing to build; look at the data)
- **Needs a second pilot** (2026-11-29): watch whether Rod's 31 one-pilot tricks get second labels this week, and whether 92 crowds out flags.
- **Draft list** (2026-11-29): Trippy Spin, Ceiling Tap and Double Rolling Trippy Spin promoted (3+ pilots, more yes than no). Re-count weekly; two pilots each and no rejections: Donkey Loop, Power Switch, Half Mavvy, Side Loop, Stall Matty Rewind, Split Stall Matty Rewind, Mavani, Cradle.
- **Inverted Yaw Tracking** (2026-11-27): rebuilt as a tracked pass with no confirmed real flight; needs the owner's (and others') labels.
- **Official scoring rules** (2026-11-25): the streak by base value to x2, bumps between tricks ending it. Watch the board and pilots'
  comments; scores from before 2026-11-25 were made under the old rules.
- **Double Rolling Trippy Spin** (2026-11-25): the 1.8x roll-per-lap rule is from one pilot's flights. Watch other pilots' DRT calls.
- **Rollback / Juicy Rollback** (2026-11-23): written from RodFPV's labels; 10 unlabelled calls on other pilots' flights to look at.
- **Open-air Split-S** and the **late-bump grade** (both 2026-11-21): no real-flight review yet. Look mid-week at what the Review queue says.
- 12 new **Burrito Roll** calls where Jump Rope / Double Dutch used to be, and the extra slow-sweep Rolls / Flips / Powerloops: unreviewed.
- **Bump / crash line**: tune from `node tools/grades.js` once crash grades come in.
- **The learned witness**: ON since 2026-12-02, "for a bit" (owner). Watch whether Quick check and the queue fill with good doubts or
  with confirmed tricks; retrain (tools/witness-data.js, then tools/witness.py --write) when working the weekly results.
- **Feel**: the real Air65 measured quicker and springier than the sim (its feedforward). Fit it once a test-card log is in.

## Waiting on the owner
- **Maps tabs and model import** (built 2026-12-01): try My maps (Edit / Share / Download all), the Community tab once the relay is
  redeployed (models, pictures and /mapmod need it), and Import model… with a real .glb or .stl. Next: textures, multi-piece scenes.
- **Map Editor upgrade, phase 2: building blocks** (built 2026-12-13, PR with preview): start a map on the Empty Lot, place blocks,
  draw walls A to B, mirror, folders, set the start, light and haze. **Redeploy the relay** before sharing a map with blocks. Phases 1 and 2
  are live. **Phase 3** (built 2026-12-13, PR with preview): ▶ FLY ▾ from the view (V), B back to the editor as you left it, the
  Diagnostics tab, the collision view (K). Phase 3 is live. **Phase 4** (built 2026-12-13, PR with preview): Faces snapping, ★ Save as my
  asset (My assets in the library), groups turn as one, the Checks tab with fixes, the import report, the tour, and the editor opened to
  every pilot. Try building something with Faces on and saving it as an asset.
  **Shapes** (same PR): wedge, stairs, arch, tunnel, ball, cone, and drag handles on any block's sides, top and corners to reshape it.
- **Map Editor helpers and tools** (built 2026-12-01; the editor is the owner's again since 2026-12-02; share one changed map to check the live relay end to end): try the overlay, handles, Fly it, the checks,
  snap / measure / array. Redeploy the relay so shared maps keep their helpers. Say if opening it to everyone was too soon.
- **Camera look, replay cameras, sound** (built 2026-12-01): fly with Analog / HD / Clean and breakup; listen (motor whine, wash,
  hits, whooshes: the mix is a guess); try the six replay cameras and a 9:16 export. Next from that list: the first ten minutes.
- Prop load (2026-11-27): fly "Logged Air65 load" (Advanced physics → Feel). Default or not? It matches the logs' rpm, hover and current, but
  thrust to weight drops from ~5 to ~3. Momentum-theory inflow is on by default ("Straight line (old)" brings back the old thrust).
- INVERTED and long spins under the spam rules (2026-12-02): is a 10 s cap per stretch right? Mark or hide board runs posted under the old scoring?
- Tyrantt's tags: build a linkable page of the game's tricks (`#tricks`, `#trick=<name>`)? (4c above)
- Burrito Roll: the under-roll-under move has no name and scores as a Roll (decided 2026-11-23); say if that changes.
- Disarm tricks: fly them and say whether the spin carries right (Advanced physics → Disarmed spin drag, 10 %); set the points
  (placeholders 200 / 200 / 200 / 350 / 400) and how much of the turn must be with the motors off.
- More Warehouse: look over the detail pass (the box truck and trailer stay over/unders: "yup", 2026-11-27).
- Clappy's Tower Crane (2026-11-28): fly it; say if the height, the jib's direction or the load should change.
- Clappy after Rod's notes (2026-11-28): alley under the Skywalk cleared, towers 27 m, pagoda 20 x 16 m. Ask Rod: did he also mean the bridge
  masts in the road? Does the pagoda stay? Tricks that need labelled examples are listed in the design log (same day).
- Clappy clean-up (2026-11-27): lamps off the corners, sidewalk sakura moved, the clipping fixed. Fly it; say if other maps should get the
  same pass (done for every map 2026-11-28, automatically at build: `deflicker`; five small "cut" cases left).
- Clappy Park's new look (2026-11-27): the shade, the haze, the eight shop names (Clappy Cafe, Ramen, Boba Tea, Books, Flowers,
  Arcade, Whoop Shop, Laundry), the fountain, the bus stop, the parked cars. Shop names and the cloud count are easy to change.
- Confirm the Review queue fills for a second pilot after the last relay deploy (and that a verdict arrives as a vote).
- **Combos in the labels** (2026-12-07): community/COMBOS.md comes with each weekly run. Label a few combos with "and then it was…" so there is
  something to read (6 blocks in all history). Next, once pairs have 2+ pilots: score rule changes by order; the same cut for the witness.
- **The Review queue on one screen** (2026-12-07): go through a few moments by hand (the preview, Y / N, the grade, Next, Undo). Say
  if the old queue can go, if the clips are the right length, and whether My answers, Disagreements and Per trick should use the same
  preview. `weekly-run.cmd` still does not run the board verification (offered).
- **Koolaid School Haunt** (public since 2026-11-29, in Slackvegan City's slot; lo-fi dusk, graffiti, string lights, neon; the drips
  were removed): one paced distance (red slide to red slide) would settle the scale; say if dusk is right, and whether Slackvegan
  comes back. A news line for pilots?
- **Haunt's Hauntland and skate park** (built 2026-11-30): fly them. Say if the coaster's size, the creepiness and the skate park's
  pieces are right; whether to put them in the daily K.W.A.D. pools (tools/kwadspots.js; it reshuffles the day's sets); whether
  Hauntland should get real lights, fog or sounds; a ghost train on the coaster is possible but moving things need new physics.
- **Fly Flight School again** (2026-12-08, Training ▸, owner only): now on Clappy Park's Trick Park, Orbits first, 3 landings in all
  (misses keep the stars), any throttle at the start, loops on the 3 m test bar at 5 m/s at most. Say whether the old Train
  (Tricktionary 🎓) should go.
- **Fly Train's new drill loop** (2026-11-28): the verdicts, the ghost after 2 misses, slow motion after 4, three in a row, Next trick.
  Say whether the numbers feel right, whether CLOSE should end a streak, and whether the old step-by-step code can be deleted.
- Fly the Feel Lab test card on the Fractal 65 / 75 and send the logs.
- Old review screens: off the menus since 2026-11-28 (say if either should come back).
- Relay auto-deploy: add the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` to the repo (see .github/workflows/relay.yml).
- Wall pull and ceiling pull (2026-11-28, on by default): fly beside walls and under ceilings; say if either should be stronger (sliders in Advanced physics → Feel). Still open from the research: checking inflow against NeuroBEM.
- Set real points for Half Matty Pendulum (1050), Juicy Tornado (350) and Wall Stick (200): placeholders today.
- Daily K.W.A.D.: are the four pools right (K basics, W a step up, A the three classics, D harder), and should Free Fly count letters?
- Edit the coaching cues' wording.
- Train's new parts: is three examples the right number, should "connect it" need the two tricks in one combo by a tighter gap than
  3 s, and should the ladder's order follow the book's difficulty or an order of your own?
- **Try the new Garage** (2026-12-07): the tabs, part cards, the rates curve (drag the points; your stick should show as a dot with a
  radio plugged in), My setups and a setup code sent to another pilot. Say whether the Freestyle / Race / Cinematic rates and the weight
  bands are right, whether builds and saved rates should fold into setups, and whether you still want the Test hover.
- **Whoop models** (2026-12-07): the Champion is redrawn from your photos and the Air75 follows it; look at both and the see-through
  frame switch in the Garage. Still wanted: the Fractal 65 / 75 photos (underside with a pack in, how a duct meets the plate, the two side
  by side); say if you want your clear printed canopy as a third canopy choice. Part weights are the makers' figures since 2026-12-07: fly the Air65 and a 2S build and say if
  hover or punch feels off (a Feel Lab refit against the logs is the next step if so).
