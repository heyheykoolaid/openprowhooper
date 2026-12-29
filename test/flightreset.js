// A new flight remembers nothing of the last one (ChatGPT found it, 2026-12-28: the same flight flown twice lost a real trick). The
// clock starts at 0 again at every reset, so samples, calls and due times kept from before were read as the new flight's own.
'use strict';
const fs = require('fs'), path = require('path');
require('../src/tricks.js'); require('../src/sim.js'); require('../src/maps.js');
const S = globalThis.Sim, read = f => JSON.parse(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), S.canonReviver);
S.setCommunity(read('community/profile.json')); S.setLibrary(read('library/library.json')); { const w = read('community/witness.json'); if (w.live) S.setWitness(w); }
let n = 0, good = 0; const ok = (what, x) => { n++; if (x) good++; console.log((x ? '✓ ' : '✗ ') + what); };
const P = S.buildDrone(S.PRESETS['Air65 Racing']), w = S.MAPS.clappy.build(), tree = w.objs.find(o => o.round && o.obstacle);

// a flight: flips, rolls and spins high in the air, or past a tree so that its over/under line turns toward the approach
function fly(det, moves, { at = [0, 25, 6], v = [0, 0, -2], cut = false } = {}) {
  const d = new S.Drone(P, S.defaultTune(), w); d.pos = S.v3(...at); d.vel = S.v3(...v); d.armed = true;
  const step = (k, rc) => { for (let i = 0; i < k; i++) { d.step(rc, 0.001); det.update(d, 0.001, rc); det.postStep(d); } };
  const calm = { thr: 0.42, roll: 0, pitch: 0, yaw: 0 }; step(300, calm);
  for (const [ax, dir] of moves) { let a = 0, k = 0; const i = { roll: 0, pitch: 1, yaw: 2 }[ax]; while (a < 345 && k++ < 2000) { step(1, { thr: 0.5, roll: 0, pitch: 0, yaw: 0, [ax]: dir }); a += Math.abs(d.pilotRates()[i]) * 0.001; } step(1000, calm); }
  if (cut) step(120, { thr: 0.5, roll: 1, pitch: 0, yaw: 0 }); // the flight is ended in the middle of a roll
  return det.drain().map(e => `${e.name} ${e.t.toFixed(3)} ${e.exec} ${e.clean}`).join(' | ');
}
// everything a detector holds, but the map itself, caches made from it, and what is kept on purpose (the pilot, the learned pace)
const KEPT = new Set(['world', 'nearW', 'nearPA', 'poles', 'corners', 'watcher', '_learned', '_learnOf', 'pilot', 'pilotOwn', 'pilotRate', 'community', '_camTilt', 'bridgePasses']);
const show = v => { const seen = new WeakSet(); return JSON.stringify(v, (k, x) => { if (k === 'world' || k === 'det') return undefined; if (x instanceof Set || x instanceof Map) return [...x]; if (x && typeof x === 'object') { if (seen.has(x)) return undefined; seen.add(x); } return x; }) ?? 'none'; };
const state = det => Object.fromEntries(Object.keys(det).filter(k => !KEPT.has(k)).map(k => [k, show(det[k])]));

const aim = show(tree.obstacle), near = { at: [tree.round.c.x - 9, 25, tree.round.c.z - 6], v: [3, 0, 2] };
const A = [['pitch', -1], ['roll', 1], ['yaw', 1]], B = [['roll', 1], ['roll', -1], ['pitch', -1]];
const det = new S.TrickDetector(w), fresh = state(det);
const first = fly(det, A, { ...near, cut: true }), turned = show(tree.obstacle) !== aim;
ok('the first flight is called (' + first + ')', /Flip/.test(first) && /Roll/.test(first));
ok('the first flight turned a tree\'s over/under line', turned);
det.reset();
const now = state(det), left = Object.keys(now).filter(k => now[k] !== (fresh[k] ?? 'none'));
ok('after a reset nothing of the last flight is left' + (left.length ? ': ' + left.join(', ') : ''), !left.length);
ok('the tree\'s line stands as it was built', show(tree.obstacle) === aim);
ok('the learned pace is kept', det.watcher.style.R > 0);
const want = fly(new S.TrickDetector(w), B), got = fly(det, B);
ok(`another flight is called as on a fresh start (${got})`, got === want && got.length > 0);
det.reset(); const again = fly(det, B); ok('the same flight again is called the same', again === want);
// a jump through a portal is the middle of one flight: what was called and the samples so far stay
{ const lib = det.lib, calls = det.callLog.length; det.resetMotion(); ok('a portal keeps the flight\'s samples and calls', calls > 0 && det.lib === lib && det.callLog.length === calls && !det.toks.length); }
console.log(`${good}/${n} flight reset checks`);
