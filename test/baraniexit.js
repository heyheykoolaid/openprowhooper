// Regression for a bank at the Barani apex followed by a separate exit Roll.
// Keep the real commit, movement grouping and Roll angle check. Isolate them
// from the confidence model and the initial choice of the obstacle trick.
'use strict';
const assert = require('node:assert/strict');
require('../src/tricks.js');
require('../src/sim.js');
const S = globalThis.Sim;
const world = S.buildPlayground();

function read({ ax = 'R', dir = 1, exit = 344, end = 3.54, other = false, trick = 'Barani', veto = false } = {}) {
  const d = new S.TrickDetector(world);
  const over = { kind: 'O', t: 2.525, obj: 1 };
  const under = { kind: 'U', t: end, obj: 1 };
  d.crossLog = [over, under];
  d.watcher.review = () => ({ veto, conf: 1, checks: [] });
  d.watcher.learn = () => {};
  d.watcher.pre = () => true;
  d.time = end + 0.15;
  d.commit({ name: trick, part: [over, under], t0: 1.45, tDone: end, spans: [], toks: [], err: 0 }, d.time);
  assert(!under.used);
  if (other) d.crossLog.push({ kind: 'O', t: 3.78, obj: 2 });
  const token = (raw, t0, t1) => ({
    ax, dir, raw, t0, t1, usedUntil: -1, n: 100, inv: 0, off: 0, rateSum: 50000, rateSq: 25000000
  });
  d.toks = [token(63, 2.357, 2.663), token(exit, 3.84, 4.519)];
  d.time = 4.6;
  const parts = d.normalized();
  return { angles: parts.map(k => k.raw), rolls: d.candidates(parts, false).filter(p => p.name === 'Roll').length };
}

for (const dir of [-1, 1]) {
  assert.deepEqual(read({ dir }), { angles: [63, 344], rolls: 1 });
  // A partial reversal must keep its original grouping, including when the
  // next half rotation could otherwise be reinterpreted as a Rewind.
  assert.deepEqual(read({ dir, exit: 151 }), { angles: [214], rolls: 0 });
  assert.deepEqual(read({ dir, exit: 309 }).angles, [372]);
  assert.deepEqual(read({ dir, exit: 310 }).angles, [63, 310]);
  assert.deepEqual(read({ dir, exit: 410 }).angles, [63, 410]);
  assert.deepEqual(read({ dir, exit: 411 }).angles, [474]);
}
// Other crossings, pitch floats, non-Barani claims and vetoes still work.
for (const options of [{ other: true }, { ax: 'P' }, { trick: 'Half Matty' }, { veto: true }, { end: 3.95 }])
  assert.deepEqual(read(options).angles, [407]);
console.log('Barani exit checks passed');
