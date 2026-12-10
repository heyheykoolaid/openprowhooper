// True Barani as pilots fly it (owner and toasty.fpv's labels, 2026-12-02, Haunt's coaster track): over the object the juicy flick
// (a half roll with the nose going forward) puts it on its back, an inverted yaw follows, and it comes out under the same object the
// other way. Synthetic: the attitude log (attLog: t, up, total, roll, pitch, yaw) and the passes are given to matchObstacle. node test/truebarani.js
require('../src/tricks.js'); require('../src/sim.js'); const S = globalThis.Sim; let pass = 0, fail = 0;
const ok = (n, c) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };
const W = S.buildPlayground(), obj = W.objs.find(o => o.name === 'Swing Set');
const ramp = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
// flick 1.0-1.4 (roll fR, pitch fP); upside down; inverted yaw iY (and roll iR) 1.5-2.6 while coming upright by 2.6
function det({ fR = 160, fP = -50, iY = -170, iR = -60, iP = 0 } = {}) {
  const d = new S.TrickDetector(W); d.watcher = null; d.attLog = [];
  for (let i = 0; i <= 400; i++) {
    const t = i * 0.01, f = ramp(t, 1.0, 1.4), g = ramp(t, 1.5, 2.6);
    const up = t < 1.0 ? 0.9 : t < 1.4 ? 0.9 - 1.75 * f : t < 1.5 ? -0.85 : -0.85 + 1.6 * g;
    d.attLog.push([t, up, 0, fR * f + iR * g, fP * f + iP * g, iY * g, 0, 0]);
  }
  return d;
}
const tok = (ax, dir, raw, t0, t1) => ({ ax, dir, raw, deg: Math.round(raw / 90) * 90, t0, t1, inv: false, n: 100 });
const cr = (kind, t, dir, fwdDot, upY) => ({ kind, obj: obj.id, name: 'Swing Set', t, dir, upY, upMin: upY, fwdDot, latDot: 0.1 });
const toks = () => [tok('R', 1, 160, 1.0, 1.4), tok('Y', -1, 170, 1.5, 2.6)];
const name = r => r && r.name;
const run = (o, crs, log) => { const d = det(o); if (log) d.crossLog = log; return name(d.matchObstacle(toks(), crs || [cr('O', 1.4, 1, 0.9, -0.85), cr('U', 2.9, -1, -0.9, 0.8)])); };
ok('flick over it, inverted yaw, out under it: True Barani', run({}) === 'True Barani');
ok('the yaw running on with roll beside it (owner\'s first one: yaw 85, roll 129): True Barani', run({ iY: -101, iR: -153 }) === 'True Barani');
ok('a plain half roll in, no forward pitch (a Split Yaw\'s): not a True Barani', run({ fP: 0 }) !== 'True Barani');
ok('hardly any yaw upside down: not a True Barani', run({ iY: -40, iR: 120 }) !== 'True Barani');
ok('over the top upright: not a True Barani', run({}, [cr('O', 1.4, 1, 0.9, 0.9), cr('U', 2.9, -1, -0.9, 0.8)]) !== 'True Barani');
ok('out under it the same way it went over: not a True Barani', run({}, [cr('O', 1.4, 1, 0.9, -0.85), cr('U', 2.9, 1, -0.9, 0.8)]) !== 'True Barani');
ok('the pass under four seconds later: not a True Barani', run({}, [cr('O', 1.4, 1, 0.9, -0.85), cr('U', 5.5, -1, -0.9, 0.8)]) !== 'True Barani');
// the book's version (bob, 2026-12-10: "add the book version, keep yours"): a Juicy Flick (pitch forward onto its back), a 180 inverted
// yaw, the second half of a powerloop (pitch back) out under the object flying forward
const BOOK = { fR: 10, fP: -170, iY: -180, iR: 0, iP: 170 }, bookOut = [cr('O', 1.4, 1, 0.9, -0.85), cr('U', 2.9, -1, 0.9, 0.8)];
ok('book: pitch flick, 180 inverted yaw, pitch back out flying forward: True Barani', run(BOOK, bookOut) === 'True Barani');
ok('book flick but out by a Matty (pitch forward, flying backward): not a True Barani', run({ ...BOOK, iP: -170 }, [cr('O', 1.4, 1, 0.9, -0.85), cr('U', 2.9, -1, -0.9, 0.8)]) !== 'True Barani');
ok('book flick, powerloop half out, but flying backward under it: not a True Barani', run(BOOK, [cr('O', 1.4, 1, 0.9, -0.85), cr('U', 2.9, -1, -0.9, 0.8)]) !== 'True Barani');
ok('book flick with a whole inverted yaw spin: not a True Barani', run({ ...BOOK, iY: -360 }, bookOut) !== 'True Barani');
ok('rolled flick, yaw capped near 270: a 330 yaw is not a True Barani', run({ iY: -330, iR: -60 }) !== 'True Barani');
// a maverick's way up (RodFPV's Mavvy Rolls on the footbridge were read as True Baranis): under it flying forward, over it travelling backward
const mavLog = [cr('U', 0.3, -1, 0.95, 0.95), cr('O', 1.4, 1, -0.95, -0.85), cr('U', 2.9, -1, -0.9, 0.8)];
ok('under it flying forward, then over it backward: a maverick, not a True Barani', run({}, [cr('O', 1.4, 1, -0.95, -0.85), cr('U', 2.9, -1, -0.9, 0.8)], mavLog) !== 'True Barani');
console.log(`${pass}/${pass + fail} true barani checks`); process.exit(fail ? 1 : 0);
