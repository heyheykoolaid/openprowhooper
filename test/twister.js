// Matty Twister by the book (owner, 2026-11-24): over the object, a 360 roll WHILE over it, the Matty flip at once, out under the
// object. Synthetic: the measurements are given to matchObstacle directly. node test/twister.js
require('../src/tricks.js'); require('../src/sim.js'); const S = globalThis.Sim; let pass = 0, fail = 0;
const ok = (n, c) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };
const W = S.buildPlayground(), obj = W.objs.find(o => o.name === 'Swing Set'), top = obj.obstacle.over;
function det(y) { const d = new S.TrickDetector(W); d.watcher = null; d.fb = []; for (let i = 0; i <= 600; i++) { const t = i * 0.01; d.fb.push({ t, up: S.v3(0, 1, 0), f: S.v3(0, 0, -1), p: S.v3(0, typeof y === 'function' ? y(t) : y, -6), v: S.v3(0, 0, -3) }); } return d; }
const tok = (ax, dir, raw, t0, t1) => ({ ax, dir, raw, deg: Math.round(raw / 90) * 90, t0, t1, inv: false, n: 100 });
const cr = (kind, t, dir, fwdDot) => ({ kind, obj: obj.id, name: 'Swing Set', t, dir, upY: 0.95, fwdDot, latDot: 0.1 });
const name = r => r && r.name;
// over at 1.0 s; roll 1.0-1.6; flip 1.65-2.4; under (backward) at 2.6
let r = det(top + 0.6).matchObstacle([tok('R', 1, 360, 1.0, 1.6), tok('P', -1, 350, 1.65, 2.4)], [cr('O', 1.0, -1, 0.9), cr('U', 2.6, 1, -0.9)]); ok('over, roll over it, flip, under: Matty Twister', name(r) === 'Matty Twister');
r = det(top + 0.6).matchObstacle([tok('P', -1, 80, 0.8, 1.0), tok('R', 1, 360, 1.05, 1.65), tok('P', -1, 280, 1.7, 2.4)], [cr('O', 1.0, -1, 0.9), cr('U', 2.6, 1, -0.9)]); ok('with the pitch down first: Matty Twister', name(r) === 'Matty Twister');
r = det(top + 0.6).matchObstacle([tok('R', 1, 360, 3.2, 3.8), tok('P', -1, 350, 3.85, 4.6)], [cr('O', 1.0, -1, 0.9), cr('U', 4.8, 1, -0.9)]); ok('the roll made two seconds after passing over: not a Matty Twister', name(r) !== 'Matty Twister');
r = det(top + 0.6).matchObstacle([tok('R', 1, 360, -1.4, -0.8), tok('P', -1, 350, 1.2, 1.9)], [cr('O', 1.0, -1, 0.9), cr('U', 2.2, 1, -0.9)]); ok('the roll made well before reaching the object: not a Matty Twister', name(r) !== 'Matty Twister');
r = det(top + 0.6).matchObstacle([tok('R', 1, 360, 1.0, 1.6), tok('P', -1, 350, 2.6, 3.3)], [cr('O', 1.0, -1, 0.9), cr('U', 3.5, 1, -0.9)]); ok('a second between the roll and the flip: not a Matty Twister', name(r) !== 'Matty Twister');
r = det(top - 0.8).matchObstacle([tok('R', 1, 360, 1.0, 1.6), tok('P', -1, 350, 1.65, 2.4)], [cr('O', 1.0, -1, 0.9), cr('U', 2.6, 1, -0.9)]); ok('the roll made below the object\'s top: not a Matty Twister', name(r) !== 'Matty Twister');
// the owner's Twisters on Clappy's Crane Jib (2026-12-02): over it UPSIDE DOWN, the turn at the top read as roll AND yaw (a tilted
// camera splits it: 265 + 239), the flip in pieces (105 + 55), out under it flying backward
const crU = (kind, t, dir, fwdDot, upY) => ({ kind, obj: obj.id, name: 'Swing Set', t, dir, upY, upMin: upY, fwdDot, latDot: 0.1 });
const jibToks = () => [tok('Y', 1, 239, 0.95, 1.6), tok('R', -1, 265, 0.9, 2.0), tok('P', -1, 105, 1.75, 2.2), tok('P', -1, 55, 2.45, 2.75)];
r = det(top + 2).matchObstacle(jibToks(), [crU('O', 1.15, 1, 0.8, -0.8), crU('U', 3.0, -1, -0.7, 0.8)]); ok('turn split between roll and yaw, flip in pieces: Matty Twister', name(r) === 'Matty Twister');
r = det(top + 2).matchObstacle(jibToks(), [crU('O', 1.15, 1, 0.8, 0.9), crU('U', 3.0, -1, -0.7, 0.8)]); ok('over the top upright: not the Twister witness', name(r) !== 'Matty Twister');
r = det(top + 2).matchObstacle(jibToks(), [crU('O', 1.15, 1, 0.8, -0.8), crU('U', 3.0, -1, 0.7, 0.8)]); ok('out under it flying forward: not a Matty Twister', name(r) !== 'Matty Twister');
r = det(top + 2).matchObstacle([tok('Y', 1, 120, 0.95, 1.6), tok('R', -1, 100, 0.9, 2.0), tok('P', -1, 105, 1.75, 2.2), tok('P', -1, 55, 2.45, 2.75)], [crU('O', 1.15, 1, 0.8, -0.8), crU('U', 3.0, -1, -0.7, 0.8)]); ok('half a turn at the top: not a Matty Twister', name(r) !== 'Matty Twister');
r = det(top + 2).matchObstacle([...jibToks(), tok('P', 1, 200, 1.2, 1.9)], [crU('O', 1.15, 1, 0.8, -0.8), crU('U', 3.0, -1, -0.7, 0.8)]); ok('a loop the other way in it: not a Matty Twister', name(r) !== 'Matty Twister');
// the owner's Twisters on the Crane Counter-jib (2026-12-02, camera 30 deg): the gyro cut the turn into a big yaw and almost no roll, but
// about the camera's line of sight it was a full turn (276-353 deg): the witness reads that from the attitude log (cols 6-7)
{
  const att = (d, a, b, view, all) => { d.attLog = []; for (let i = 0; i <= 600; i++) { const t = i * 0.01, k = Math.min(1, Math.max(0, (t - a) / (b - a))); d.attLog.push([t, 0, 0, 0, 0, 0, view * k, all * k]); } return d; };
  const yawToks = () => [tok('Y', 1, 308, 0.95, 1.7), tok('R', -1, 40, 1.1, 1.3), tok('P', -1, 104, 1.6, 2.1), tok('P', -1, 120, 2.2, 2.7)];
  r = att(det(top + 2), 0.95, 1.75, 330, 360).matchObstacle(yawToks(), [crU('O', 1.15, 1, -0.8, -0.85), crU('U', 3.0, -1, -0.9, 0.8)]);
  ok('turn read as yaw, a full turn about the line of sight: Matty Twister', name(r) === 'Matty Twister');
  r = att(det(top + 2), 0.95, 1.75, 165, 330).matchObstacle(yawToks(), [crU('O', 1.15, 1, -0.8, -0.85), crU('U', 3.0, -1, -0.9, 0.8)]);
  ok('a flat yaw spin upside down (half of it about the line of sight): not a Matty Twister', name(r) !== 'Matty Twister');
  r = att(det(top + 2), 0.95, 1.75, 330, 360).matchObstacle(yawToks(), [crU('O', 1.15, 1, -0.8, -0.85), crU('U', 3.0, -1, -0.9, 0.41)]);
  ok('still a little pitched as it passes under (up 0.41): Matty Twister', name(r) === 'Matty Twister');
  { const d = att(det(top + 2), 0.95, 1.75, 330, 360); d.toks = [tok('Y', 1, 308, 0.95, 1.7), tok('R', -1, 40, 1.1, 1.3), tok('P', -1, 104, 1.6, 2.1)]; d.cur = [null, { ax: 'P', dir: -1, raw: 60, t0: 2.2, t1: 2.9 }, null];
    r = d.matchObstacle(d.toks, [crU('O', 1.15, 1, -0.8, -0.85), crU('U', 3.0, -1, -0.9, 0.8)]);
    ok('the flip still going at the pass under counts so far: Matty Twister', name(r) === 'Matty Twister'); }
  const side = (kind, t, dir, fwdDot, upY) => ({ ...crU(kind, t, dir, fwdDot, upY), latDot: 0.99 });
  r = att(det(top + 2), 0.95, 1.75, 300, 340).matchObstacle(yawToks(), [side('O', 1.15, 1, 0.1, -0.98), crU('U', 3.0, -1, -0.9, 0.8)]);
  ok('over it sideways, a full turn about the line of sight: Matty Twister', name(r) === 'Matty Twister');
  r = det(top + 2).matchObstacle(jibToks(), [side('O', 1.15, 1, 0.1, -0.98), crU('U', 3.0, -1, -0.7, 0.8)]);
  ok('over it sideways, no turn about the line of sight on record: not the Twister witness', name(r) !== 'Matty Twister');
}
// a Forani's inverted turn has to be a yaw: 200+ deg of roll inside it is a twist (the owner's Crane Jib Twister was called a Forani)
{
  const d = new S.TrickDetector(W), tk = (ax, dir, raw, t0, t1) => ({ ax, dir, raw, t0, t1, deg: 180, inv: true, n: 100 });
  const att = roll => { d.attLog = []; for (let i = 0; i <= 300; i++) { const t = i * 0.01; d.attLog.push([t, -0.9, 0, roll * Math.min(1, Math.max(0, t - 1)), 0, 0, 0, 0]); } };
  const fo = () => d.watcher.pre('Forani', { toks: [tk('P', -1, 180, 0.5, 1), tk('Y', 1, 180, 1, 2), tk('P', -1, 180, 2, 2.6)] });
  att(250); ok('a Forani whose yaw carried 250 deg of roll: refused', fo() === false);
  att(30); ok('a Forani with a plain inverted yaw: allowed', fo() === true);
}
// passes over a tall thing count higher above it (the jib's over line is 36.9 m; the owner crossed it 10 m above)
{
  const W2 = { objs: [{ id: 1, name: 'Tall Beam', kind: 'overunder', prims: [], vis: [], obstacle: { a: S.v3(-5, 0, 0), b: S.v3(5, 0, 0), under: 35.4, over: 36.9 } }], prims: [], zones: [] };
  const pass = h => { const d = new S.TrickDetector(W2); d.watcher = null; const q = { pos: S.v3(0, h, -1), vel: S.v3(0, 0, 5), fwd: () => S.v3(0, 0, 1), right: () => S.v3(1, 0, 0), up: () => S.v3(0, -1, 0) }; d.trackCrossings(q, 0); q.pos = S.v3(0, h, 1); d.trackCrossings(q, 0.4); return d.crossLog.map(c => c.kind).join(''); };
  ok('10 m over a 37 m beam is a pass over it', pass(46.9) === 'O');
  ok('15 m over it is not', pass(51.9) === '');
  const W3 = { objs: [{ id: 1, name: 'Bar', kind: 'overunder', prims: [], vis: [], obstacle: { a: S.v3(-5, 0, 0), b: S.v3(5, 0, 0), under: 1.8, over: 2.0 } }], prims: [], zones: [] };
  const pass3 = h => { const d = new S.TrickDetector(W3); d.watcher = null; const q = { pos: S.v3(0, h, -1), vel: S.v3(0, 0, 5), fwd: () => S.v3(0, 0, 1), right: () => S.v3(1, 0, 0), up: () => S.v3(0, 1, 0) }; d.trackCrossings(q, 0); q.pos = S.v3(0, h, 1); d.trackCrossings(q, 0.4); return d.crossLog.map(c => c.kind).join(''); };
  ok('a 2 m bar keeps the 7 m ceiling', pass3(8.5) === 'O' && pass3(9.5) === '');
}
console.log(`${pass}/${pass + fail} twister checks`); process.exit(fail ? 1 : 0);
