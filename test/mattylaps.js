// Matty Flips flown lap after lap round one object without stopping: every lap is its own trick (bob, 2026-12-24; `mattyLapTick` in
// src/sim.js). Synthetic: one long forward flip, the attitude log and the passes are given to the reader. node test/mattylaps.js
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
const W = S.buildPlayground(),
  [gate, other] = [W.objs.find(o => o.name === 'Swing Set'), W.objs.find(o => o.name === 'Monkey Bars')];
const LAP = 1.35,
  T0 = 1;
// `laps` laps from T0: `pitch` deg forward, `roll` and `yaw` deg a lap, upside down half way round, over at 40 % and back under at the end.
// The forward turn carries on past the last lap by `more` seconds (over the object again at 40 % of the next one).
function fly({ laps = 6, pitch = 310, roll = 180, yaw = 10, view = 100, low = -0.98, back = -0.8, more = 0.1, stopAt = 0, obj = () => gate, before = null }) {
  const d = new S.TrickDetector(W);
  d.watcher = null;
  d.attLog = [];
  const end = T0 + laps * LAP + more,
    n = t => Math.min(Math.max(0, t - T0), end - T0) / LAP;
  for (let t = 0; t <= end + 1; t += 0.01) {
    const k = n(t);
    d.attLog.push([t, (0.95 + low) / 2 + ((0.95 - low) / 2) * Math.cos(2 * Math.PI * k), 0, -roll * k, -pitch * k, yaw * k, -view * k, (roll + yaw) * k]);
  }
  const tok = { ax: 'P', dir: -1, raw: pitch, t0: T0, t1: end, inv: 0, n: 100, usedUntil: -9 };
  d.toks = [];
  d.cur = [null, tok, null];
  if (before) before(d);
  const X = [];
  for (let i = 0; i <= laps; i++) {
    const o = obj(i);
    if (T0 + (i + 0.4) * LAP <= end) X.push({ kind: 'O', obj: o.id, name: o.name, t: T0 + (i + 0.4) * LAP, dir: 1, fwdDot: -0.8, latDot: 0.1, upY: -0.9, upMin: -0.95 });
    if (i < laps) X.push({ kind: 'U', obj: o.id, name: o.name, t: T0 + (i + 1) * LAP, dir: -1, fwdDot: back, latDot: 0.1, upY: 0.94, upMin: 0.9 });
  }
  for (const c of X) {
    if (stopAt && c.t > T0 + stopAt * LAP + 0.05) d.cur = [null, null, null]; // the forward turn ended after that lap
    d.crossLog.push(c);
    d.time = c.t;
    d.mattyLapTick(c.t, d.crossLog.length - 1);
  }
  const got = d.drain().filter(e => e.name !== 'near');
  return { d, got, n: got.filter(e => e.name === 'Matty Flip').length };
}
{
  const { got, n, d } = fly({});
  ok('six laps without a stop: six Matty Flips', n === 6 && got.length === 6);
  ok('each on its object, clean, not a draft', got.every(e => e.obstacle === gate.name && e.exec === 'CLEAN' && !e.draft));
  ok('the first is said on the way over again, the rest as they come back under', Math.abs(got[0].t - (T0 + 1.4 * LAP)) < 0.02 && Math.abs(got[5].t - (T0 + 6 * LAP)) < 0.02);
  ok('the long flip is used up: nothing else is read from it', d.cur[1].usedUntil >= T0 + 6 * LAP - 0.01);
}
ok('two laps: two', fly({ laps: 2 }).n === 2);
ok('one lap that stops there is left to the ordinary Matty Flip rule', fly({ laps: 1, more: 0.1 }).n === 0);
ok('and one that goes over again in a new turn is too', fly({ laps: 1, more: 0.7, stopAt: 1 }).n === 0);
ok('the sloppy laps the pilot flew (250 deg of pitch, 245 of roll)', fly({ pitch: 252, roll: 243, view: 114 }).n === 6);
ok('flying forward under it (a Powerloop flown the other way): none', fly({ back: 0.8 }).n === 0);
ok('never on its back: none', fly({ low: 0.1 }).n === 0);
ok('a whole roll in each lap (Matty Twister): none', fly({ roll: 360 }).n === 0);
ok('a yaw spin in each lap (Matty 360): none', fly({ yaw: 200 }).n === 0);
ok('half a flip a lap (Half Mattys): none', fly({ pitch: 180 }).n === 0);
ok('a new object every lap is not a chain', fly({ obj: i => (i % 2 ? other : gate) }).n === 0);
{
  const { got } = fly({ before: d => (d.pend = [{ name: 'Half Matty', t0: T0 + 0.2, tDone: T0 + 1.3 * LAP, toks: [], spans: [] }]) });
  ok('a piece of a lap waiting to be said gives way', got.length === 6);
}
{
  const { n } = fly({ laps: 2, before: d => (d.callLog = [{ name: 'Matty Flip', t0: T0, t1: T0 + LAP }]) });
  ok('a lap already called is not called twice', n === 1);
}
{
  const { d } = fly({ laps: 2 }),
    u = d.crossLog.filter(c => c.kind === 'U').pop(),
    o = d.crossLog.filter(c => c.kind === 'O' && c.t < u.t).pop(),
    tok = { ax: 'P', dir: -1, raw: 73, t0: u.t, t1: u.t + 0.5, usedUntil: -9 };
  d.commit({ name: 'Matty Flip', t0: u.t, tDone: u.t + 0.5, part: [o, u], spans: [{ tok, a: u.t, b: u.t + 0.5 }], toks: [tok] }, u.t + 0.8);
  ok('the tail of the flip with the last lap\'s own passes is not one more lap', d.drain().length === 0 && tok.usedUntil > u.t);
}
console.log(`${pass}/${pass + fail} chained Matty lap checks`);
process.exit(fail ? 1 : 0);
