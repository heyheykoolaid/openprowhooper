// Half Matty and Immelmann need the whoop the right way up when each half starts (bob, 2026-12-24, on two moves he judged "not
// movements that match a trick in our game"; `rightWayUp`, WAY_* in src/sim.js). node test/wayup.js
require('../src/tricks.js');
require('../src/sim.js');
const S = globalThis.Sim;
let pass = 0,
  fail = 0;
const ok = (n, c) => {
  if (c) pass++;
  else {
    fail++;
    console.log('FAIL', n);
  }
};
const W = S.buildPlayground();
// attitude by up.y: 1 upright, -1 on its back. nose: how far the nose points up (1 = on its tail)
const at = (up, nose = 0) => {
  const n = Math.hypot(up, nose, 0.02);
  return { up: { x: 0.02 / n, y: up / n, z: nose / n }, f: { x: 0, y: nose / n, z: up / n } };
};
const tok = (ax, dir, raw, t0, t1) => ({ ax, dir, raw, t0, t1, inv: 0.5, n: 100, rateSum: 1, rateSq: 1, maxGap: 0 });
// keys: [time, up.y, nose]; the attitude is the last key's at or before a time
function allowed(name, toks, keys, tilt = 0) {
  const d = new S.TrickDetector(W);
  d.camTilt = tilt;
  d.fb = [];
  for (let t = 0; t <= 4; t += 0.01) {
    const k = keys.filter(k => k[0] <= t + 1e-9).pop();
    d.fb.push({ t, p: { x: 0, y: 5, z: 0 }, v: { x: 0, y: 0, z: 3 }, ...at(k[1], k[2] || 0) });
  }
  d.time = 4;
  return d.rightWayUp({ name, toks });
}
const hm = [tok('R', 1, 180, 1, 1.5), tok('P', -1, 180, 1.7, 2.3)];
const im = [tok('P', 1, 180, 1, 1.6), tok('R', 1, 180, 1.8, 2.2)];
ok('a Half Matty: upright, half roll onto its back, forward flip out', allowed('Half Matty', hm, [[0, 1], [1.4, -1], [2.2, 1]]));
ok('rolled from its back to upright, then flipped onto its back: not one', !allowed('Half Matty', hm, [[0, -1], [1.4, 1], [2.2, -1]]));
ok('a full roll upright again before the flip: not one', !allowed('Half Matty', hm, [[0, 1], [1.2, -1], [1.6, 1], [2.2, -1]]));
ok('an Immelmann: over onto its back, then the half roll', allowed('Immelmann', im, [[0, 1], [1.5, -1], [2.1, 1]]));
ok('rolled while stood on its tail, camera at the sky: not one', !allowed('Immelmann', im, [[0, 1], [1.5, 0.05, 1], [2.1, 1]], 25));
ok('rolled from upright: not one', !allowed('Immelmann', im, [[0, 1], [1.2, -1], [1.6, 1]]));
// a 45 deg camera sees the horizon upside down while the body is still 45 deg short of flat
ok('a high camera starts the roll early, its horizon already level', allowed('Immelmann', im, [[0, 1], [1.5, -0.7, 0.7], [2.1, 1]], 45));
ok('other tricks are not asked', allowed('Matty Flip', hm, [[0, -1]]));
{
  const d = new S.TrickDetector(W);
  d.fb = [];
  ok('nothing recorded: not refused', d.rightWayUp({ name: 'Immelmann', toks: im }) && d.rightWayUp({ name: 'Half Matty', toks: hm }));
}
// refused: no call at all, its rotations are used up (no other name for the pieces), and a Half Matty chain starts over
for (const right of [true, false]) {
  const d = new S.TrickDetector(W);
  d.watcherOn = false;
  d.time = 2.5;
  d.attLog = [];
  d.fb = [];
  for (let t = 0; t <= 2.5; t += 0.01) d.fb.push({ t, p: { x: 0, y: 5, z: 0 }, v: { x: 0, y: 0, z: 3 }, ...at(t < 1.4 === right ? 1 : -1) });
  const toks = hm.map(k => ({ ...k, usedUntil: 0 }));
  const p = { name: 'Half Matty', toks, spans: toks.map(tok => ({ tok, a: tok.t0, b: tok.t1 })), t0: 1, tDone: 2.3, err: 0.1 };
  d.pend = [p];
  d.hmChain = [{ t0: 0, t1: 0.5 }];
  d.commit(p, 2.5);
  const named = d.out.filter(e => e.name !== 'near').map(e => e.name);
  ok(right ? 'the right way up: called' : 'the wrong way up: no name', right ? named.join() === 'Half Matty' : !named.length);
  ok('its rotations are used up either way', toks.every(k => k.usedUntil >= k.t1));
  if (!right) ok('the chain starts over', d.hmChain.length === 0);
}
console.log(`wayup: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
