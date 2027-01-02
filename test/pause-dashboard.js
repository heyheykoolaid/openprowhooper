// Test the same handlers used by the pause screen without rendering a 3D map.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const read = name => fs.readFileSync(require.resolve('../src/' + name), 'utf8');
const ui = new Map();
const element = id => {
  if (!ui.has(id))
    ui.set(id, {
      dataset: {},
      style: {},
      classList: {
        add() {},
        remove() {},
        toggle() {},
        contains() {
          return false;
        }
      },
      querySelectorAll: () => [],
      querySelector: element,
      addEventListener(name, cb) {
        this[name] = cb;
      },
      focus() {}
    });
  return ui.get(id);
};
const trace = Array.from({ length: 801 }, (_, i) => [i / 100, i, 2, 3, 1, 0, 0, 0]);
const state = {
  flightLab: {active:false},
  $: element,
  window: { addEventListener() {} },
  S: { v3: (x, y, z) => ({ x, y, z }) },
  mode: 'fly',
  score: {},
  combo: { active: true, pts: 1900, names: ['Roll', 'Flip'] },
  drone: { time: 3, pos: { x: 4, y: 5, z: 6 }, armed: true },
  race: { on: false },
  train: {},
  warm: {},
  coach: {},
  ME: {},
  session: null,
  recap: { trace, events: [{ t: 3, t0: 2.4, name: 'Roll' }] },
  recapRowAt: t => trace[Math.floor(t * 100)],
  resume() {
    state.mode = 'fly';
  }
};
vm.runInNewContext(read('pause-dashboard.js') + '\nthis.dash=pauseDashboard;', state);
const d = state.dash;
const pointer = key => element('#pause').click({ target: { closest: () => ({ dataset: { pd: key } }) } });
assert.equal(state.pdMode(), 'Free fly');
state.flightLab.active = true;
assert.equal(state.pdMode(), 'Flight Lab');
state.flightLab.active = false;
state.session = { timeLeft: 45 };
assert.equal(state.pdMode(), 'Timed session');
state.session = null;
state.race.on = true;
assert.equal(state.pdMode(), 'RaceGOW');
state.race.on = false;
state.coach.on = true;
assert.equal(state.pdMode(), 'Training');
state.coach.on = false;
assert.equal(state.pdReplayBounds(null, trace), null);
assert.equal(state.pdReplayBounds({ start: 1, end: 2 }, trace.slice(600)), null);
assert.equal(state.pdReplayBounds({ start: 0, end: 9 }, trace).b, 8);
assert.equal(state.pdReplayBounds({ start: 0, end: 9 }, trace).a, 0);
const banked = { pts: 2000 };
assert.equal(state.pdBestLine({ comboBest: banked }, state.combo), banked);
assert.equal(state.pdBestLine({}, state.combo), state.combo);
d.line();
state.drone.time = 5;
d.bank(false);
state.combo.names = [];
state.combo.active = false;
state.mode = 'paused';
d.reset(); // Entering pause after banking must retain the completed line for this flight.
const original = JSON.stringify([state.drone, state.combo, state.score]);
pointer('watch');
const pose = d.pose(0.1);
assert.equal(pose.pos.x, 130);
assert.equal(pose.q.w, 1);
assert.equal(d.pose(10).pos.x, 120);
pointer('close');
assert.equal(d.pose(0), null);
assert.equal(state.mode, 'paused');
assert.equal(JSON.stringify([state.drone, state.combo, state.score]), original);
element('#pdTrick').value = 'Roll';
pointer('practice');
assert.equal(state.mode, 'fly');
d.scored({ name: 'Flip', exec: 'CLEAN' });
d.scored({ name: 'Roll', exec: 'SLOPPY' });
assert.match(element('#pdPractice').textContent, /0\/3/);
for (let i = 0; i < 4; i++) d.scored({ name: 'Roll', exec: 'CLEAN' });
assert.match(element('#pdPractice').textContent, /3\/3/);
state.score = {};
d.reset();
assert(element('#pdPractice').hidden);
pointer('watch');
assert.equal(d.pose(0), null);
const html = read('index.template.html');
for (const id of ['pauseBoard', 'pauseRace', 'retrySession', 'pauseMapEdit', 'pauseKwad', 'pauseTotw', 'pauseMt', 'pdTune', 'pdPlayback'])
  assert.equal(html.split('id="' + id + '"').length, 2, id);
assert(!html.includes('id="nowPlaying"'));
for (const key of ['lists', 'library']) assert(html.includes(`data-pd="${key}"`));
const saved = [];
let applied = null;
Object.assign(state, {
  tune: { flightMode: 'acro', ratesType: 'ACTUAL', rates: {} },
  AX3: [],
  FLIGHT_MODES: [],
  rateLinked: () => false,
  esc: s => s,
  resize() {},
  garSetupNow: name => ({ name }),
  garSaveCurrent(name) {
    if (saved.some(x => x.name === name)) return { ok: false, message: 'Duplicate' };
    saved.push({ name });
    return { ok: true };
  },
  garSetups: () => saved,
  garSetupCur: () => saved[0]?.name || '',
  garSetupApply: s => {
    applied = s;
  },
  confirm: () => false
});
const name = element('#pdName');
name.select = () => {};
const save = () => element('#pause').submit({ target: { id: 'pdSaveForm' }, preventDefault() {} });
name.value = 'Backyard';
save();
assert.equal(element('#pdLoad').value, 'Backyard');
assert.equal(name.value, '');
name.value = 'Backyard';
save();
assert.equal(element('#pdSaved').textContent, 'Duplicate');
assert.equal(saved.length, 1);
element('#pause').change({ target: { id: 'pdLoad', value: 'Backyard', dataset: {} } });
assert.equal(applied, null);
pointer('load');
assert.equal(applied, null);
state.confirm = () => true;
pointer('load');
assert.equal(applied, saved[0]);
console.log('Pause dashboard passed');
