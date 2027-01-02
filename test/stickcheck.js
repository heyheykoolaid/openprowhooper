// The stick check, including the flight input and arm interlock.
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
// Use the real input reader, switch thresholds, arming gate and saved profile for the complete workflow.
const storage = new Map();
let saves = 0,
  listener;
const radio = {
  id: 'EdgeTX Joystick',
  index: 0,
  axes: [-1, 0, 0, 0, -1, 1],
  buttons: [{ pressed: false }]
};
let plugged = radio;
const makeGame = () => {
  const g = {
    ...env,
    store: {
      get: (k, d) => (storage.has(k) ? JSON.parse(storage.get(k)) : d),
      set: (k, v) => {
        storage.set(k, JSON.stringify(v));
        if (k === 'input') saves++;
      }
    },
    navigator: { getGamepads: () => [plugged] },
    drone: { armed: false, fc: {} },
    performance,
    session: null,
    tune: {},
    detArm() {},
    hatLab: { challenges: { resets: 0, reset() { this.resets++; } } },
    document: {
      addEventListener(k, fn) {
        if (k === 'click') listener = fn;
      }
    },
    addEventListener() {},
    renderControls() {},
    fsSticks: () => null,
    calib: null,
    detecting: null
  };
  const source = file => fs.readFileSync(path.join(__dirname, '../src/' + file + '.js'), 'utf8');
  vm.runInNewContext(
    source('input') + '\n' + source('stickcheck') + "\ninputCfg.mode = 'radio'; Object.assign(this, { SC, P: prof(), last: lastRC });",
    g
  );
  return g;
};
const press = sc => listener({ target: { closest: () => ({ dataset: { sc } }) } });
let g = makeGame();
g.stickOfferTick(0.1);
assert.match(box.innerHTML, /New radio/);
press('no');
g = makeGame();
g.stickOfferTick(0.1);
assert(classes.has('hide'), 'skip persists after page reload');
radio.index = 3;
g.stickOfferTick(0.1);
assert(classes.has('hide'), 'USB slot is not a new radio');
radio.id = 'Another EdgeTX Joystick';
g.stickOfferTick(0.1);
assert(!classes.has('hide'));
press('no');
g.last.thr = 0.5;
radio.axes[4] = 1;
g.stickOfferTick(3.1);
assert.match(box.innerHTML, /50%/, 'blocked arming still offers help after Skip');
radio.axes[4] = -1;
g.last.thr = 0;
const before = JSON.stringify(g.P);
const sticks = () => {
  press('setup');
  press('start');
  for (const i of [0, 3, 2, 1]) {
    const was = radio.axes[i];
    radio.axes[i] = 1;
    g.stickLive(radio);
    radio.axes[i] = was;
  }
  assert.equal(g.SC.W.got.length, 4);
  press('off');
};
sticks();
radio.axes[1] = 1;
g.stickLive(radio);
assert(!g.SC.W.arm, 'stick motion cannot become the switch');
radio.axes[1] = 0;
radio.axes[5] = -1;
g.stickLive(radio);
assert(g.SC.W.arm.inv);
g.setArmed(true);
g.setArmed(true, true);
assert(!g.drone.armed);
press('apply');
assert.equal(saves, 0, 'cannot finish while held');
assert.equal(JSON.stringify(g.P), before);
radio.axes[5] = 1;
g.stickLive(radio);
press('apply');
assert.equal(saves, 1);
assert.equal(g.P.axes.thr.i, 0);
assert.equal(g.P.arm.i, 5);
assert(!g.switchOn({ axes: [] }, g.P.arm), 'missing inverted channel stays off');
g.getRC(0.01);
radio.axes[5] = -1;
g.getRC(0.01);
assert(g.drone.armed, 'inverted switch works in flight');
const beforeDisarm = g.hatLab.challenges.resets;
radio.axes[5] = 1;
g.getRC(0.01);
assert(!g.drone.armed);
assert.equal(g.hatLab.challenges.resets, beforeDisarm + 1, 'disarm breaks consecutive hat challenge laps');
press('undo');
assert.equal(JSON.stringify(g.P), before);
assert.equal(saves, 2);
sticks();
radio.buttons[0].pressed = true;
g.stickLive(radio);
assert.equal(g.SC.W.arm.type, 'button');
radio.buttons[0].pressed = false;
g.stickLive(radio);
press('apply');
assert.equal(g.P.arm.type, 'button');
press('undo');
assert.equal(JSON.stringify(g.P), before);
sticks();
press('cancel');
assert(!g.SC.W);
sticks();
plugged = null;
g.stickLive(null);
assert(!g.SC.W);
assert.equal(JSON.stringify(g.P), before);
assert.equal(saves, 4, 'cancel and disconnect never saved a partial profile');
plugged = radio;
radio.axes[2] = -1; // original throttle after Undo
radio.axes[4] = 1;
g.getRC(0.01);
assert(!g.drone.armed, 'a switch left on during cancellation cannot arm on resume');
radio.axes[4] = -1;
g.getRC(0.01);
g.SC.controls = true;
g.setArmed(true);
g.setArmed(true, true);
assert(!g.drone.armed, 'manual and throttle arming stay blocked throughout Controls');
g.SC.controls = false;
radio.axes[4] = 1;
g.getRC(0.01);
assert(g.drone.armed, 'a fresh switch movement works after leaving Controls');
console.log('Stick check passed');
