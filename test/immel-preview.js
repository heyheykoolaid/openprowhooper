'use strict';
// Gameplay defaults and deterministic movement examples. No private flight fixtures.
const assert = require('node:assert/strict');
require('../src/tricks.js');
require('../src/sim.js');
const S = globalThis.Sim, world = S.buildPlayground();
const pass = (kind, t, dir, fwdDot) => ({ kind, t, dir, fwdDot, upY: .9, name: 'Gate', obj: 42 });
const exit = pass('U', 3.5, 1, -.9);
const move = { name: 'Immelmatt', start: .7 };
function candidate() {
  const d = new S.TrickDetector(world);
  assert.equal(d.immelPreview, true);
  d.time = 2.5;
  d.lastD = { armed: true };
  d.crossLog = [pass('U', 1, 1, .9), pass('O', 2, -1, .9)];
  d.attLog = [[2.3, .9, 0, 0, 180], [2.5, .9, 0, 0, 120]];
  d.siteTurn = () => ({ t0: 1.8, t1: 2.3, p: [0, -.9], q: [0, .9] });
  d.emit({ name: 'Immelmann', obstacle: 'Gate', toks: [], exec: 'CLEAN', clean: 85, watch: { t0: .6, t1: 2 } });
  d.immelBegin({ obj: 42 });
  assert(d.busy());
  assert.deepEqual(d.provisional(), ['Immelmann']);
  assert.deepEqual(d.drain(), []);
  return d;
}
{
  const d = candidate();
  d.crossLog.push(exit);
  d.time = 3.62;
  assert(d.siteTaken(move, { ...exit, obj: 99 }));
  d.siteSay(move, exit, d.time);
  d.immelFinish();
  d.siteSay(move, exit, d.time);
  const calls = d.drain();
  assert.deepEqual(calls.map(e => e.name), ['Immelmatt']);
  assert.equal(calls[0].t0, .6);
  assert.deepEqual(d.callLog.map(e => e.name), ['Immelmatt']);
}
{
  const d = candidate();
  d.time += .15;
  d.immelStep({ armed: true, contactThisStep: true, lastImpact: 5 }, 2);
  d.immelFinish();
  assert.deepEqual(d.drain().map(e => e.exec), ['BUMP']);
}
{
  const d = candidate();
  d.emit({ name: 'Roll', exec: 'CLEAN' });
  assert.deepEqual(d.drain().map(e => e.name), ['Immelmann', 'Roll']);
}
{
  const d = candidate();
  d.immelHold.pitched = false;
  d.attLog.pop();
  d.time = 3;
  d.immelStep(d.lastD, 2);
  assert.deepEqual(d.drain().map(e => e.name), ['Immelmann']);
}
{
  const d = candidate();
  d.lib = { buf: [[1]] };
  d.reset();
  assert(!d.immelHold && !d.lib && !d.callLog.length && !d.drain().length);
}
// A quiet top does not rule out a late pitch. Keep the last eligible
// sample, including one exactly at the deadline.
for (const delay of [0, .00001, .003, .00999, .01]) {
  const d = candidate();
  const h = d.immelHold;
  h.pitched = false;
  const before = h.pitchBy - delay;
  d.attLog = [[before, .9, 0, 0, h.pitch]];
  d.time = before + .001;
  d.immelStep(d.lastD, 2);
  if (delay < .01) {
    assert.deepEqual(d.drain().map(e => e.name), ['Immelmann']);
  } else {
    assert(d.immelHold);
    d.attLog.push([h.pitchBy, .9, 0, 0, h.pitch - 45]);
    d.time = h.pitchBy + .001;
    d.immelStep(d.lastD, 2);
    assert(d.immelHold.pitched);
    assert.deepEqual(d.drain(), []);
  }
}
// Repeated HUD reads must never grant a letter, advance a repeat ladder
// or mutate any persistent record. The quote must match the final net.
for (const weekly of [[], ['Immelmann']]) {
  const score = new S.ScoreKeeper(weekly, { K: 'Immelmann' });
  for (let i = 0; i < 6; i++) {
    const ev = candidate().immelHold.ev;
    const before = structuredClone({ ...score });
    const net = score.lapPreview(ev).net;
    assert.equal(score.lapPreview(ev).net, net);
    assert.deepEqual({ ...score }, before);
    assert.equal(score.add(ev).net, net);
  }
}
console.log('Immelmann preview checks passed');
