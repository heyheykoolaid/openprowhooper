// The stick check: the setup finds each stick's channel and direction, and the offer comes only when the throttle blocks arming.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const classes = new Set(['hide']);
const box = { innerHTML: '', classList: { add: c => classes.add(c), remove: c => classes.delete(c) } };
const env = {
  $: () => box,
  document: { addEventListener() {} },
  mode: 'fly',
  inputCfg: { mode: 'radio' },
  drone: { armed: false, crashed: false },
  lessonStudio: { trick: () => null },
  pad: { axes: [] },
  profile: { arm: { type: 'axis', i: 4 } },
  armOn: true,
  lastRC: { thr: 0.5 }
};
env.readPad = () => env.pad;
env.prof = () => env.profile;
env.switchOn = () => env.armOn;
env.thrArmOk = t => t <= 0.08;
vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, '../src/stickcheck.js'), 'utf8') +
    '\nObject.assign(this, { SC, stickStep, stickAxes, stickOfferTick });',
  env
);
// A radio sending throttle, roll, pitch, yaw (pitch reversed), with the arm switch on channel 5
const W = { rest: [-1, 0, 0.02, 0, -1], got: [] };
assert(!env.stickStep(W, [-0.7, 0, 0, 0, -1]), 'a small move is not a push');
assert(env.stickStep(W, [0.9, 0.3, 0, 0, -1]));
assert(!env.stickStep(W, [1, 0, 0, 0, -1]), 'the throttle left up is not the next stick');
assert(env.stickStep(W, [1, 0, 0, 0.8, -1]));
assert(!env.stickStep(W, [1, 0, 0, 1, -1]), 'nor is yaw still held');
assert(env.stickStep(W, [1, 0, -0.9, 0.8, -1]));
assert(env.stickStep(W, [1, 1, 0, 0, -1]));
const old = { thr: { i: 2 }, yaw: { i: 3, min: -0.9, max: 0.95 }, pitch: { i: 1, min: -1, max: 1 }, roll: { i: 0, min: -0.8, max: 0.8 } };
assert.deepEqual(JSON.parse(JSON.stringify(env.stickAxes(W.got, { ...old, thr: { i: 2, min: -1, max: 1 } }))), {
  thr: { i: 0, inv: false, min: -0.8, max: 0.8 },
  yaw: { i: 3, inv: false, min: -0.9, max: 0.95 },
  pitch: { i: 2, inv: true, min: -1, max: 1 },
  roll: { i: 1, inv: false, min: -1, max: 1 }
});
const fresh = () => {
  Object.assign(env.SC, { t: 0, tries: 0, asked: false });
  classes.add('hide');
};
const fly = s => {
  for (let i = 0; i < s * 60; i++) env.stickOfferTick(1 / 60);
  return !classes.has('hide');
};
assert(!fly(2), 'not at once');
assert(fly(1.5));
assert.match(box.innerHTML, /50%/);
env.drone.armed = true;
assert(!fly(0.1), 'gone once armed');
env.drone.armed = false;
assert(!fly(10), 'and not offered again');
fresh();
env.armOn = false;
assert(!fly(10), 'arm switch off');
env.SC.tries = 2;
assert(fly(0.1), 'two refused presses');
fresh();
env.armOn = true;
env.lastRC.thr = 0;
assert(!fly(10), 'throttle down');
env.lastRC.thr = 0.5;
env.inputCfg.mode = 'keyboard';
assert(!fly(10), 'keyboard');
console.log('Stick check passed');
