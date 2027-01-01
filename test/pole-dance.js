'use strict';
const assert = require('node:assert/strict');
const { S, world } = require('./lib');
require('../src/maneuvers');
const { make, detect } = globalThis.Maneuvers;

// Stretch the scripted Pole Dance's quick return. The first sweep now
// clears the single-award check just before the second one qualifies.
const single = make('Whiplash', world, 1, { tilt: 0, wobble: 0 });
const pair = make('Pole Dance', world, 1, { tilt: 0, wobble: 0 });
const start = single.Ta + single.Tw + 1;
const end = start + 1;
const second = t => pair.at(single.Ta + single.Tw + 0.25 + 0.35 + t);
const a = single.at(start), b = second(0);
const { add, sub, mul } = S;
const v = mul(sub(a.pos, single.at(start - 0.0001).pos), 1e4);
const w = mul(sub(second(0.0001).pos, b.pos), 1e4);

function at(t, span) {
  if (t < start) return single.at(t);
  if (t >= start + span) return second(t - start - span);
  // Preserve position, velocity and camera continuity on the return.
  const u = (t - start) / span, h = u * u * (3 - 2 * u);
  const p = add(mul(a.pos, 1 - h), mul(b.pos, h));
  const pos = add(p, add(mul(v, span * u * (1 - u) ** 2), mul(w, span * u * u * (u - 1))));
  const dot = a.q.w * b.q.w + a.q.x * b.q.x + a.q.y * b.q.y + a.q.z * b.q.z;
  const k = dot < 0 ? -h : h;
  const q = S.qnorm({ w: a.q.w * (1 - h) + b.q.w * k, ...add(mul(a.q, 1 - h), mul(b.q, k)) });
  return { pos, q };
}
const run = (T, span = 1) => detect({ T, at: t => at(t, span) }, world, 0);
const names = events => events.map(e => e.name);
const full = run(end + 7);
assert.deepEqual(names(full), ['Pole Dance']);
assert.deepEqual(names(full.det.callLog), ['Pole Dance']);
assert.equal(full.det.pendingAward(), undefined);
assert(full[0].t < 7, 'the pilot should not wait for the second single to settle');
const early = run(6.55);
assert.deepEqual(names(early), []);
assert.equal(early.det.pendingAward().name, 'Whiplash');
early.det.immelFinish();
early.det.immelFinish();
assert.deepEqual(names(early.det.drain()), ['Whiplash']);
assert.deepEqual(names(detect(single, world, 0)), ['Whiplash']);

// Force the combined name below its confidence floor. Both independently
// valid sweeps must still go through the ordinary Whiplash checks.
S.setCommunity({ format: 'pro-whooper-community/1', floor: { 'Pole Dance': 0.7 } });
try {
  assert.deepEqual(names(run(end + 7)), ['Whiplash', 'Whiplash']);
} finally {
  S.setCommunity(null);
}

// The wider return is still closing when the first single qualifies.
assert.deepEqual(names(run(12, 2.05)), ['Pole Dance']);
// Merely backing toward the pole from outside pass range shouldn't delay a single.
const exit = new S.TrickDetector(world);
exit.time = 4;
exit.lastD = { armed: true };
exit.passTr[0] = { dmin: 2.4, tc: 4 };
exit.backFrac = () => 1;
exit.out.push({ name: 'Whiplash', exec: 'CLEAN' });
exit.pdBegin({ poleObj: 0, claims: ['pass0'], t0: 0, tDone: 1 });
assert.deepEqual(names(exit.drain()), ['Whiplash']);
assert.equal(exit.pendingAward(), undefined);

// A quick pair takes the original pending route. Ending the flight
// during its arbitration window must settle it exactly once.
const quick = run(6.33, 0.5);
assert.deepEqual(names(quick), []);
assert.deepEqual(quick.det.provisional(), ['Pole Dance']);
quick.det.immelFinish(true);
quick.det.immelFinish(true);
assert.deepEqual(names(quick.det.drain()), ['Pole Dance']);
const mixed = run(6.33, 0.5);
mixed.det.pend.push({ name: 'Face Punch' });
mixed.det.immelFinish(true);
assert.deepEqual(names(mixed.det.drain()), ['Pole Dance']);
assert.deepEqual(mixed.det.provisional(), ['Face Punch']);
console.log('Pole Dance return and settlement passed');
