'use strict';
// Controlled uprights in both directions. The roll completes before the
// detector settles the earlier Orbit. Check names, order and elapsed time.
const assert = require('node:assert/strict');
const { S } = require('./lib');
const world = S.buildPlayground(),
  yaw = S.v3(0, 1, 0),
  Z = S.v3(0, 0, -1),
  X = S.v3(1, 0, 0);
const result = [];
for (const spin of [-1, 1])
  for (const turn of [-1, 1])
    for (const tilt of [0, 35])
      for (const kind of ['roll', 'partial', 'pitch', 'early', 'same', 'twice', 'still', 'continue']) {
        const moving = kind !== 'still',
          rows = [],
          start = kind === 'early' ? 1.48 : 2.03;
        const max = kind === 'partial' ? 180 : kind === 'twice' ? 720 : kind === 'same' ? 0 : 360;
        for (let i = 0; i <= 660; i++) {
          const t = i * 0.01,
            theta = turn * Math.min(t, kind === 'continue' ? 4 : 2) * Math.PI;
          const duration = kind === 'twice' ? 0.8 : 0.58;
          const phi = ((spin * max * Math.PI) / 180) * Math.min(1, Math.max(0, (t - start) / duration));
          const base = S.qmul(S.qaxis(yaw, Math.PI / 2 - theta), S.qaxis(X, (-tilt * Math.PI) / 180));
          const q = S.qmul(base, S.qaxis(kind === 'pitch' ? X : Z, phi));
          const radius = 2 + (moving && kind !== 'continue' ? Math.min(4, Math.max(0, (t - 2) * 4)) : 0);
          const rate = t >= start && t < start + duration ? (max * spin) / duration : 0;
          rows.push([
            t,
            -14 + radius * Math.cos(theta),
            2,
            -16 + radius * Math.sin(theta),
            q.w,
            q.x,
            q.y,
            q.z,
            kind === 'pitch' ? 0 : rate,
            kind === 'pitch' ? rate : 0,
            t < (kind === 'continue' ? 4 : 2) ? 180 * turn : 0,
            0.35,
            0,
            1,
            0
          ]);
        }
        const out = S.replayTrace(rows, {
          world,
          camTilt: tilt,
          tail: 0,
          debug: false,
          hook(d) {
            d.poles = [{ id: 1, objId: 1, name: 'post', x: -14, z: -16, y0: 0, y1: 6, point: y => S.v3(-14, y, -16) }];
          }
        });
        result.push({ spin, turn, tilt, kind, calls: out.events.map(e => [e.name, e.laps || 0, e.clean, e.t, e.latency]) });
      }

for (const { calls, kind } of result) {
  assert.equal(calls[0][0], 'Orbits');
  assert.equal(calls[0][1], kind === 'continue' ? 2 : 1);
  if (['roll', 'twice', 'still'].includes(kind)) {
    assert.equal(calls.length, 2);
    assert.equal(calls[1][0], kind === 'twice' ? 'Double Roll' : 'Roll');
    assert(calls[1][3] > calls[0][3]);
    // A stationary roll may still turn into a Stall 360 Rewind.
    assert.equal(calls[1][4] < 1, kind !== 'still');
  } else assert.equal(calls.length, 1);
}

// A partial inverted approach must not erase the following full upright lap.
// Exercise both orders without prescribing how to value fractional laps.
require('../src/maps');
require('../src/maneuvers');
const { faceQ, pitchQ, rollQ } = globalThis.Maneuvers._h;
const clappy = S.MAPS.clappy.build();
const mast = new S.TrickDetector(clappy).poles.find(p => p.name === 'Crane Mast');
for (const invertedFirst of [true, false]) {
  const rows = [];
  let prev;
  for (let i = 0; i <= 540; i++) {
    const turns = Math.min(i / 200, 1.7);
    const a = turns * 2 * Math.PI,
      x = Math.cos(a) * 1.6,
      z = Math.sin(a) * 1.6;
    const mix = Math.min(1, Math.max(0, (turns - (invertedFirst ? 0.6 : 1.1)) / 0.2 + 0.5));
    const bank = Math.PI * (invertedFirst ? 1 - mix : mix);
    const q = S.qmul(faceQ(S.v3(-x, 0, -z)), S.qmul(pitchQ(-Math.PI / 6), rollQ(bank)));
    if (prev && prev.w * q.w + prev.x * q.x + prev.y * q.y + prev.z * q.z < 0) for (const k of ['x', 'y', 'z', 'w']) q[k] *= -1;
    const r = prev ? S.qmul({ w: prev.w, x: -prev.x, y: -prev.y, z: -prev.z }, q) : S.v3(0, 0, 0);
    const h = Math.hypot(r.x, r.y, r.z);
    const scale = h ? (2 * Math.atan2(h, r.w) * 180) / Math.PI / 0.01 / h : 0;
    rows.push([i / 100, mast.x + x, 0.3, mast.z + z, q.w, q.x, q.y, q.z, -r.z * scale, r.x * scale, -r.y * scale, 0.36, 0, 1, 0]);
    prev = q;
  }
  const { events } = S.replayTrace(rows, { world: clappy, camTilt: 30, tail: 0, debug: false });
  assert.deepEqual(
    events.map(e => e.name),
    ['Orbits']
  );
  assert(events[0].laps >= 1);
}

// Direct guard probes for interrupted, claimed and ambiguous movement.
const d = new S.TrickDetector(world);
const fixture = () => ({
  L: { name: 'Orbits', lastPaidAt: 1, t1: 2 },
  k: { ax: 'R', raw: 360, t0: 1.2, t1: 1.8, usedUntil: -1e9 },
  reason: 'exit',
  bailed: false
});
const list = {
  claimed: s => (s.k.usedUntil = 1.6),
  earlier: s => (s.k.t0 = 0.99),
  late: s => (s.k.t1 = 2.1),
  half: s => (s.k.raw = 180),
  pitch: s => (s.k.ax = 'P'),
  yaw: s => (s.k.ax = 'Y'),
  bail: s => (s.bailed = true),
  reverse: s => (s.reason = 'reverse'),
  trippy: s => (s.L.name = 'Trippy Spin'),
  unpaid: s => (s.L.lastPaidAt = null),
  active: s => (d.cur = [{ raw: 22 }]),
  competing: s => (d.pend = [{}]),
  contact: s => (d.contacts = [{ t: 1.35 }]),
  under: s => (d.crossLog = [{ t: 1.1, kind: 'U' }]),
  over: s => (d.crossLog = [{ t: 0.7, kind: 'O' }]),
  unstable: s => (d.stableTimingExit = () => false)
};
for (const key of ['eligible', ...Object.keys(list)]) {
  const s = fixture();
  Object.assign(d, { toks: [s.k], time: 2, cur: [], pend: [], contacts: [], crossLog: [], stableTimingExit: () => true });
  if (list[key]) list[key](s);
  assert.equal(d.exitRollToken(s.L, s.reason, s.bailed), key === 'eligible' ? s.k : null, key);
}
for (const [x, y, z, outside] of [
  [1.6, 0, 0, false],
  [1.61, 0, 0, true],
  [1, 0, 1.3, true],
  [0, 1.6, 0, false],
  [0, 1.61, 0, true]
]) {
  d.fbIn = () => [{ p: { x: 0, y: 0, z: 0 } }, { p: { x, y, z } }, { p: { x: 0, y: 0, z: 0 } }];
  assert.equal(d.outsideStallRange(1, 2), outside);
}
d.fbIn = () => [];
assert(!d.outsideStallRange(1, 2));
console.log(result.length + ' Orbit exit checks passed');
