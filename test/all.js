// Runs every suite and fails if any regresses. `npm test`
// The suites run side by side, one per core (`--jobs=N`, `--serial` for one at a time): each check below asks `run()` for a suite's
// output; a first dry pass notes which suites are wanted, they are run together, and the checks then read the stored output.
const { execFile } = require('child_process'); const path = require('path'), os = require('os');
const key = (f, args) => f + '\u0000' + args.join('\u0000'), OUT = new Map(), WANT = new Map(); let dry = true;
const run = (f, args = []) => { const k = key(f, args); if (dry) { WANT.set(k, [f, args]); return ''; }
  const result = OUT.get(k);
  if (!result) throw new Error(`Missing result for ${f}`);
  if (result.err) throw new Error(`${f} failed (${result.err.signal || result.err.code || result.err.message})\n${result.se || result.so}`);
  if (!result.so.trim()) throw new Error(`${f} produced no output`);
  return result.so;
};
const checks = [
  ['freestyle benchmark accounting', () => run('freestyle.js').trim() === 'Freestyle checks passed' ? null : 'Unexpected freestyle test output'],
  ['Tricktionary and leaderboard navigation', () => run('tricktionary.js').trim() === 'Menu checks passed' ? null : 'Unexpected menu output'],
  ['pause dashboard, last line replay and practice', () => run('pause-dashboard.js').trim() === 'Pause dashboard passed' ? null : 'Unexpected pause output'],
  ['Airmode steering guidance and switch state', () => run('airmode.js').trim() === 'Airmode passed' ? null : 'Unexpected Airmode output'],
  ['kept shadows and off-camera scenery', () => run('shadowcache.js').trim() === 'shadow cache and scenery blocks passed' ? null : 'Unexpected result'],
  ['Infinite Frequency public access and wormholes', () => run('frequency.js').trim() === 'Infinite Frequency passed' ? null : 'Unexpected portal result'],
  ['Flight School gym, demo flights and missed objectives', () => run('academy.js').includes('12 demos, 12 idle controls') ? null : 'Unexpected Flight School result'],
  ['timed session retry, sharing handoff and score card', () => run('session-flow.js').trim() === 'Session flow passed' ? null : 'Unexpected session flow output'],
  ['stick check: radio offers, sticks, arm switch, cancel and undo', () => run('stickcheck.js').trim() === 'Stick check passed' ? null : 'Unexpected stick check output'],
  ['radio connection on the menu, warm-up offered after the first flight', () => run('firstflight.js').trim() === 'First flight passed' ? null : 'Unexpected first flight output'],
  ['selective Cube and adaptive Split S timing', () => run('exit-timing.js').trim() === 'Exit timing passed' ? null : 'Unexpected timing output'],
  ['upload retention, retries, race records and test failures', () => run('reliability.js').trim() === 'Reliability checks passed' ? null : 'Unexpected reliability test output'],
  ['the page as a browser gets it (no Node globals; every script runs, every map builds, the game module compiles)', () => { const o = run('browser.js'); const m = o.match(/(\d+)\/(\d+) browser checks/); return m && m[1] === m[2] ? null : o.split('\n').filter(l => l.startsWith('✗')).join('\n') || o; }],
  ['single tricks', () => { const o = run('t3.js'); const want = ['Flip', 'Flip', 'Roll', 'Double Roll', "Cubik's Rube", 'Yaw Spin', 'Inverted Rewind', 'Inverted Yaw Spin', 'Flip', 'Juicy Flick', 'Flip', 'Powerloop', 'Power Roll', 'Split S', 'Segmented Flips/Rolls', 'Flip', 'Roll', 'Flip', 'Segmented Flips/Rolls', 'Flip', 'Flip', 'Roll', 'Double Flip', 'Double Roll', 'Yaw Spin', 'Inverted Rewind', 'Inverted Rewind', 'Vanny Roll', "Rubik's Cube", "Cubik's Rube", 'Juicy Flick', 'Inverted Yaw Spin'];
      const got = o.trim().split('\n').map(l => (l.split('-> ')[1] || '').split(' [')[0]); return want.every((w, i) => got[i] === w) ? null : 'got: ' + got.join(', '); }],
  ['obstacle timing', () => { const o = run('t4.js'); return /fake matty[^\n]*Flip \[/.test(o) && (o.match(/Powerloop \[CLEAN/g) || []).length === 3 && /matty flip \(forward[^\n]*Matty Flip/.test(o) ? null : o; }],
  ['gap points (by size, repeats halved, own line), low gaps under furniture, proper names per map', () => { const o = run('gaps.js'); return /12\/12 gap checks/.test(o) ? null : o; }],
  ['Garage saves full setups and preserves earlier saves', () => run('garage-save.js').trim() === 'Garage save passed' ? null : 'Unexpected Garage save output'],
  ['knife edge only through narrow gaps', () => { const o = run('knife.js'); return /(\d+)\/\1 knife edge checks/.test(o) ? null : o; }],
  ['fast combos', () => { const o = run('combo.js'); return /15\/15 combos correct/.test(o) ? null : o; }],
  ['powerloop vs maverick', () => { const o = run('loops.js'); return /\n6\/6/.test(o) ? null : o; }],
  ['phase-2 tricks + live counters', () => { const o = run('phase2.js'); const m = o.match(/(\d+)\/(\d+) phase-2/); return m && m[1] === m[2] ? null : o; }],
  ['tricktionary demo loops', () => { const o = run('demos.js'); const m = o.match(/(\d+)\/(\d+) demo loops/); return m && m[1] === m[2] ? null : o; }],
  ['demo GIF motion replay', () => { const o = run('demo-replay.js'); const m = o.match(/(\d+)\/(\d+) demo replays/); return m && m[1] === m[2] ? null : o; }],
  ['RaceGOW tracks (blocks, gates, laps, sectors, ghosts, checks, surfaces)', () => { const o = run('racegow.js', []); return /(\d+)\/\1 racegow checks/.test(o) ? null : o.split('\n').filter(l => l.startsWith('FAIL')).slice(0, 6).join('\n') || o.slice(-400); }],
  ['showcase and trophies (cabinet, what is unveiled, engraving)', () => { const o = run('showcase.js', []); return /empty state passed/.test(o) ? null : o.slice(-400); }],
  ['RaceGOW 2 (gate judge, validation, racing line, line autopilot, adaptive guidance, lap analysis)', () => { const o = run('racegow2.js', []); return /(\d+)\/\1 racegow2 checks/.test(o) ? null : o.split('\n').filter(l => l.startsWith('FAIL')).slice(0, 6).join('\n') || o.slice(-400); }],
  ['blackbox decoder matches orangebox on a real flight', () => { const o = run('bbl.js', []); return /(\d+)\/\1 blackbox decoder checks/.test(o) ? null : o.split('\n').filter(l => !l.startsWith('✓')).join('\n'); }],
  ['vaporwave school map (builds, spawn clear, transitions, orbit and loop on its objects)', () => { const o = run('school.js', []); return /(\d+)\/\1 school map checks/.test(o) ? null : o; }],
  ['flight telemetry packing (round trip, size, same trick calls)', () => { const o = run('flightlog.js', []); return /(\d+)\/\1 flight log checks/.test(o) ? null : o; }],
  ['map fingerprints on flights (what changes them, what does not, old flights, the relay)', () => { const o = run('mapstamp.js', []); return /(\d+)\/\1 map fingerprint checks/.test(o) ? null : o; }],
  ['slide disarm with the real physics (slide, re-arm, fly away)', () => { const o = run('slide.js', []); return /(\d+)\/\1 slide checks/.test(o) ? null : o; }],
  ['TC Warehouse rink is ice, two goal nets', () => { const o = run('ice.js', []); return /(\d+)\/\1 ice checks/.test(o) ? null : o; }],
  ['INVERTED: 3D mode, 200 a second upside-down in the air, a touch ends it', () => { const o = run('inverted.js', []); return /(\d+)\/\1 INVERTED checks/.test(o) ? null : o; }],
  ['scoring: the official rules (streak by base value to x2, bumps / fails end it, repeats, Trick of the Week)', () => { const o = run('scoring.js', []); return /(\d+)\/\1 scoring rule checks/.test(o) ? null : o; }],
  ['bumps: a knock on the way out of a move makes its call a bump, a soft touch does not', () => { const o = run('bumps.js', []); return /(\d+)\/\1 bump checks/.test(o) ? null : o; }],
  ['challenges: trick challenges (the name word list in the game and on the relay, matching a move, the community score line, the relay board and moderation)', () => { const o = run('challenges.js', []); return /(\d+)\/\1 challenge checks/.test(o) ? null : o; }],
  ['rubiks: a Rubik\'s Cube with a long roll or a short flip out is still one, and a stall or eject reading never takes its middle', () => { const o = run('rubiks.js', []); return /rubiks: (\d+)\/\1/.test(o) ? null : o; }],
  ['camtilt: on a high camera a yaw riding inside a roll is part of the roll, and an open Split S waits for the travel to come round', () => { const o = run('camtilt.js', []); return /camtilt: (\d+)\/\1/.test(o) ? null : o; }],
  ['camview: a Split S read from what the camera sees (rolled upside down round its line of sight, down through the ground, out the other way), not a roll, an Immelmann or an inverted yaw spin', () => { const o = run('camview.js', []); return /camview: (\d+)\/\1/.test(o) ? null : o; }],
  ['gradeparity: tricks read by their whole shape or from the picture are graded by how they were flown, and a roll round a tilted camera is not marked down for its tilt', () => { const o = run('gradeparity.js', []); return /gradeparity: (\d+)\/\1/.test(o) ? null : o; }],
  ['splits: a Split-S whose pull-through reads short is found from the attitude; upright, no turn-back, nose-down, yaw and backward ends are not', () => { const o = run('splits.js', []); return /splits: (\d+)\/\1/.test(o) ? null : o; }],
  ['Feel Lab: the average step response finds a known lag, overshoot and level', () => { const o = run('stepresp.js', []); return /(\d+)\/\1 step response checks/.test(o) ? null : o; }],
  ['the learned witness: the game reads the trainer\'s trees the same way, refuses broken ones, and does not vote yet', () => { const o = run('witness.js', []); return /(\d+)\/\1\s*$/.test(o.trim()) ? null : o; }],
  ['my tricks: badge tiers (10 / 30 / 60 / 110 / 160, then every 50), pinned badges cleaned the same in the game and the relay, board cards carry them', () => { const o = run('mytricks.js', []); return /(\d+)\/\1 my tricks checks/.test(o) ? null : o; }],
  ['review badges (one per decided moment, once however often sent)', () => { const o = run('badges.js', []); return /(\d+)\/\1 badge checks/.test(o) ? null : o; }],
  ['discord: new highscores announced, and only those', () => { const o = run('discord.js', []); return /(\d+)\/\1 discord checks/.test(o) ? null : o; }],
  ['boards: history index, /boards, any-day runs, the verifier\'s arithmetic', () => { const o = run('boards.js', []); return /(\d+)\/\1 board checks/.test(o) ? null : o; }],
  ['telemetry drop-off relay (formats, paths, no tokens)', () => { const o = run('dropoff.js', []); return /(\d+)\/\1 drop-off checks/.test(o) ? null : o; }],
  ['stress: randomised trick variations + near-misses', () => { const o = run('stress.js', ['--quick', '--seed=3']); const m = o.match(/STRESS (\d+)\/(\d+) fooled (\d+)/); return m && m[1] === m[2] && m[3] === '0' ? null : o.split('\n').filter(l => !l.startsWith('✓')).join('\n'); }],
  ['video review tracker (synthetic fisheye footage)', () => { const o = run('vision.js'); const m = o.match(/(\d+)\/(\d+) vision checks/); return m && m[1] === m[2] ? null : o; }],
  ['fast combos the way pilots fly them (ramped rates, 0.1 s gaps, bank-to-bank rolls)', () => { const o = run('fastcombo.js'); const m = o.match(/(\d+)\/(\d+) fast-combo/); return m && m[1] === m[2] ? null : o; }],
  ['weekly: rotating Trick of the Week (pools, no repeats, totw.txt) and the weekly event\'s formats and standings', () => { const o = run('weekly.js', []); return /(\d+)\/\1 weekly checks/.test(o) ? null : o; }],
  ['daily K.W.A.D.: the day\'s four per map, named objects the bot is called on, the calculator\'s bonus', () => { const o = run('kwad.js'); const m = o.match(/(\d+)\/(\d+) daily K\.W\.A\.D\. checks/); return m && m[1] === m[2] ? null : o; }],
  ['disarm tricks: Disarm Flip / Roll / Spin, Dead Pirate Spin, Disarm Loop with the real physics', () => { const o = run('disarm.js'); const m = o.match(/(\d+)\/(\d+) disarm checks/); return m && m[1] === m[2] ? null : o; }],
  ['More Warehouse: the conveyor carries a quad, every gap open, nothing floating', () => { const o = run('belt.js'); return /all passed/.test(o) ? null : o; }],
  ['every map (builds, spawn clear, bot tricks on its own objects)', () => { const o = run('maps.js'); const m = o.match(/(\d+)\/(\d+) map checks/); return m && m[1] === m[2] ? null : o; }],
  ['trick library (signatures, Watcher vote, maybe calls)', () => { const o = run('library.js'); const m = o.match(/(\d+)\/(\d+) library checks/); return m && m[1] === m[2] ? null : o; }],
  ['the low graphics offer counts only unbroken flying', () => { const o = run('gfxoffer.js'); return (o.match(/^PASS/gm) || []).length === 4 ? null : o; }],
  ['review queue asks a second pilot about one-pilot tricks', () => { const o = run('secondpilot.js'); const m = o.match(/(\d+)\/(\d+) second-pilot checks/); return m && m[1] === m[2] ? null : o; }],
  ['labels pooled by consensus (full weight at 3 people)', () => { const o = run('consensus.js'); const m = o.match(/(\d+)\/(\d+) consensus checks/); return m && m[1] === m[2] ? null : o; }],
  ['who backs a learned change: supporters only, dissent and flyers apart', () => { const o = run('supporters.js'); return /(\d+)\/\1 supporter checks/.test(o) ? null : o; }],
  ['confidence floors: chosen afresh, held without any one person', () => { const o = run('floors.js'); return /(\d+)\/\1 floor checks/.test(o) ? null : o; }],
  ['community profile (every pilot\'s flying, under the pilot\'s own)', () => { const o = run('community.js'); const m = o.match(/(\d+)\/(\d+) community checks/); return m && m[1] === m[2] ? null : o; }],
  ['learning from review labels (looser only, never against a label)', () => { const o = run('learn.js'); const m = o.match(/(\d+)\/(\d+) learning checks/); return m && m[1] === m[2] ? null : o; }],
  ['Ship Drugs: every gap is really open (5 cm clear of every collider)', () => { const o = run('../tools/gapcheck.js', ['ship']); const m = o.match(/(\d+)\/(\d+) gaps clear/); return m && m[1] === m[2] ? null : o; }],
  ['Power Roll as pilots fly it (one loop with the roll at the top round an object; not a Rubik\'s Cube)', () => { const o = run('powerroll.js'); const m = o.match(/(\d+)\/(\d+) power roll checks/); return m && m[1] === m[2] ? null : o; }],
  ['Matty Twister by the book (the roll while over the object, the flip at once, out under it)', () => { const o = run('twister.js'); const m = o.match(/(\d+)\/(\d+) twister checks/); return m && m[1] === m[2] ? null : o; }],
  ['True Barani as pilots fly it (a juicy flick over the object, an inverted yaw, out under it the other way)', () => { const o = run('truebarani.js'); const m = o.match(/(\d+)\/(\d+) true barani checks/); return m && m[1] === m[2] ? null : o; }],
  ['Rare tricks read by the site\'s words at the pass back under (Immelmatt, Immelloop, Power Switch Tap, Stall 360 Rewind, 540 Half Matty, Power Flips)', () => { const o = run('sitemoves.js'); const m = o.match(/(\d+)\/(\d+) site move checks/); return m && m[1] === m[2] ? null : o; }],
  ['Matty Flips lap after lap round one object without stopping (every lap is its own trick; single ones, Twisters and 360s left alone)', () => { const o = run('mattylaps.js'); const m = o.match(/(\d+)\/(\d+) chained Matty lap checks/); return m && m[1] === m[2] ? null : o; }],
  ['A Roll gets inverted and comes back from it', () => { const o = run('rollcheck.js'); return /rollcheck: \d+ passed, 0 failed/.test(o) ? null : o; }],
  ['Corner Climb (a trippy on a building corner: swings each way, climbing; not flat with the sticks together, not in front of one face)', () => { const o = run('corner.js'); const m = o.match(/(\d+)\/(\d+) corner checks/); return m && m[1] === m[2] ? null : o; }],
  ['Orbits vs trippies round real trees (fast nose-down orbits, thick trunks)', () => { const o = run('orbits.js'); const m = o.match(/(\d+)\/(\d+) orbit checks/); return m && m[1] === m[2] ? null : o; }],
  ['Slackvegan City\'s subway: down the stairs, platforms, through the train', () => { const o = run('subway.js'); const m = o.match(/(\d+)\/(\d+) subway checks/); return m && m[1] === m[2] ? null : o; }],
  ['Battery life, brown-out and which packs fit which whoop', () => { const o = run('battery.js'); const m = o.match(/(\d+)\/(\d+) battery checks/); return m && m[1] === m[2] ? null : o; }],
  ['the Review queue on one screen: questions, labels, clips', () => { const o = run('hubq.js'); const m = o.match(/(\d+)\/(\d+) review queue screen checks/); return m && m[1] === m[2] ? null : o; }],
  ['combos in the labels: tiles cut between their tricks, order, chains', () => { const o = run('combos.js'); const m = o.match(/(\d+)\/(\d+) combo label checks/); return m && m[1] === m[2] ? null : o; }],
  ['3D mode: tricks flown from inverted are read in a mirrored frame', () => { const o = run('mode3d.js'); const m = o.match(/(\d+)\/(\d+) 3D mode checks/); return m && m[1] === m[2] ? null : o; }],
  ['Map Editor helpers: set, added, turned off; the relay cleans them alike', () => { const o = run('helpers.js'); const m = o.match(/(\d+)\/(\d+) helper checks/); return m && m[1] === m[2] ? null : o; }],
  ['Map Editor building blocks and the Empty Lot; the relay cleans blocks alike', () => { const o = run('blocks.js'); const m = o.match(/(\d+)\/(\d+) block checks/); return m && m[1] === m[2] ? null : o; }],
  ['Map Editor shapes: wedge, stairs, arch, tunnel, ball, cone; drag handles to reshape', () => { const o = run('shapes.js'); const m = o.match(/(\d+)\/(\d+) shape checks/); return m && m[1] === m[2] ? null : o; }],
  ['Map Editor building tools: face and edge snapping, My assets', () => { const o = run('build4.js'); const m = o.match(/(\d+)\/(\d+) building checks/); return m && m[1] === m[2] ? null : o; }],
  ['Map Editor layer: move, turn, scale, remove, add; tags and colliders follow', () => { const o = run('mapedit.js'); const m = o.match(/(\d+)\/(\d+) map edit checks/); return m && m[1] === m[2] ? null : o; }],
  ['Maverick Loop judged by its top (upright and backward over it, never on its back)', () => { const o = run('maverick.js'); const m = o.match(/(\d+)\/(\d+) maverick checks/); return m && m[1] === m[2] ? null : o; }],
  ['Barani as pilots fly it (front half loop, inverted half yaw, sloppy Matty out)', () => { const o = run('barani.js'); const m = o.match(/(\d+)\/(\d+) barani checks/); return m && m[1] === m[2] ? null : o; }],
  ['Bot replica: a checked trick re-flown from its recorded state with the recorded sticks', () => { const o = run('replica.js'); const m = o.match(/(\d+)\/(\d+) replica checks/); return m && m[1] === m[2] ? null : o; }],
  ['rates types: KISS by Betaflight\'s formula, ACTUAL and BETAFLIGHT unchanged', () => { const o = run('rates.js'); const m = o.match(/(\d+)\/(\d+) rates checks/); return m && m[1] === m[2] ? null : o; }],
  ['2S whoops, Angle mode and 3D mode with the real physics', () => { const o = run('modes.js'); const m = o.match(/(\d+)\/(\d+) mode and 2S checks/); return m && m[1] === m[2] ? null : o; }],
  ['pilot feedback flights (wall ride, inverted yaw spin @30°, trippy vs DRT, matty, split-S vs jump rope)', () => { const o = run('feedback.js'); const m = o.match(/(\d+)\/(\d+) pilot-feedback/); return m && m[1] === m[2] ? null : o; }],
  ['stress with air between segments (30° camera, pilot rates)', () => { const o = run('stress.js', ['--quick', '--seed=7', '--tilt=30', '--air=0.6', '--slow=1.3']); const m = o.match(/STRESS (\d+)\/(\d+) fooled (\d+)/); return m && m[1] === m[2] && m[3] === '0' ? null : o.split('\n').filter(l => !l.startsWith('✓')).join('\n'); }],
  ['stress with humanized (drifting, bobbing) bot flights', () => { const o = run('stress.js', ['--quick', '--seed=11', '--tilt=30', '--human=1']); const m = o.match(/STRESS (\d+)\/(\d+) fooled (\d+)/); return m && m[1] === m[2] && m[3] === '0' ? null : o.split('\n').filter(l => !l.startsWith('✓')).join('\n'); }],
  ['stress at 30° camera tilt', () => { const o = run('stress.js', ['--quick', '--seed=6', '--tilt=30']); const m = o.match(/STRESS (\d+)\/(\d+) fooled (\d+)/); return m && m[1] === m[2] && m[3] === '0' ? null : o.split('\n').filter(l => !l.startsWith('✓')).join('\n'); }],
  ['whoop feel (thrust vs BetaFPV figures, motor lag, hover, no coasting, ground cushion)', () => { const o = run('feel.js'); const m = o.match(/(\d+)\/(\d+) feel checks/); return m && m[1] === m[2] ? null : o.split('\n').filter(l => l.startsWith('✗')).join('\n') || o; }],
  ['every lap counts (N powerloops round a bar in a row are N calls)', () => { const o = run('laps.js'); const m = o.match(/(\d+)\/(\d+) lap checks/); return m && m[1] === m[2] ? null : o; }],
  ['big sweeping moves (slow open-air Mattys that climb 12 m)', () => { const o = run('sweep.js'); const m = o.match(/(\d+)\/(\d+) sweep checks/); return m && m[1] === m[2] ? null : o; }],
  ['prop inflow and figure of merit (momentum theory thrust, cq from ct)', () => { const o = run('inflow.js'); const m = o.match(/(\d+)\/(\d+) inflow checks/); return m && m[1] === m[2] ? null : o; }],
  ['inverted yaw tracking (a pass tracked while upside-down; not a spin, not the wrong way)', () => { const o = run('iyt.js'); const m = o.match(/(\d+)\/(\d+) inverted yaw tracking checks/); return m && m[1] === m[2] ? null : o; }],
  ['wall grip (a whoop pushed into a wall sticks; idle, it falls)', () => { const o = run('wallgrip.js'); const m = o.match(/(\d+)\/(\d+) wall grip checks/); return m && m[1] === m[2] ? null : o; }],
  ['air near surfaces: a wall draws a hovering whoop in, a ceiling lifts it a little, off = the physics as it was', () => { const o = run('surfaces.js'); return /(\d+)\/\1 surface checks/.test(o) ? null : o; }],
  ['long runs in pieces, idle squeezed out (flight telemetry)', () => { const o = run('pieces.js'); const m = o.match(/(\d+)\/(\d+) piece checks/); return m && m[1] === m[2] ? null : o; }],
  ['knowledge bot (Judge the Bot flies the trick library\'s confirmed examples)', () => { const o = run('knowledgebot.js'); const m = o.match(/(\d+)\/(\d+) knowledge bot checks/); return m && m[1] === m[2] ? null : o; }],
  ['half matty pendulum (three chained half mattys = one trick)', () => { const o = run('pendulum.js'); const m = o.match(/(\d+)\/(\d+) pendulum checks/); return m && m[1] === m[2] ? null : o; }],
  ['INFINITY LOOPS and BIG BEN: every 5 Powerloops / Matty Flips in a row is a 2000 × n bonus', () => { const o = run('chains.js'); const m = o.match(/(\d+)\/(\d+) chain bonus checks/); return m && m[1] === m[2] ? null : o; }],
  ['Train a trick: the bot\'s flights pass every step of their own trick, other tricks do not', () => { const o = run('coach.js'); return / pass every training step/.test(o) && !/✗ a /.test(o) ? null : o; }],
  ['Flight School: nine trainable lessons, each called in the Training Room, opened one by one', () => { const o = run('flightschool.js'); const m = o.match(/FLIGHT SCHOOL (\d+)\/(\d+)/); return m && m[1] === m[2] ? null : o; }],
  ['side loop vs jump rope vs double dutch (upside-down over the top, upright, a flick at the peak)', () => { const o = run('jumprope.js'); const m = o.match(/(\d+)\/(\d+) jump-rope checks/); return m && m[1] === m[2] ? null : o; }],
  ['no false tricks near obstacles', () => { const o = run('fpsweep.js'); return /tricks: \{\}/.test(o) ? null : o; }],
  ...['session-flips-rolls.json', 'upload-roll-x5.json', 'training-v1-flip.json'].map(f => [`replay fixture ${f}`, () => { const o = run('replay.js', [path.join(__dirname, 'fixtures', f)]); const m = o.match(/(\d+)\/(\d+) labels agree/); return m && m[1] === m[2] ? null : o; }]),
];
for (const [, fn] of checks) { try { fn(); } catch { /* the dry pass: only which suites are asked for */ } }
dry = false;
const jobsArg = process.argv.find(a => a.startsWith('--jobs=')), JOBS = process.argv.includes('--serial') ? 1 : Math.max(1, jobsArg ? +jobsArg.split('=')[1] : os.cpus().length);
const todo = [...WANT.entries()];
const one = ([k, [f, args]]) => new Promise(res => execFile('node', [path.join(__dirname, f), ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }, (err, so, se) => { OUT.set(k, { err, so, se }); res(); }));
(async () => {
  let n = 0; await Promise.all(Array.from({ length: JOBS }, async () => { while (n < todo.length) await one(todo[n++]); }));
  let bad = 0;
  for (const [name, fn] of checks) { let err; try { err = fn(); } catch (e) { err = String(e && e.stack || e); } console.log(`${err ? '✗' : '✓'} ${name}`); if (err) { bad++; console.log(String(err).split('\n').slice(0, 25).map(l => '    ' + l).join('\n')); } }
  console.log(bad ? `\n${bad} suite(s) failing` : '\nall suites passing'); process.exitCode = bad ? 1 : 0;
})();
