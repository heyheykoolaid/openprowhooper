'use strict';
// Exercise the shipped review and map handlers without loading a canvas or submitting a run.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = name => fs.readFileSync(require.resolve('../src/' + name + '.js'), 'utf8');
const functions = (code, names) => names.map(name => {
  const at = code.indexOf('function ' + name + '(');
  assert(at >= 0, name);
  return code.slice(at, code.indexOf('\n}', at) + 2);
}).join('\n');
const review = source('recap');
const code = [
  functions(source('play'), ['pendingImmel', 'drainLateCalls', 'finishImmelExit', 'finishImmelBoundary']),
  functions(source('menus'), ['captureMapExit', 'mapGoLoad']),
  review.slice(review.indexOf('const QUICK_N'), review.indexOf('const quickToday')),
  functions(review, ['openRecap', 'quickCount', 'quickPick'])
].join('\n');
function setup(worker) {
  const ev = { name: 'Immelmann', t: 2 };
  const noop = () => {};
  const classList = { add: noop, remove: noop, contains: () => true };
  const ctx = {
    mode: 'paused', race: {}, session: null, drone: {}, TRACE_HZ: 100,
    recap: { trace: Array(200), events: [] }, effects: [],
    DW: { on: worker, immel: worker ? ev : null, late: [] },
    detector: {
      immelPreview: true, immelHold: worker ? null : { ev }, out: [],
      immelFinish() {
        if (this.immelHold) this.out.push(this.immelHold.ev);
        this.immelHold = null;
      },
      drain() { return this.out.splice(0); }
    },
    onTrick(e) {
      assert.equal(ctx.mode, 'fly');
      ctx.recap.events.push(e);
      ctx.effects.push('award');
    },
    mtLogRun: () => ctx.effects.push('log'),
    telCapture: reason => ctx.effects.push(reason),
    procFlight: noop, $: () => ({ classList }), document: { body: { classList } },
    S: { canonTrick: x => x }, store: { get: () => true },
    show: noop, flash: noop, recapClipsReset: noop, renderRecap: noop,
    skPending: () => ctx.quickPick(), recapChrono: () => [], recapSpan: () => [0, 2],
    recapPlay: item => { ctx.selected = item.e.name; }
  };
  vm.runInNewContext(code, ctx);
  return ctx;
}
for (const worker of [true, false]) {
  for (const quick of [false, true]) {
    const c = setup(worker);
    assert.equal(c.quickCount(), 1);
    assert.deepEqual(c.effects, []);
    c.openRecap('pause', quick);
    assert.equal(c.selected, 'Immelmann');
    assert.equal(c.mode, 'recap');
    if (quick) assert.equal(c.recap.quick.list[0], 0);
    c.mode = 'paused';
    c.openRecap('pause', quick);
    assert.deepEqual(c.effects, ['award']);
  }
  for (const exit of ['map', 'mapedit']) {
    const c = setup(worker);
    if (exit === 'map') c.mapGoLoad('Park');
    else c.captureMapExit(exit);
    assert.deepEqual(c.effects, ['award', 'log', exit]);
    assert.equal(c.mode, 'paused');
  }
  const short = setup(worker);
  short.recap.trace = [];
  assert.equal(short.quickCount(), 0);
  short.openRecap('pause');
  short.openRecap('pause', true);
  assert(short.pendingImmel());
  assert.equal(short.mode, 'paused');
  const guest = setup(worker);
  guest.recap.guest = true;
  guest.openRecap('hub');
  assert.deepEqual(guest.effects, []);
  const off = setup(worker);
  off.detector.immelPreview = false;
  off.mapGoLoad('Park');
  assert.deepEqual(off.effects, ['map']);
}
console.log('Immelmann review and map exits passed');
