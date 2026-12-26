// Barani as pilots really fly it. node test/barani.js
// The rotations and object passes below are the numbers the detector measured on a pilot's labelled Barani (shared
// flight, 2026-11-17; derived numbers only, not the flight): a half loop up IN FRONT of a tree (no pass under first), a
// ~140° yaw upside-down over it, then a sloppy ~265° Matty (read as two pieces) out under it flying backward. The game
// called it a Matty Flip. Near-misses must keep their names.
require('../src/tricks.js'); require('../src/sim.js'); const S = globalThis.Sim;
const world = S.buildPlayground(), tree = world.objs.find(o => o.obstacle && o.round) || world.objs.find(o => o.obstacle);
let ok = 0, n = 0; const check = (name, pass, extra = '') => { n++; if (pass) ok++; console.log(`${pass ? '✓' : '✗'} ${name}${extra ? '  ' + extra : ''}`); };
const tok = (ax, dir, raw, inv, t0, t1) => ({ ax, dir, raw, inv, t0, t1, n: 100 });
const pass = (kind, dir, t, fwdDot, upY) => ({ kind, dir, t, fwdDot, upY, latDot: 0.2, spd: 7, obj: tree.id, name: tree.name });
function call(toks, crosses) { const det = new S.TrickDetector(world); det.watcher = null; const m = det.matchObstacle(toks, crosses); return m ? m.name : null; }
const over = pass('O', -1, 9.54, 0.98, -0.86), under = pass('U', 1, 10.99, -0.99, 0.86);
// as measured: P+169, Y-136 upside-down, then P-153 (upside-down) and P-112 merged by the detector into one pitch
const real = [tok('P', 1, 169, false, 8.98, 9.58), tok('Y', -1, 136, true, 9.46, 10.02), tok('P', -1, 265, false, 10.0, 12.05)];
check('the real Barani: front half loop, inverted half yaw, sloppy Matty out', call(real, [over, under]) === 'Barani', call(real, [over, under]));
check('the same with the pieces flown cleanly (180 / 180 / 180)', call([tok('P', 1, 180, false, 9, 9.5), tok('Y', 1, 180, true, 9.5, 10), tok('P', -1, 180, false, 10, 10.8)], [over, under]) === 'Barani');
check('the textbook version (under, over, under) still counts', call(real, [pass('U', -1, 8.6, 0.98, 0.9), pass('O', 1, 9.54, -0.98, -0.86), pass('U', -1, 10.99, -0.99, 0.86)]) === 'Barani');
// near-misses
check('no yaw on top: a Matty Flip, not a Barani', call([tok('P', -1, 350, false, 9, 10.5)], [over, under]) === 'Matty Flip', call([tok('P', -1, 350, false, 9, 10.5)], [over, under]));
check('the yaw happened upright: not a Barani', call([tok('P', 1, 169, false, 8.98, 9.58), tok('Y', -1, 136, false, 9.46, 10.02), tok('P', -1, 265, false, 10, 12)], [over, under]) !== 'Barani');
check('it finished flying forward: not a Barani', call(real, [over, pass('U', 1, 10.99, 0.9, 0.86)]) !== 'Barani');
// House's Track Loop: a ring you go over and through (bob, 2026-12-26: "Track loop! It should count!"). A Barani flown round its top,
// with pilots' big arcs well above it, counts only when the way back is through the ring itself.
require('../src/maps.js');
const house = S.MAPS.house.build(), loop = house.objs.find(o => o.name === 'Track Loop'), hole = house.objs.find(o => o.name === 'Through the Loop');
const R = loop.obstacle.over / 2, C = { x: (loop.obstacle.a.x + loop.obstacle.b.x) / 2, y: R, z: loop.obstacle.a.z };
// through the ring, over it on its back, back through it: x / y are metres from the ring's middle at each crossing
function round({ inX = 0, overX = 0, h = 12, up = -1, at = 2, rev = false, out = true, outX = 0, outY = 0 } = {}) {
  const det = new S.TrickDetector(house), s = rev ? -1 : 1; det.nearObjs = () => [loop, hole];
  const step = (t, dx, y, side, u) => det.trackCrossings({ pos: S.v3(C.x + dx, y, C.z + side * s * 0.05), vel: S.v3(0, 0, side * s * 5), up: () => S.v3(0, u, 0), right: () => S.v3(u, 0, 0), fwd: () => S.v3(0, 0, t > at ? -s : s) }, t);
  step(0, inX, C.y, -1, 1); step(0.1, inX, C.y, 1, 1); step(at, overX, h, -1, up); if (out) step(at + 1.45, outX, C.y + outY, 1, 1);
  return det.crossLog;
}
const seen = o => round(o).filter(c => c.obj === loop.id).map(c => c.kind).join('');
const loopCall = o => call(real, round(o).filter(c => c.obj === loop.id).map(c => ({ ...c, t: c.t + 7.54 })));
check('Track Loop: through, over, through is under, over, under, both ways round', seen({ h: 5 }) === 'UOU' && seen({ h: 5, rev: true }) === 'UOU', seen({ h: 5 }));
check('Track Loop: flying through it still scores its gap', round().filter(c => c.obj === hole.id && c.kind === 'G').length === 2);
check('Track Loop: a Barani round it is called, low or in a big arc', loopCall({ h: 5 }) === 'Barani' && loopCall() === 'Barani', loopCall());
check('Track Loop: a big arc must be on its back, over the ring, soon after going through it', seen({ up: 1 }) === 'UU' && seen({ overX: R * 1.05 }) === 'UU' && seen({ at: 5 }) === 'UU' && seen({ inX: R * 1.05 }) === 'U');
check('Track Loop: no Barani without coming back through it', loopCall({ out: false }) !== 'Barani');
for (const s of [-1, 1]) {
  check(`Track Loop: back just inside the ring counts, beside it does not (${s})`, loopCall({ outX: s * R * 0.9 }) === 'Barani' && loopCall({ outX: s * R * 1.05 }) !== 'Barani');
  check(`Track Loop: past the ring's round corner is not through it (${s})`, seen({ outX: s * R * 0.8, outY: -R * 0.8 }) === 'UO');
}
console.log(`\n${ok}/${n} barani checks`); if (ok !== n) process.exit(1);
