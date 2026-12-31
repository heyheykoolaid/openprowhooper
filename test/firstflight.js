// A radio plugged in on the menu is seen (toast and footer), and the Pilot Warm-up is offered after the first flight, once.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const read = f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8').replace(/\r\n/g, '\n');
const section = (f, a, b) => {
  const s = read(f),
    i = s.indexOf(a),
    j = s.indexOf(b, i);
  assert(i >= 0 && j > i, `${f}: ${a}`);
  return s.slice(i, j);
};
const els = {};
const $ = id => {
  if (!els[id]) {
    const c = new Set(['hide']);
    els[id] = { textContent: '', innerHTML: '', classList: { add: x => c.add(x), remove: x => c.delete(x), contains: x => c.has(x) } };
  }
  return els[id];
};
const saved = {},
  on = {},
  toasts = [],
  pops = [];
let pads = [],
  anon = false;
const env = {
  $,
  mode: 'menu',
  store: { get: (k, d) => (k in saved ? saved[k] : d), set: (k, v) => (saved[k] = v) },
  navigator: { getGamepads: () => pads },
  addEventListener: (k, fn) => (on[k] = fn),
  GPU_SOFT: false,
  esc: x => x,
  flash: t => pops.push(t),
  flashNote: t => toasts.push(t),
  renderControls() {},
  anonOn: () => anon,
  pilotName: () => 'tester',
  drone: { armed: true }
};
vm.createContext(env);
vm.runInContext(
  section('input.js', 'const defAxes','const kb = {') +
    section('menus.js', "addEventListener('gamepadconnected'", '// ---------------- trick list') +
    section('dropoff.js', 'function pilotWarmAsk()', "document.addEventListener('change'") +
    section('play.js', 'const FLOWN_S', '\n') +
    '\nlet flightTime = 0;\nfunction fly(dt) {\n' +
    section('play.js', '    if (drone.armed) {\n      if (flightTime < FLOWN_S', '    if (session && session.started)') +
    '\n}',
  env
);
const footer = () => {
  vm.runInContext('updateMenuDevice()', env);
  return $('#deskInput').textContent;
};

// the radio
const radio = { id: 'EdgeTX Radiomaster Boxer Joystick (Vendor: 1209 Product: 4f54)', index: 0, axes: [0, 0, 0, 0], buttons: [], mapping: '' };
assert.equal(footer(), 'Keyboard · Controls');
vm.runInContext("inputCfg.mode = 'radio'", env);
assert.equal(footer(), 'Radio: move a stick · Controls', 'plugged in or not, the browser hides it until a stick moves');
vm.runInContext("inputCfg.mode = 'keyboard'", env);
pads = [radio];
on.gamepadconnected({ gamepad: radio });
assert.match(toasts[0], /^Radio connected: .*Boxer/);
assert.equal(pops.length, 0, 'not in the hidden HUD');
assert.equal($('#deskInput').textContent, 'Radio connected · Controls', 'at once, without a redraw of the menu');
assert.equal($('#fdFoot [data-deck=controls] span').textContent, 'Radio connected', 'the visible Fly footer updates immediately');
env.mode = 'paused';
on.gamepadconnected({ gamepad: radio });
assert.equal(toasts.length, 2, 'the pause menu covers the HUD');
env.mode = 'fly';
on.gamepadconnected({ gamepad: radio });
assert.equal(pops.length, 1);
assert.equal(toasts.length, 2);
env.mode = 'menu';
pads = [];
on.gamepaddisconnected();
assert.equal($('#deskInput').textContent, 'Radio not connected · Controls');
vm.runInContext("inputCfg.mode = 'keyboard'", env);
pads = [radio];
assert.equal(footer(), 'Radio found · Controls');
env.GPU_SOFT = true;
pads = [];
assert.equal(footer(), 'Keyboard · Controls', 'the graphics warning does not hold the footer back');

// the Warm-up
const asked = () => {
  $('#pilotModal').classList.add('hide');
  env.pilotWarmAsk();
  return !$('#pilotModal').classList.contains('hide');
};
const fly = s => {
  for (let i = 0; i < s * 60; i++) env.fly(1 / 60);
};
$('#mainMenu').classList.remove('hide');
assert(!asked(), 'not before the first flight');
env.drone.armed = false;
fly(30);
assert(!asked(), 'sitting disarmed is not a flight');
env.drone.armed = true;
fly(5);
assert(!asked(), 'nor are a few seconds');
fly(6);
env.mode = 'fly';
assert(!asked(), 'never in the air');
env.mode = 'menu';
assert(asked(), 'back on the menu after the first flight');
assert.match($('#pilotModal').innerHTML, /Training → Pilot Warm-up/);
$('#pilotModal').innerHTML = 'another question';
env.pilotWarmAsk();
assert.equal($('#pilotModal').innerHTML, 'another question', 'never over another question');
anon = true;
assert(!asked(), 'no name, no prompt');
anon = false;
saved.warmAsked = true;
assert(!asked(), 'once');
delete saved.warmAsked;
saved.pilot = {};
assert(!asked(), 'already done');

// the wiring: asked on the way back to the menu, not after the name; and always to be found under Training
assert(read('menus.js').includes("procFlight(telCapture('menu'), () => setTimeout(pilotWarmAsk, 0))"));
assert(!section('dropoff.js', "if (pb.dataset.pilot !== 'go')", "if (e.target.id === 'telExport')").includes('pilotWarmAsk'));
assert(section('index.template.html', 'id="menuTraining"', 'id="menuSettings"').includes('data-act="warmup"'));
assert(section('dropoff.js', "if (pb.dataset.pilot !== 'go')", "if (e.target.id === 'telExport')").includes('pilotDeskRender()'), 'the pilot pass takes the new name');
console.log('First flight passed');
