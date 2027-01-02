'use strict';
// Run the game's handoff handlers with deterministic worker replies and no flight data.
const assert = require('node:assert/strict');
const src = require('node:fs').readFileSync(require.resolve('../src/play.js'), 'utf8');
const handlers = ['dwSelect', 'resetFlightDetector', 'dwStop', 'dwSlow', 'dwOldDone', 'drainLateCalls', 'finishImmelBoundary']
  .map(name => {
    const i = src.indexOf('function ' + name + '(');
    assert(i >= 0);
    return src.slice(i, src.indexOf('\n}', i) + 2);
  }).join('\n');
require('../src/tricks.js');
require('../src/sim.js');
const S = globalThis.Sim, world = S.buildPlayground();
function setup(worker, mode) {
  const detector = new S.TrickDetector(world);
  detector.immelPreview = true;
  const ev = { name: 'Immelmann', t: 2 };
  const w = { postMessage(m) { assert(m.finishImmel); }, terminate() {} };
  const DW = { gen: 12, on: worker, w, immel: worker ? ev : null, switchAfterReset: null,
    events: [], late: [], q: [], pending: 0 };
  if (!worker) detector.immelHold = { ev };
  const calls = [];
  const api = new Function('S', 'detector', 'DW', 'mode', 'onTrick', 'console', `
    const hatLab = { settle(){}, challenges:{reset(){}} };
    const race = { on: false }, dwLag = () => 0, dwStart = () => { DW.on = true; };
    ${handlers}
    return { dwSelect, resetFlightDetector, dwSlow, finishImmelBoundary, drainLateCalls };
  `)(S, detector, DW, mode, e => calls.push(e.name), { warn() {} });
  return { ...api, calls, detector, DW, w };
}
for (const on of [true, false]) {
  const h = setup(on, 'paused');
  assert.equal(h.dwSelect(!on), false);
  assert.equal(h.DW.on, on);
  assert.equal(h.dwSelect(on), true);
  assert.equal(h.DW.switchAfterReset, null);
  assert.equal(h.dwSelect(!on), false);
  h.resetFlightDetector();
  assert.equal(h.DW.on, !on);
  assert.equal(h.DW.switchAfterReset, null);
  assert.deepEqual(h.calls, []);
}
for (const timing of ['before', 'after', 'error', 'upgrade', 'new flight']) {
  const h = setup(true, 'fly');
  const answer = () => h.w.onmessage({ data: {
    t: 'out', g: 12, events: [{ name: timing === 'upgrade' ? 'Immelmatt' : 'Immelmann' }], maybes: [], immel: null
  } });
  h.DW.events.push({ name: 'Flip' });
  h.dwSlow(1);
  if (timing === 'new flight') h.resetFlightDetector();
  if (timing === 'error') h.w.onerror();
  else if (timing !== 'after') answer();
  h.finishImmelBoundary();
  h.resetFlightDetector();
  if (timing === 'after') answer();
  h.drainLateCalls();
  h.finishImmelBoundary();
  assert.deepEqual(h.calls, timing === 'new flight' ? [] : ['Flip', timing === 'upgrade' ? 'Immelmatt' : 'Immelmann']);
  assert.equal(h.DW.retiringImmel, null);
}
{
  const h = setup(true, 'fly');
  h.DW.immel.name = 'Whiplash';
  h.DW.q.push(404);
  h.dwSlow(1);
  const reply = (g, events = []) => h.w.onmessage({ data: { t: 'out', g, events, maybes: [], immel: null } });
  reply(11);
  reply(11);
  assert.equal(h.DW.old, h.w);
  reply(12, [{ name: 'Pole Dance' }]);
  reply(12);
  assert.equal(h.DW.old, null);
  h.finishImmelBoundary();
  assert.deepEqual(h.calls, ['Pole Dance']);
}
for (const on of [true, false]) {
  const h = setup(on, 'paused');
  h.DW.immel = h.detector.immelHold = null;
  h.detector.provisional = () => ['Pole Dance'];
  assert.equal(h.dwSelect(!on), false);
  assert.equal(h.DW.on, on);
  assert.equal(h.DW.switchAfterReset, !on);
}
console.log('Immelmann handoff checks passed');
