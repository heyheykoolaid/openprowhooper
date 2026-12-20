// Phase 4A. Synthetic open-air exits and the paired 100 Hz trace from the 3C replay tests.
'use strict';
const assert = require('node:assert/strict');
require('../src/tricks');
require('../src/sim');
const S = globalThis.Sim, v = S.v3;
const world = S.buildPlayground();
const det = new S.TrickDetector(world);
det.time = 2;
det.camTilt = 0;
det.fb = Array.from({ length: 20 }, (_, i) => ({
  t: 1.81 + i * 0.01, up: v(0, 1, 0), f: v(0, 0, 1), v: v(0, 0, 3)
}));
const state = { ready: 1.1, a: { t: 0, up: v(0, 1, 0), f: v(0, 0, -1) } };
const split = () => det.splitViewDelay(state, 2, false);
assert.equal(split(), 0.85);
assert.equal(det.splitViewDelay(state, 1.94, false), 1.2);
assert.equal(det.splitViewDelay(state, 2, true), 1.2);
det.pend = [{ name: 'Roll', t0: 0.2, tDone: 1 }];
assert.equal(split(), 1.2);
det.pend = [];
det.callLog = [{ name: 'Roll', t0: 0.3, t1: 0.9 }];
assert.equal(split(), 1.2);
det.callLog = [];
for (const [x, z, delay] of [[2, 2, 1], [2, 0, 1.2], [0, 1, 1.2], [0, 3, 0.85]]) {
  det.fb.at(-1).v = v(x, 0, z);
  assert.equal(split(), delay);
}
// Isolate the guard from the token parser. The trace below exercises both.
det.segmentMayFollow = () => true;
const cube = { name: "Rubik's Cube", t0: 0.4, tDone: 1.501 };
const waits = () => det.awaitingSegment(cube);
assert.equal(waits(), true);
cube.tDone = 1.5;
assert.equal(waits(), false);
assert.equal(det.awaitingSegment({ ...cube, name: 'Flip' }), true);
det.crossLog = [{ kind: 'U', t: 0.6 }];
assert.equal(waits(), true);
det.crossLog = [];
det.pend = [{ tDone: 1.4 }];
assert.equal(waits(), true);
det.pend = [];
for (const [key, value] of [
  ['contacts', [{ t: 1.9 }]], ['cur', [{ raw: 50 }]], ['fb', det.fb.slice(-8)],
  ['fb', det.fb.map((x, i) => i === 10 ? { ...x, up: v(0, -1, 0) } : x)],
  ['fb', det.fb.map((x, i) => i === 10 ? { ...x, up: v(0.6, 0.8, 0) } : x)]
]) {
  const original = det[key];
  det[key] = value;
  assert.equal(waits(), true, key);
  assert.equal(split(), 1.2, key);
  det[key] = original;
}
const { trace } = require('./fixtures/exit-timing.json');
const bytes = require('node:zlib').inflateRawSync(Buffer.from(trace.data, 'base64'));
const rows = require('../src/flightlog').decode(bytes, trace.cols, trace.rows);
const { events } = S.replayTrace(rows, { world, camTilt: 20, tail: 1.8 });
assert.deepEqual(events.map(e => [e.name, Math.round(e.t * 1000)]), [["Rubik's Cube", 2228], ['Split S', 6171]]);
console.log('Exit timing passed');
